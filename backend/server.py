"""Local HTTP adapter: static frontend, session protection, and device-service routes."""
import argparse
import json
import os
import secrets
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from . import ROOT, FRONTEND, SERVICE_ID, CONTROL_VERSION
from .device import DeviceService, DeviceError

APP_RESOURCES = frozenset({
    '/', '/index.html', '/styles.css', '/assets/controller-art.json',
    '/src/app.mjs', '/src/core.mjs', '/src/state.mjs', '/src/dom.mjs',
    '/src/api.mjs', '/src/controller-profiles.mjs', '/src/mapping.mjs',
    '/src/files.mjs', '/src/device.mjs', '/src/settings.mjs',
    '/src/capabilities.mjs', '/src/navigation.mjs', '/src/render.mjs',
    '/src/board.mjs', '/src/controller.mjs',
})


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.mjs': 'text/javascript', '.js': 'text/javascript',
                      '.json': 'application/json', '.svg': 'image/svg+xml'}
    device_service = DeviceService()
    token = secrets.token_urlsafe(32)
    instance_id = secrets.token_urlsafe(18)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND), **kwargs)

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'")
        super().end_headers()

    def respond(self, data, status=200):
        raw = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def local_host(self):
        return self.headers.get('Host', '') in {
            f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}'}

    def do_GET(self):
        if not self.local_host():
            return self.respond({'error': '只允许本机访问。'}, 403)
        route = urlsplit(self.path).path
        if route == '/api/session':
            return self.respond({'token': self.token, 'device': '192.168.7.1', 'commonSettings': True,
                                 'serviceId': SERVICE_ID, 'projectRoot': str(ROOT), 'pid': os.getpid(),
                                 'instanceId': self.instance_id, 'controlVersion': CONTROL_VERSION})
        try:
            if route == '/api/capabilities':
                return self.respond(json.loads((FRONTEND / 'assets/capabilities.json').read_text(encoding='utf-8')))
            readers = {'/api/state': self.device_service.read,
                       '/api/settings': self.device_service.read_settings,
                       '/api/device-status': self.device_service.configuration_status}
            if route in readers:
                return self.respond(readers[route]())
        except DeviceError as exc:
            return self.respond({'error': str(exc), **exc.details}, exc.status)
        except Exception as exc:
            print('Read error:', repr(exc), flush=True)
            return self.respond({'error': '读取失败，请查看后台日志后重试。'}, 500)
        if route not in APP_RESOURCES:
            return self.respond({'error': 'Not found'}, 404)
        return super().do_GET()

    def do_POST(self):
        allowed_origins = {f'http://127.0.0.1:{self.server.server_port}',
                           f'http://localhost:{self.server.server_port}'}
        if (not self.local_host() or self.headers.get('Origin') not in allowed_origins
                or self.headers.get('X-Hitbox-Token') != self.token):
            return self.respond({'error': '请从本机配置页面操作。'}, 403)
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 500000:
                raise DeviceError('请求大小无效。', 400)
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict):
                raise DeviceError('请求格式无效。', 400)
            route = urlsplit(self.path).path
            if route == '/api/shutdown':
                if body.get('instanceId') != self.instance_id:
                    raise DeviceError('后端进程已变化，请重新执行 stop。', 409)
                with self.device_service.lock:
                    self.server.stopping = True
                    self.respond({'ok': True})
                    threading.Thread(target=self.server.shutdown, daemon=True).start()
                return
            if getattr(self.server, 'stopping', False):
                raise DeviceError('后端正在停止，请重新启动后再操作。', 503)
            actions = {
                '/api/settings/save': lambda: self.device_service.save_settings(body),
                '/api/save': lambda: self.device_service.save(body),
                '/api/backup': self.device_service.backup,
                '/api/capture': self.device_service.capture,
                '/api/capture/stop': self.device_service.cancel_capture,
                '/api/reboot': lambda: self.device_service.reboot(body),
            }
            if route not in actions:
                raise DeviceError('Not found', 404)
            return self.respond(actions[route]())
        except DeviceError as exc:
            return self.respond({'error': str(exc), **exc.details}, exc.status)
        except (ValueError, TypeError):
            return self.respond({'error': '请求格式无效。'}, 400)
        except Exception as exc:
            print('Request error:', repr(exc), flush=True)
            return self.respond({'error': '本地程序遇到错误，请查看后台日志。'}, 500)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    args = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
    server.daemon_threads = False
    print(f'Hitbox Studio: http://127.0.0.1:{args.port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
