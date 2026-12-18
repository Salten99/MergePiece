"""Local server for the customizer lab and the sprite editor: serves art/vendor/gh and lets editor.html save
touch-up layers. Only PUT /types/<sex>_<type>_touchup.png is writable, only as an 800x448 PNG, only from this machine.

    py lab_server.py [port]        (or the PORT environment variable; default 8139)
"""
import io, os, re, sys, urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'vendor', 'gh'))
WRITABLE = re.compile(r'^/types/(male|female)_[a-z]+_touchup\.png$')

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)

    def parse_request(self):
        # DNS rebinding guard: a hostile page can point its own domain at 127.0.0.1,
        # but its requests still carry that domain as Host, so only local names pass.
        if not super().parse_request(): return False
        if urllib.parse.urlsplit('//' + (self.headers.get('Host') or '')).hostname not in ('localhost', '127.0.0.1'):
            self.send_error(403, 'bad Host'); return False
        return True

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_PUT(self):
        path = self.path.split('?')[0]
        if not WRITABLE.match(path): return self.send_error(403, 'only touch-up layers can be saved')
        try: n = int(self.headers.get('Content-Length', ''))
        except ValueError: n = -1
        if not 0 <= n <= 8 << 20: return self.send_error(411, 'Content-Length missing or too big')
        data = self.rfile.read(n)
        try:
            im = Image.open(io.BytesIO(data)); im.load()
            assert im.size == (800, 448), im.size
        except Exception as e:
            return self.send_error(400, f'not an 800x448 PNG: {e}')
        tmp = os.path.join(ROOT, path.lstrip('/') + '.tmp')
        im.convert('RGBA').save(tmp, 'PNG'); os.replace(tmp, os.path.join(ROOT, path.lstrip('/')))
        self.send_response(204); self.end_headers()

if __name__ == '__main__':
    port = int(sys.argv[1] if len(sys.argv) > 1 else os.environ.get('PORT', 8139))
    print(f'lab on http://localhost:{port}/  (editor: /editor.html)', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
