import http.server, os, threading, webbrowser, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.wasm':'application/wasm'}
    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy','same-origin')
        self.send_header('Cross-Origin-Embedder-Policy','require-corp')
        super().end_headers()
    def log_message(self,*args):pass
if __name__=='__main__':
    with http.server.ThreadingHTTPServer(('127.0.0.1',8791),Handler) as server:
        url='http://127.0.0.1:8791/'
        print('Open '+url+'  |  Ctrl+C to quit',flush=True)
        if '--quiet' not in sys.argv:threading.Timer(.4,lambda:webbrowser.open(url)).start()
        try:server.serve_forever()
        except KeyboardInterrupt:pass
