"""Detached backend lifecycle, instance identity, and local control requests."""
import contextlib
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request

from . import ROOT, RUNTIME, SERVICE_ID, CONTROL_VERSION

OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

class LaunchError(Exception):
    pass

@contextlib.contextmanager
def exclusive_file_lock(filename):
    with Path(filename).open('a+b') as handle:
        if os.name == 'nt':
            import msvcrt
            handle.seek(0, os.SEEK_END)
            if handle.tell() == 0:
                handle.write(b'\0')
                handle.flush()
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            try:
                yield
            finally:
                handle.seek(0)
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl
            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
            try:
                yield
            finally:
                fcntl.flock(handle, fcntl.LOCK_UN)

def detached_process_options():
    if os.name == 'nt':
        return {'creationflags': subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP}
    return {'start_new_session': True}

class BackendRuntime:
    def __init__(self, port):
        self.port = port
        self.url = f'http://127.0.0.1:{port}'
        self.record = RUNTIME / f'backend-{port}.json'
        self.session = None
        self.log = None
        self.started_here = False

    def request(self, route, body=None, timeout=2):
        headers = {'Accept': 'application/json'}
        data = None
        if body is not None:
            headers.update({'Content-Type': 'application/json', 'Origin': self.url,
                            'X-Hitbox-Token': self.session['token']})
            data = json.dumps(body).encode()
        request = urllib.request.Request(self.url + route, data=data, headers=headers)
        with OPENER.open(request, timeout=timeout) as response:
            return json.load(response)

    def identify(self):
        try:
            session = self.request('/api/session')
        except (OSError, ValueError):
            return None
        if not isinstance(session, dict):
            raise LaunchError(f'端口 {self.port} 返回了无法识别的服务。请使用 --port 选择其他端口。')
        if session.get('serviceId') != SERVICE_ID or os.path.normcase(session.get('projectRoot', '')) != os.path.normcase(str(ROOT)):
            if session.get('device') == '192.168.7.1' and session.get('token'):
                raise LaunchError('当前端口运行着旧版后端。请先关闭旧启动终端中的服务，再重新启动。')
            raise LaunchError(f'端口 {self.port} 已被其他服务使用。请使用 --port 选择其他端口。')
        if session.get('controlVersion') != CONTROL_VERSION or not session.get('instanceId') or not session.get('token'):
            raise LaunchError('当前后端不支持此启动器的管理协议，请停止旧服务后重新启动。')
        return session

    def listening(self):
        try:
            with socket.create_connection(('127.0.0.1', self.port), timeout=.3):
                return True
        except OSError:
            return False

    @contextlib.contextmanager
    def launch_lock(self):
        RUNTIME.mkdir(mode=0o700, exist_ok=True)
        try:
            with exclusive_file_lock(RUNTIME / f'launcher-{self.port}.lock'):
                yield
        except (BlockingIOError, PermissionError) as exc:
            raise LaunchError('启动锁正被占用或无法访问，请稍后重试，并确认 .runtime 目录可写。') from exc

    def read_record(self):
        try:
            data = json.loads(self.record.read_text(encoding='utf-8'))
            return data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            return {}

    def start(self):
        with self.launch_lock():
            self.session = self.identify()
            if self.session:
                record = self.read_record()
                if record.get('instanceId') == self.session['instanceId']:
                    self.log = record.get('log')
                return False
            if self.listening():
                raise LaunchError(f'端口 {self.port} 正在使用但服务没有响应。请关闭占用程序或改用 --port。')
            stamp = time.strftime('%Y%m%d-%H%M%S')
            self.log = str(RUNTIME / f'backend-{self.port}-{stamp}-{os.getpid()}.log')
            with open(self.log, 'ab', buffering=0) as logfile:
                process = subprocess.Popen(
                    [sys.executable, '-u', '-m', 'backend.server', '--port', str(self.port)],
                    cwd=ROOT, stdin=subprocess.DEVNULL, stdout=logfile, stderr=subprocess.STDOUT,
                    close_fds=True, **detached_process_options())
            try:
                deadline = time.monotonic() + 12
                while time.monotonic() < deadline:
                    if process.poll() is not None:
                        raise LaunchError(f'后端未能启动。请查看日志：{self.log}')
                    session = self.identify()
                    if session:
                        if session.get('pid') != process.pid:
                            raise LaunchError('启动期间端口被另一个后端占用，请重试。')
                        self.session = session
                        record = {'pid': process.pid, 'port': self.port, 'instanceId': session['instanceId'],
                                  'projectRoot': str(ROOT), 'log': self.log}
                        temporary = self.record.with_suffix('.tmp')
                        temporary.write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
                        temporary.chmod(0o600)
                        temporary.replace(self.record)
                        self.started_here = True
                        return True
                    time.sleep(.15)
                raise LaunchError(f'后端启动超时。请查看日志：{self.log}')
            except BaseException:
                # This is the exact child just created, never a PID read from a stale file.
                if process.poll() is None:
                    process.terminate()
                    try:
                        process.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()
                raise

    def stop(self):
        session = self.identify()
        if not session:
            if self.listening():
                raise LaunchError('端口仍在使用但无法确认服务身份，未停止其他程序。')
            return False
        self.session = session
        instance = session['instanceId']
        try:
            self.request('/api/shutdown', {'instanceId': instance}, timeout=100)
        except (OSError, ValueError) as exc:
            raise LaunchError('未能确认后端收到停止请求，请稍后重试 stop。') from exc
        deadline = time.monotonic() + 35
        while time.monotonic() < deadline:
            current = self.identify()
            if (current and current['instanceId'] != instance) or (not current and not self.listening()):
                if self.read_record().get('instanceId') == instance:
                    self.record.unlink(missing_ok=True)
                self.started_here = False
                return True
            time.sleep(.2)
        raise LaunchError('后端正在等待已有请求结束。请稍后使用 status 查看状态，不要强制终止写入。')

    def device_status(self):
        try:
            result = self.request('/api/device-status', timeout=18)
        except urllib.error.HTTPError as exc:
            try:
                message = json.load(exc).get('error', '')
            except (ValueError, AttributeError):
                message = ''
            return False, message or '设备配置接口暂时不可用。'
        except (OSError, ValueError):
            return False, '没有收到设备配置接口的有效响应。'
        if not isinstance(result, dict) or not isinstance(result.get('ready'), bool):
            return False, '后端返回了无法识别的设备状态，请重新启动后再试。'
        return result['ready'], str(result.get('detail', ''))
