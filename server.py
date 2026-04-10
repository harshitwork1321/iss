import http.server
import socketserver
import urllib.request
import os
import time

PORT = 3000
CACHE_FILE = 'tle_cache.txt'
CACHE_DURATION = 4 * 60 * 60  # 4 hours in seconds
TLE_URL = 'https://celestrak.org/NORAD/elements/stations.txt'

class TLEProxyHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/api/tle':
            self.serve_tle()
        else:
            # Serve normal static files (index.html, css, js)
            super().do_GET()
            
    def serve_tle(self):
        # Decide whether we need to fetch a fresh file
        should_fetch = True
        if os.path.exists(CACHE_FILE):
            file_age = time.time() - os.path.getmtime(CACHE_FILE)
            if file_age < CACHE_DURATION:
                should_fetch = False
                
        if should_fetch:
            print("[CACHE MISS] Fetching fresh TLE from Celestrak -> " + TLE_URL)
            try:
                req = urllib.request.Request(TLE_URL, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req) as response:
                    data = response.read().decode('utf-8')
                    with open(CACHE_FILE, 'w', encoding='utf-8') as f:
                        f.write(data)
            except Exception as e:
                print(f"[ERROR] Failed to fetch TLE, falling back to cache if available: {e}")
        else:
            print("[CACHE HIT] Serving TLE from local cache...")
                
        if os.path.exists(CACHE_FILE):
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain')
            self.send_header('Cache-Control', 'max-age=3600')
            self.end_headers()
            with open(CACHE_FILE, 'rb') as f:
                self.wfile.write(f.read())
        else:
            self.send_error(500, "Cache does not exist and fetch failed.")

# This allows reusing the port if you restart frequently
socketserver.TCPServer.allow_reuse_address = True

with socketserver.TCPServer(("", PORT), TLEProxyHandler) as httpd:
    print(f"=== ISS Tracker Server Running ===")
    print(f"GUI: http://localhost:{PORT}")
    print(f"API Proxy Endpoint: http://localhost:{PORT}/api/tle")
    print(f"Caching duration: 4 hours")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
