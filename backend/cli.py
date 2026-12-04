"""Terminal presentation and user workflows for the two public wrappers."""
import argparse
import contextlib
import os
import shlex
import signal
import subprocess
import sys
import threading
import time
import webbrowser

from . import ROOT
from .runtime import BackendRuntime, LaunchError
from .assets import prepare_frontend

def terminal_color_available(no_color=False):
    if (no_color or not sys.stdout.isatty() or 'NO_COLOR' in os.environ
            or os.environ.get('CLICOLOR') == '0' or os.environ.get('TERM') == 'dumb'):
        return False
    if os.name != 'nt':
        return bool(os.environ.get('TERM'))
    # Windows PowerShell may use the classic console: enable ANSI only when the
    # output handle supports virtual-terminal processing, otherwise use plain text.
    try:
        import ctypes
        from ctypes import wintypes
        import msvcrt
        kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        kernel.GetConsoleMode.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
        kernel.SetConsoleMode.argtypes = [wintypes.HANDLE, wintypes.DWORD]
        handle = msvcrt.get_osfhandle(sys.stdout.fileno())
        mode = wintypes.DWORD()
        return bool(kernel.GetConsoleMode(handle, ctypes.byref(mode))
                    and kernel.SetConsoleMode(handle, mode.value | 0x0004))
    except (OSError, ValueError, AttributeError):
        return False

def format_command(arguments):
    if os.name == 'nt':
        # PowerShell's call operator supports executable paths containing spaces.
        return '& ' + ' '.join("'" + str(arg).replace("'", "''") + "'" for arg in arguments)
    return ' '.join(shlex.quote(str(arg)) for arg in arguments)

