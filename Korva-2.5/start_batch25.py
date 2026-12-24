import http.server
import threading
import webbrowser
from pathlib import Path
from start import Handler

REQUIRED_MODELS = [
    "onnx/condition.onnx",
    "onnx/duration_predictor.onnx",
    "onnx/fusion17.onnx",
    "onnx/text_encoder.onnx",
    "onnx/vocoder.onnx",
    "onnx/tts.json",
    "onnx/unicode_indexer.json",
]

def check_models():
    missing = [p for p in REQUIRED_MODELS if not Path(p).is_file()]
    if missing:
        raise FileNotFoundError("Missing required v2.5 model files:\n  " + "\n  ".join(missing))

if __name__ == "__main__":
    check_models()
    with http.server.ThreadingHTTPServer(("127.0.0.1", 8808), Handler) as server:
        url = "http://127.0.0.1:8808/studio25.html"
        print(url, "Ctrl+C to stop", flush=True)
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
