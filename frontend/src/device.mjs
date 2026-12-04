// Device read, physical-button capture, backup, write, and reboot workflows.
import { KEYS, pinName, clone } from "./core.mjs";
import { $, notice, download } from "./dom.mjs";
import { state, currentKey, changed } from "./state.mjs";
export function createDeviceActions({
  api,
  handleError,
  render,
  rowsHTML,
  startupText,
  commonSettingsCount
}) {
  async function connect() {
    if (changed().length && !confirm('读取设备会替换当前草稿。需要保留的话，请先导出方案。继续读取？')) return;
    state.busy = true;
    notice('正在读取 USB 配置页面…');
    render();
    try {
      const data = await api('/api/state');
      state.base = {
        pins: data.pins,
        gamepad: data.gamepad
      };
      state.draft = clone(state.base);
      if (data.firmware) state.deviceFirmware = data.firmware;
      state.revision = data.revision;
      state.connected = true;
      state.undo = [];
      $('startup-mode').value = String(state.draft.gamepad.inputMode);
      notice(`已读取 ${data.firmware.boardConfigLabel} · ${data.firmware.version}` + (data.gamepad.profileNumber !== 1 ? '\n当前不是配置 1，本工具已暂停写入。' : ''), 'success');
    } catch (error) {
      handleError(error);
    } finally {
      state.busy = false;
      render();
    }
  }
  async function capture() {
    if (state.capturing) {
      state.capturing = false;
      await api('/api/capture/stop', {}).catch(() => {});
      return;
    }
    state.capturing = true;
    state.busy = true;
    render();
    notice('请在设备上按住想找的按钮约 1 秒，再松开。正在等待输入…');
    try {
      const end = Date.now() + 30000;
      while (state.capturing && Date.now() < end) {
        const data = await api('/api/capture', {});
        if (!state.capturing) break;
        const pins = data.heldPins || [],
          pin = pins.find(n => KEYS.some(k => k.pin === n));
        if (pin !== undefined) {
          state.selected = pin;
          state.highlight = [pin];
          notice(`找到了：${currentKey().name}。现在可在右侧改键。`, 'success');
          return;
        }
      }
      notice(state.capturing ? '这次没有收到输入，可点击“定位实体按键”再试一次。' : '已停止定位。');
    } catch (error) {
      handleError(error);
    } finally {
      state.capturing = false;
      state.busy = false;
      render();
    }
  }
  async function backup() {
    state.busy = true;
    render();
    notice('正在保存设备完整快照…');
    try {
      const data = await api('/api/backup', {});
      $('backup-location').textContent = `已保存到 ${data.backup}`;
      download(data.config, `hitbox-device-${Date.now()}.gp2040`);
      notice('设备快照已保存在本机，按键备份也已导出。', 'success');
    } catch (error) {
      handleError(error);
    } finally {
      state.busy = false;
      render();
    }
  }
  function review() {
    const edits = changed();
    if (!edits.length) return;
    $('review-list').innerHTML = rowsHTML(edits);
    $('review-startup').textContent = startupText().title + '。' + startupText().detail;
    $('save-dialog').showModal();
  }
  async function save() {
    const edits = changed(),
      changes = Object.fromEntries(edits.map(k => [pinName(k.pin), k.after]));
    $('save-dialog').close();
    state.busy = true;
    notice('正在备份，然后写入并读取核对…');
    render();
    try {
      const data = await api('/api/save', {
        changes,
        revision: state.revision
      });
      state.base = {
        pins: data.pins,
        gamepad: data.gamepad
      };
      state.draft = clone(state.base);
      if (data.firmware) state.deviceFirmware = data.firmware;
      state.revision = data.revision;
      state.connected = true;
      state.undo = [];
      $('startup-mode').value = String(state.draft.gamepad.inputMode);
      $('backup-location').textContent = `修改前备份：${data.backup}`;
      notice('已写入并读回核对。点击“返回手柄模式”，即可接回游戏设备。', 'success');
    } catch (error) {
      handleError(error);
    } finally {
      state.busy = false;
      render();
    }
  }
  async function reboot() {
    state.busy = true;
    render();
    try {
      await api('/api/reboot', {
        bootMode: 0
      });
      state.connected = false;
      state.revision = null;
      notice('已请求返回手柄模式。现在可接回对应的主机。若要继续改键，按住 START 插回电脑。', 'success');
    } catch (error) {
      handleError(error);
    } finally {
      state.busy = false;
      render();
    }
  }
  return {
    connect,
    capture,
    backup,
    review,
    save,
    reboot
  };
}
