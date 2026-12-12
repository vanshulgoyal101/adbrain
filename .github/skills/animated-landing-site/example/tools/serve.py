#!/usr/bin/env python3
"""A small local web server that answers Range requests, so a browser can seek inside a video.
The plain `python3 -m http.server` cannot do that, and then anything that follows a video's clock cannot be tested.
Usage: python3 serve.py <site folder> [port]      (default port 8795)"""
import http.server, os, re, sys

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_head(self):
        path = self.translate_path(self.path.split('?')[0])
        if os.path.isdir(path): path = os.path.join(path, 'index.html')
        if not os.path.isfile(path): self.send_error(404); return None
        size = os.path.getsize(path); rng = self.headers.get('Range'); f = open(path, 'rb')
        ctype = self.guess_type(path)
        m = re.match(r'bytes=(\d*)-(\d*)', rng) if rng else None
        if m:
            a = int(m.group(1) or 0); b = min(int(m.group(2) or size - 1), size - 1)
            self.send_response(206); self.send_header('Content-Type', ctype); self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Content-Range', f'bytes {a}-{b}/{size}'); self.send_header('Content-Length', str(b - a + 1)); self.end_headers()
            f.seek(a); self.range = (a, b); return f
        self.send_response(200); self.send_header('Content-Type', ctype); self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Length', str(size)); self.end_headers(); self.range = None; return f
    def copyfile(self, src, dst):
        if getattr(self, 'range', None):
            a, b = self.range; left = b - a + 1
            while left > 0:
                d = src.read(min(65536, left))
                if not d: break
                dst.write(d); left -= len(d)
        else: super().copyfile(src, dst)

if __name__ == '__main__':
    os.chdir(sys.argv[1] if len(sys.argv) > 1 else '.')
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 8795
    print('serving', os.getcwd(), 'on http://127.0.0.1:%d' % port, flush=True)
    http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