def open_browser(url):
    if sys.platform == 'darwin':
        result = subprocess.run(['open', url], stdin=subprocess.DEVNULL,
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return result.returncode == 0
    if os.name == 'nt':
        os.startfile(url)
        return True
    return webbrowser.open(url, new=2)

class Console:
    def __init__(self, no_color=False):
        self.interactive = sys.stdin.isatty() and sys.stdout.isatty()
        self.color = terminal_color_available(no_color)
        self.animate = self.interactive and self.color

    def style(self, text, role='info'):
        colors = {'info': '36', 'success': '32', 'warning': '33', 'error': '31', 'muted': '90', 'title': '1'}
        return f'\033[{colors[role]}m{text}\033[0m' if self.color else text

    def line(self, text='', role='info', indent=0):
        print(' ' * indent + self.style(text, role), flush=True)

    @contextlib.contextmanager
    def waiting(self, message):
        done = threading.Event()
        worker = None
        if self.animate:
            frames = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'
            if 'utf' not in (sys.stdout.encoding or '').lower():
                frames = '|/-\\'
            def animate():
                index = 0
                while not done.is_set():
                    sys.stdout.write('\r\033[2K' + self.style(frames[index % len(frames)] + ' ' + message))
                    sys.stdout.flush()
                    index += 1
                    done.wait(.1)
            sys.stdout.write('\033[?25l')
            sys.stdout.flush()
            worker = threading.Thread(target=animate, daemon=True)
            worker.start()
        else:
            self.line(message)
        try:
            yield
        finally:
            done.set()
            if worker:
                worker.join()
                sys.stdout.write('\r\033[2K\033[?25h')
                sys.stdout.flush()

def entry_command(action=None, port=8765):
    wrapper = ROOT / ('hitbox.ps1' if os.name == 'nt' else 'hitbox.sh')
    arguments = [str(wrapper)]
    if action:
        arguments.append(action)
    if port != 8765:
        arguments += ['--port', str(port)]
    return format_command(arguments)


def stop_command(port):
    return entry_command('stop', port)


def wait_for_device(backend, ui, seconds):
    ui.line('请按住当前 START 功能对应的实体键，将设备插入电脑，进入配置模式后松开。', indent=2)
    ui.line('设备配置地址：http://192.168.7.1', 'muted', indent=2)
    while True:
        deadline = time.monotonic() + seconds
        message = '尚未检测到设备。'
        with ui.waiting('[2/3] 检测设备配置模式…'):
            while True:
                ready, message = backend.device_status()
                if ready:
                    break
                if not ui.interactive or time.monotonic() >= deadline:
                    break
                time.sleep(.6)
        if ready:
            ui.line('[2/3] 设备已就绪', 'success')
            ui.line(message, 'muted', indent=2)
            return True
        ui.line('[2/3] 设备尚未就绪', 'warning')
        ui.line(message, 'warning', indent=2)
        if not ui.interactive:
            raise LaunchError('非交互环境不等待输入。请正确插线后重试，或加 --offline 离线打开。')
        ui.line('回车重新检测  ·  o 离线打开  ·  q 退出', indent=2)
        while True:
            choice = input(ui.style('  选择：')).strip().lower()
            if choice in ('', 'o', 'q'):
                break
            ui.line('请输入回车、o 或 q。', 'warning', indent=2)
        if choice == 'o':
            return False
        if choice == 'q':
            raise KeyboardInterrupt

def cleanup_cancelled_start(backend, ui):
    if backend.started_here:
        try:
            with ui.waiting('正在停止本次新启动的后端…'):
                backend.stop()
            ui.line('本次新启动的后端已停止。', 'muted', indent=2)
        except (LaunchError, OSError):
            ui.line('后端可能仍在运行，可使用以下命令停止：', 'warning', indent=2)
            ui.line(stop_command(backend.port), indent=2)
    elif backend.session:
        ui.line('已存在的后端保持运行。停止命令：', 'muted', indent=2)
        ui.line(stop_command(backend.port), indent=2)

def main():
    parser = argparse.ArgumentParser(description='启动、查看或停止本机 Hitbox 控制台。',
                                     usage='%(prog)s [start|stop|status|build] [选项]')
    parser.add_argument('command', nargs='?', default='start', choices=['start', 'stop', 'status', 'build'],
                        help='start 启动（默认）；stop 停止；status 查看状态；build 生成 Pages 演示页面')
    parser.add_argument('--port', type=int, default=8765, help='本机服务端口，默认 8765')
    parser.add_argument('--offline', action='store_true', help='跳过设备检测，打开离线编辑界面')
    parser.add_argument('--no-open', action='store_true', help='不打开浏览器，仅显示地址')
    parser.add_argument('--no-color', action='store_true', help='关闭颜色和动态刷新')
    parser.add_argument('--wait', type=float, default=30, metavar='秒', help='每轮设备检测等待时间，默认 30 秒')
    args = parser.parse_args()
    if not 1 <= args.port <= 65535 or not 0 <= args.wait <= 300:
        parser.error('端口需为 1–65535，等待时间需为 0–300 秒。')
    ui = Console(args.no_color)
    backend = BackendRuntime(args.port)
    ui.line('Hitbox 控制台', 'title')
    ui.line(str(ROOT), 'muted', indent=2)
    ui.line()
    def interrupted(signum, frame):
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, interrupted)
    try:
        if args.command == 'build':
            from demo.build import build_demo
            with ui.waiting('正在生成 Pages 演示页面…'):
                output = build_demo()
            ui.line('演示页面已生成，可本地打开或发布到 GitHub Pages。', 'success')
            ui.line(str(output), indent=2)
            return 0
        if args.command == 'stop':
            with ui.waiting('正在停止本机后端，等待已有请求结束…'):
                stopped = backend.stop()
            ui.line('后端已停止。' if stopped else '后端未运行，无需停止。', 'success')
            return 0
        if args.command == 'status':
            session = backend.identify()
            if session:
                ui.line('后端正在运行。', 'success')
                ui.line(f'{backend.url}  ·  PID {session["pid"]}', indent=2)
                ui.line('停止：' + stop_command(args.port), indent=2)
            elif backend.listening():
                raise LaunchError('端口有程序监听，但当前无法确认是否为本项目后端。')
            else:
                ui.line('后端未运行。', 'muted')
                ui.line('启动：' + entry_command(), indent=2)
            return 0
        with ui.waiting('[1/3] 准备本机后端…'):
            prepare_frontend()
            started = backend.start()
        ui.line('[1/3] 后端已在后台启动' if started else '[1/3] 已复用运行中的后端', 'success')
        if args.offline:
            ready = False
            ui.line('[2/3] 已选择离线编辑，跳过设备检测', 'muted')
        else:
            ready = wait_for_device(backend, ui, args.wait)
        url = backend.url + ('/?connect=1' if ready else '/')
        if args.no_open:
            ui.line('[3/3] 页面已准备好，可手动打开', 'success')
        else:
            with ui.waiting('[3/3] 正在打开系统默认浏览器…'):
                opened = open_browser(url)
            ui.line('[3/3] 已请求打开系统默认浏览器' if opened else '[3/3] 浏览器未能自动打开，请手动访问地址',
                    'success' if opened else 'warning')
        ui.line(url, indent=2)
        ui.line()
        ui.line('启动完成，终端已释放；关闭终端不会停止后端。', 'success')
        ui.line('停止后端：' + stop_command(args.port), indent=2)
        wrapper = '.\\hitbox.ps1 stop' if os.name == 'nt' else './hitbox.sh stop'
        ui.line('项目目录内也可执行：' + wrapper + (f' --port {args.port}' if args.port != 8765 else ''), indent=2)
        if backend.log:
            ui.line('后台日志：' + str(backend.log), 'muted', indent=2)
        return 0
    except (KeyboardInterrupt, EOFError):
        ui.line('\n已取消当前操作。', 'warning')
        if args.command == 'start':
            cleanup_cancelled_start(backend, ui)
        return 130
    except (LaunchError, OSError, ValueError) as exc:
        ui.line('未完成：' + str(exc), 'error')
        if args.command == 'start':
            cleanup_cancelled_start(backend, ui)
        return 1
