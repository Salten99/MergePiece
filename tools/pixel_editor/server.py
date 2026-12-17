"""Local server for the pixel editor. Serves the editor and lets it open and save PNGs inside one folder.

    py tools/pixel_editor/server.py [port] [folder]

port defaults to the PORT environment variable, then 8141. folder defaults to the repository root.
It listens on 127.0.0.1 only. Writes are PNGs only, inside the folder only, plus the sprite checklist.

/game/... serves the web game (MergePiece/) read-only, so the sprite list can read the game's data files.
/api/checklist reads and writes sprite_checklist.json next to this file (which sprites are marked done).
"""
import io, json, os, sys, urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', '..'))
SKIP = {'.git', '.godot', 'node_modules', '__pycache__', '.import', '.claude'}
MAX_SIDE = 8192
GAME = os.path.join(ROOT, 'MergePiece')
CHECKLIST = os.path.join(HERE, 'sprite_checklist.json')
TYPES = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.json': 'application/json'}


def inside(rel):
    """Absolute path for a folder-relative path, or None if it escapes the folder."""
    p = os.path.abspath(os.path.join(ROOT, urllib.parse.unquote(rel).lstrip('/\\')))
    return p if os.path.commonpath([p, ROOT]) == ROOT else None


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=HERE, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == '/api/list':
            out = []
            for d, dirs, files in os.walk(ROOT):
                dirs[:] = sorted(x for x in dirs if x not in SKIP)
                out += [os.path.relpath(os.path.join(d, f), ROOT).replace('\\', '/') for f in sorted(files) if f.lower().endswith('.png')]
                if len(out) > 100000: break
            return self.send_json({'root': ROOT, 'files': out})
        if path == '/api/checklist':
            try: data = json.load(open(CHECKLIST, encoding='utf8'))
            except (OSError, ValueError): data = {}
            return self.send_json(data)
        if path.startswith('/game/'):
            p = os.path.abspath(os.path.join(GAME, urllib.parse.unquote(path[len('/game/'):])))
            if os.path.commonpath([p, GAME]) != GAME or not os.path.isfile(p): return self.send_error(404)
            data = open(p, 'rb').read()
            self.send_response(200); self.send_header('Content-Type', TYPES.get(os.path.splitext(p)[1].lower(), 'application/octet-stream'))
            self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
            return
        if path.startswith('/files/'):
            p = inside(path[len('/files/'):])
            if not p or not os.path.isfile(p): return self.send_error(404)
            data = open(p, 'rb').read()
            self.send_response(200); self.send_header('Content-Type', 'image/png')
            self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
            return
        return super().do_GET()

    def do_PUT(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == '/api/checklist':
            try:
                data = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
                assert isinstance(data, dict)
            except Exception as e:
                return self.send_error(400, f'not a JSON object: {e}')
            tmp = CHECKLIST + '.tmp'
            with open(tmp, 'w', encoding='utf8') as f: json.dump(data, f, indent=1, sort_keys=True)
            os.replace(tmp, CHECKLIST)
            self.send_response(204); self.end_headers()
            return
        p = inside(path[len('/files/'):]) if path.startswith('/files/') else None
        if not p or not p.lower().endswith('.png'): return self.send_error(403, 'only .png files inside the folder')
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        try:
            im = Image.open(io.BytesIO(data)); im.load()
            assert im.format == 'PNG' and max(im.size) <= MAX_SIDE, im.size
        except Exception as e:
            return self.send_error(400, f'not a PNG: {e}')
        os.makedirs(os.path.dirname(p), exist_ok=True)
        tmp = p + '.tmp'
        im.save(tmp, 'PNG'); os.replace(tmp, p)
        self.send_response(204); self.end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1] if len(sys.argv) > 1 else os.environ.get('PORT', 8141))
    print(f'pixel editor on http://localhost:{port}/  (files from {ROOT})', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
