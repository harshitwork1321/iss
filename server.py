import http.server
import socketserver
import urllib.request
import os
import time
import json

PORT = 3000
CACHE_FILE = 'tle_cache.txt'
CACHE_DURATION = 4 * 60 * 60  # 4 hours
TLE_URL = 'https://celestrak.org/NORAD/elements/stations.txt'

class TLEProxyHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        # Professional logging format
        print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {self.address_string()} - {format % args}")

    def do_GET(self):
        if self.path == '/api/tle':
            self.serve_tle()
        elif self.path == '/api/status':
            self.serve_status()
        else:
            super().do_GET()
            
    def serve_status(self):
        status = {
            "status": "online",
            "version": "3.0.0",
            "cache_initialized": os.path.exists(CACHE_FILE),
            "server_time": time.time()
        }
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(json.dumps(status).encode('utf-8'))

    def serve_tle(self):
        should_fetch = True
        if os.path.exists(CACHE_FILE):
            file_age = time.time() - os.path.getmtime(CACHE_FILE)
            if file_age < CACHE_DURATION:
                should_fetch = False
                
        if should_fetch:
            print(f"[CACHE] Refreshing TLE from {TLE_URL}...")
            try:
                req = urllib.request.Request(TLE_URL, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req) as response:
                    data = response.read().decode('utf-8')
                    with open(CACHE_FILE, 'w', encoding='utf-8') as f:
                        f.write(data)
            except Exception as e:
                print(f"[ERROR] Proxy failed: {e}")
        
        if os.path.exists(CACHE_FILE):
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain')
            self.send_header('Cache-Control', 'no-cache')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            with open(CACHE_FILE, 'rb') as f:
                self.wfile.write(f.read())
        else:
            self.send_error(500, "TLE unavailable")

socketserver.TCPServer.allow_reuse_address = True

if __name__ == "__main__":
    with socketserver.TCPServer(("", PORT), TLEProxyHandler) as httpd:
        print(f"--- ISS Tracker Backend V3 ---")
        print(f"Server: http://localhost:{PORT}")
        print(f"TLE Proxy: /api/tle")
        print(f"Health: /api/status")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server...")

