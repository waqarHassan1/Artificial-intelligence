import http.server
import json
import os
import socketserver
import urllib.error
import urllib.request

PORT = 8000
OPENAI_API_KEY = os.environ.get(
    "OPENAI_API_KEY",
    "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"
)
OPENAI_URL = "https://api.openai.com/v1/responses"


class ProxyHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type,Authorization")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_POST(self):
        if self.path != "/api/grok":
            return super().do_POST()

        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length)

        try:
            request_data = json.loads(body.decode("utf-8"))
        except json.JSONDecodeError:
            self.send_error(400, "Invalid JSON")
            return

        payload = {
            "model": request_data.get("model", "grok-1"),
            "input": request_data.get("input", ""),
            "max_output_tokens": request_data.get("max_output_tokens", 2500),
            "temperature": request_data.get("temperature", 0.7),
        }

        if not OPENAI_API_KEY:
            self.send_error(500, "OpenAI API key is not configured")
            return

        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {OPENAI_API_KEY}",
        }

        request_bytes = json.dumps(payload).encode("utf-8")
        openai_request = urllib.request.Request(
            OPENAI_URL,
            data=request_bytes,
            headers=headers,
            method="POST",
        )

        try:
            with urllib.request.urlopen(openai_request) as response:
                response_body = response.read()
                self.send_response(response.getcode())
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(response_body)
        except urllib.error.HTTPError as err:
            error_body = err.read()
            self.send_response(err.code)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(error_body)
        except Exception as err:
            self.send_error(500, f"Proxy error: {err}")


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    with socketserver.TCPServer(("", PORT), ProxyHTTPRequestHandler) as httpd:
        print(f"Serving at http://127.0.0.1:{PORT}")
        print("Use Ctrl+C to stop.")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("Shutting down server...")
            httpd.server_close()
