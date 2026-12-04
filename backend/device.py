"""Device transport, supported options, backups, and configuration transactions."""
import copy
import hashlib
import json
import threading
import urllib.request
from datetime import datetime

from . import BACKUPS

DEVICE_URL = 'http://192.168.7.1/api/'
EXPECTED_BOARD = 'Haute42COSMOX_Lite_Ultra'

EDITABLE = {2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 26, 27}
ACTIONS = {-10, *range(1, 19), 32}
SNAPSHOT_NAMES = ["FirmwareVersion", "GamepadOptions", "PinMappings", "ProfileOptions",
                  "KeyMappings", "DisplayOptions", "SplashImage", "LedOptions", "CustomTheme",
                  "MacroAddonOptions", "AddonsOptions", "PeripheralOptions", "ExpansionPins", "ReactiveLEDs", "WiiControls"]


COMMON_SETTING_RULES = {
    "GamepadOptions": {"inputMode": set(range(15)), "dpadMode": {0, 1, 2}, "socdMode": set(range(5))},
    "LedOptions": {"brightnessMaximum": (0, 255), "turnOffWhenSuspended": {0, 1}},
    "DisplayOptions": {"enabled": {0, 1}, "flipDisplay": {0, 1, 2, 3}, "invertDisplay": {0, 1},
                       "turnOffWhenSuspended": {0, 1}, "displaySaverTimeout": (0, 86400000)},
    "AddonsOptions": {"TurboInputEnabled": {0, 1}, "turboShotCount": (2, 30)},
}


class DeviceError(Exception):
    def __init__(self, message, status=502, **details):
        super().__init__(message)
        self.status, self.details = status, details


