"""Two-route HTTP path bridge for the Home Assistant Node-RED app.
No device logic, tokens, entity mappings or third-party Python dependencies.
"""
import base64
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROUTES = {('GET','/properties/report'), ('POST','/properties/write')}


def make_handler(options):
    base=options['node_red_url'].rstrip('/')
    parsed=urlsplit(base)
    if parsed.scheme not in ('http','https') or not parsed.hostname or parsed.query or parsed.fragment or parsed.username:
        raise ValueError('node_red_url must be an HTTP(S) base URL without a query string or embedded credentials')
    headers={'Content-Type':'application/json','Accept':'application/json'}
    if options.get('username'):
        credentials=(options['username']+':'+options.get('password','')).encode()
        headers['Authorization']='Basic '+base64.b64encode(credentials).decode()

    class Handler(BaseHTTPRequestHandler):
        server_version='Hyper2000Bridge/0.3.0'
        def log_message(self, fmt, *args):
            # Never log credentials, request bodies, or headers.
            print('bridge:',fmt % args,flush=True)
        def reply(self,status,data):
            self.send_response(status)
            self.send_header('Content-Type','application/json')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        def do_GET(self): self.forward()
        def do_POST(self): self.forward()
        def forward(self):
            if (self.command,self.path) not in ROUTES:
                self.reply(404,b'{"error":"Unknown zenSDK route"}');return
            try:
                size=int(self.headers.get('Content-Length','0'))
                if size<0 or size>8192:
                    self.reply(413,b'{"error":"Body too large"}');return
                if self.headers.get('Transfer-Encoding'):
                    self.reply(400,b'{"error":"Content-Length required"}');return
                if self.command=='POST' and size==0:
                    self.reply(400,b'{"error":"JSON body required"}');return
                body=self.rfile.read(size) if self.command=='POST' else None
                req=Request(base+self.path,data=body,headers=headers,method=self.command)
                with urlopen(req,timeout=25) as upstream:
                    data=upstream.read(2*1024*1024+1)
                    if len(data)>2*1024*1024:
                        self.reply(502,b'{"error":"Upstream response too large"}');return
                    # Catch a Node-RED login page or wrong route instead of returning bogus API success.
                    json.loads(data)
                    self.reply(upstream.status,data)
            except HTTPError as exc:
                if exc.code in (401,403):
                    self.reply(502,b'{"error":"Node-RED authentication refused; configure bridge credentials"}')
                else:
                    data=exc.read(8192)
                    try:json.loads(data)
                    except (ValueError,UnicodeDecodeError):data=b'{"error":"Node-RED returned a non-JSON error; check node_red_url"}'
                    self.reply(exc.code,data)
            except (URLError,TimeoutError,OSError):
                self.reply(502,b'{"error":"Node-RED unreachable; check node_red_url and network port"}')
            except (ValueError,UnicodeDecodeError):
                self.reply(502,b'{"error":"Node-RED returned no valid JSON; check /endpoint path and authentication"}')
    return Handler


def main():
    with open('/data/options.json',encoding='utf-8') as f:options=json.load(f)
    server=ThreadingHTTPServer(('0.0.0.0',8089),make_handler(options))
    print('zenSDK bridge listening on port 8089; routes: /properties/report and /properties/write',flush=True)
    server.serve_forever()

if __name__=='__main__':main()
