"""Local launcher for the unchanged Korva 1.7 runtime."""
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
if not Path('studio17.mjs').exists():
 raise SystemExit('Extract the preset beside Start-Fusion.bat in the Korva 1.7 folder.')
from start_fusion import build,Handler,http,threading,webbrowser
if __name__=='__main__':
 build()
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
  url=f'http://127.0.0.1:{server.server_port}/pair64.html'
  print('Keep the browser tab visible. Ctrl+C stops this server.',url,flush=True)
  threading.Timer(.4,lambda:webbrowser.open(url)).start()
  try:server.serve_forever()
  except KeyboardInterrupt:pass