def revision(pins, gamepad):
    value = json.dumps({"pins": pins, "gamepad": gamepad}, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(value.encode()).hexdigest()


class DeviceClient:
    def __init__(self):
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def request(self, name, value=None):
        data = json.dumps(value).encode() if value is not None else None
        req = urllib.request.Request(DEVICE_URL + name, data=data,
                                     headers={"Content-Type": "application/json"})
        try:
            with self.opener.open(req, timeout=12 if name == "getHeldPins" else 5) as response:
                raw = response.read()
                return json.loads(raw) if raw else {}
        except Exception as exc:
            raise DeviceError("暂时无法连接设备。请按住 START 插回电脑，进入配置模式后重试。") from exc


class DeviceService:
    def __init__(self, device=None, backup_root=BACKUPS):
        self.device = device or DeviceClient()
        self.backup_root = backup_root
        self.lock = threading.Lock()

    def get(self, name):
        return self.device.request("get" + name)

    def read_unlocked(self):
        firmware = self.get("FirmwareVersion")
        pins, gamepad = self.get("PinMappings"), self.get("GamepadOptions")
        if "version" not in firmware or "pin02" not in pins or "inputMode" not in gamepad:
            raise DeviceError("设备返回了无法识别的配置，未进行修改。")
        return {"firmware": firmware, "pins": pins, "gamepad": gamepad,
                "revision": revision(pins, gamepad)}

    def read(self):
        with self.lock:
            return self.read_unlocked()

    def backup_unlocked(self, label="manual"):
        # Read every section before permitting a write. An incomplete backup stops saving.
        snapshot = {name: self.get(name) for name in SNAPSHOT_NAMES}
        folder = self.backup_root / (datetime.now().strftime("%Y%m%d-%H%M%S-%f") + "-" + label)
        folder.mkdir(parents=True)
        (folder / "full-snapshot.json").write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding='utf-8')
        controls = {"pins": snapshot["PinMappings"], "gamepad": snapshot["GamepadOptions"]}
        (folder / "controls.gp2040").write_text(json.dumps(controls, ensure_ascii=False, indent=2), encoding='utf-8')
        return folder, snapshot

    def backup(self):
        with self.lock:
            folder, snapshot = self.backup_unlocked()
            return {"backup": str(folder), "config": {"pins": snapshot["PinMappings"],
                                                       "gamepad": snapshot["GamepadOptions"]}}

    @staticmethod
    def validate_changes(changes):
        if not isinstance(changes, dict) or not changes:
            raise DeviceError("没有需要保存的更改。", 400)
        for pin, value in changes.items():
            if not isinstance(pin, str) or not pin.startswith("pin") or pin[3:] not in {f"{n:02}" for n in EDITABLE}:
                raise DeviceError("包含不属于本面板的引脚，已停止保存。", 400)
            if type(value) is not int or value not in ACTIONS:
                raise DeviceError("包含未支持的按键功能，已停止保存。", 400)

    def save(self, request):
        changes = request.get("changes")
        self.validate_changes(changes)
        with self.lock:
            current = self.read_unlocked()
            if current["firmware"].get("boardConfig") != EXPECTED_BOARD:
                raise DeviceError("这不是已核对过布局的 Haute42COSMOX_Lite_Ultra 设备，已暂停写入。", 409)
            if current["gamepad"].get("profileNumber", 1) != 1:
                raise DeviceError("设备正在使用其他配置档。本工具目前只编辑配置 1，请先在官方页面切回配置 1。", 409)
            if request.get("revision") != current["revision"]:
                raise DeviceError("设备配置已变化。请先重新读取设备，再决定是否应用草稿。", 409)
            folder, snapshot = self.backup_unlocked("before-save")
            if revision(snapshot["PinMappings"], snapshot["GamepadOptions"]) != current["revision"]:
                raise DeviceError("备份期间设备配置发生变化，未写入。请重新读取。", 409, backup=str(folder))
            wanted = copy.deepcopy(current["pins"])
            for pin, action in changes.items():
                if pin not in wanted:
                    raise DeviceError("设备缺少选中的按键，未写入。", 400)
                wanted[pin] = {**wanted[pin], "action": action, "customButtonMask": 0, "customDpadMask": 0}
            if not any(isinstance(v, dict) and v.get("action") == 14 for v in wanted.values()):
                raise DeviceError("请保留至少一个 START／＋ 按钮，以便重新进入配置模式。", 400, backup=str(folder))
            # Recheck immediately before mutation, protecting changes made in the official UI.
            if revision(self.get("PinMappings"), self.get("GamepadOptions")) != current["revision"]:
                raise DeviceError("设备配置刚被其他页面修改，未写入。请重新读取。", 409, backup=str(folder))
            try:
                self.device.request("setPinMappings", wanted)
                actual = self.get("PinMappings")
                if actual != wanted:
                    raise ValueError("read-back differs")
                gamepad = self.get("GamepadOptions")
                if gamepad != current["gamepad"]:
                    raise ValueError("gamepad options changed")
            except Exception as exc:
                raise DeviceError("写入未能确认成功，请先重新读取设备。修改前备份已保留。", 502,
                                  backup=str(folder), uncertain=True) from exc
            result = {"pins": actual, "gamepad": gamepad, "firmware": current["firmware"],
                      "revision": revision(actual, gamepad), "backup": str(folder)}
            (folder / "after-save-controls.gp2040").write_text(json.dumps(
                {"pins": actual, "gamepad": gamepad}, ensure_ascii=False, indent=2), encoding='utf-8')
            return result


    def read_settings_unlocked(self):
        firmware = self.get("FirmwareVersion")
        sections = {name: self.get(name) for name in COMMON_SETTING_RULES}
        encoded = json.dumps(sections, sort_keys=True, separators=(",", ":")).encode()
        return {"firmware": firmware, "sections": sections,
                "revision": hashlib.sha256(encoded).hexdigest()}

    def read_settings(self):
        with self.lock:
            return self.read_settings_unlocked()

    def save_settings(self, request):
        patches = request.get("changes")
        if not isinstance(patches, dict) or not patches:
            raise DeviceError("没有需要保存的设置。", 400)
        for section, fields in patches.items():
            if section not in COMMON_SETTING_RULES or not isinstance(fields, dict) or not fields:
                raise DeviceError("包含未开放的设置分类。", 400)
            for field, value in fields.items():
                rule = COMMON_SETTING_RULES[section].get(field)
                if rule is None or type(value) is not int:
                    raise DeviceError("包含无效的设置值。", 400)
                if (isinstance(rule, set) and value not in rule) or (isinstance(rule, tuple) and not rule[0] <= value <= rule[1]):
                    raise DeviceError("设置值超出允许范围。", 400)
        with self.lock:
            current = self.read_settings_unlocked()
            if current["firmware"].get("boardConfig") != EXPECTED_BOARD:
                raise DeviceError("当前设备不是已适配的 Haute42 固件。", 409)
            if current["revision"] != request.get("revision"):
                raise DeviceError("设备设置已经变化，请重新读取后再修改。", 409)
            for section, fields in patches.items():
                if any(field not in current["sections"][section] for field in fields):
                    raise DeviceError("当前固件未提供选中的设置。", 400)
            folder, snapshot = self.backup_unlocked("before-common-settings")
            if any(snapshot[section] != current["sections"][section] for section in COMMON_SETTING_RULES):
                raise DeviceError("备份期间设置发生变化，未写入。", 409, backup=str(folder))
            if self.read_settings_unlocked()["revision"] != current["revision"]:
                raise DeviceError("设备刚被其他页面修改，未写入。", 409, backup=str(folder))
            try:
                # Update only the requested fields while preserving pins, images, and all other options.
                for section, fields in patches.items():
                    wanted = copy.deepcopy(current["sections"][section])
                    wanted.update(fields)
                    self.device.request("set" + section, wanted)
                    actual = self.get(section)
                    if any(actual.get(field) != value for field, value in fields.items()):
                        raise ValueError("Device read-back differs")
                result = self.read_settings_unlocked()
            except Exception as exc:
                raise DeviceError("未能确认所有设置保存成功，部分设置可能已写入。请重新读取；修改前备份已保留。",
                                  502, backup=str(folder), uncertain=True) from exc
            result["backup"] = str(folder)
            (folder / "after-common-settings.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
            return result


    def configuration_status(self):
        result = self.read()
        firmware, pins, gamepad = result['firmware'], result['pins'], result['gamepad']
        if 'pin02' not in pins:
            return {'ready': False, 'detail': '设备尚未提供完整的按键配置。'}
        board = firmware.get('boardConfig')
        if board != EXPECTED_BOARD:
            return {'ready': False, 'detail': f'检测到 {board or "未知型号"}，当前工具尚未适配其写入。'}
        if gamepad.get('profileNumber') != 1:
            return {'ready': False, 'detail': '设备已进入配置模式，但当前不是配置 1；请先在官方配置页切换到配置 1。'}
        return {'ready': True, 'detail': f'{firmware.get("boardConfigLabel", board)} · {firmware.get("version", "未知版本")}'}

    def capture(self):
        with self.lock:
            return self.device.request('getHeldPins')

    def cancel_capture(self):
        # Cancellation must not wait for the blocking getHeldPins request's lock.
        return self.device.request('abortGetHeldPins')

    def reboot(self, request):
        if request.get('bootMode') != 0:
            raise DeviceError('只支持返回手柄模式。', 400)
        with self.lock:
            self.device.request('reboot', {'bootMode': 0})
        return {'ok': True}
