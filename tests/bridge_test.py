import importlib.util
import json
from pathlib import Path
import threading
import unittest
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.request import Request,urlopen
from urllib.error import HTTPError

path=Path(__file__).resolve().parents[1]/'hyper2000_zensdk_bridge'/'bridge.py'
spec=importlib.util.spec_from_file_location('bridge',path)
bridge=importlib.util.module_from_spec(spec);spec.loader.exec_module(bridge)

class BridgeTest(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.seen=[]
  class Upstream(BaseHTTPRequestHandler):
   def log_message(self,*args):pass
   def handle_request(self):
    body=self.rfile.read(int(self.headers.get('Content-Length',0)))
    cls.seen.append((self.command,self.path,body,self.headers.get('Authorization')))
    code=200;data=b'{"sn":"TEST","properties":{"writeRsp":0}}'
    if body==b'{"force_error":true}':code=422;data=b'{"error":"test rejection"}'
    self.send_response(code);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
   do_GET=handle_request
   do_POST=handle_request
  cls.upstream=ThreadingHTTPServer(('127.0.0.1',0),Upstream)
  cls.worker=threading.Thread(target=cls.upstream.serve_forever,daemon=True);cls.worker.start()
  handler=bridge.make_handler({'node_red_url':f'http://127.0.0.1:{cls.upstream.server_port}/endpoint','username':'test','password':'secret'})
  handler.log_message=lambda *args:None
  cls.server=ThreadingHTTPServer(('127.0.0.1',0),handler)
  cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start()
  cls.base=f'http://127.0.0.1:{cls.server.server_port}'
 @classmethod
 def tearDownClass(cls):
  for s in [cls.server,cls.upstream]:s.shutdown();s.server_close()
  cls.thread.join();cls.worker.join()
 def request(self,path,body=None):
  req=Request(self.base+path,data=body,headers={'Content-Type':'application/json'})
  try:
   with urlopen(req,timeout=5) as r:return r.status,json.load(r)
  except HTTPError as e:return e.code,json.load(e)
 def test_get_maps_root_to_endpoint(self):
  status,data=self.request('/properties/report');self.assertEqual(status,200)
  self.assertEqual(self.seen[-1][:3],('GET','/endpoint/properties/report',b''))
  self.assertEqual(self.seen[-1][3],'Basic dGVzdDpzZWNyZXQ=')
 def test_post_preserves_json_body_and_method(self):
  body=b'{"sn":"TEST","properties":{"outputLimit":100}}'
  self.assertEqual(self.request('/properties/write',body)[0],200)
  self.assertEqual(self.seen[-1][:3],('POST','/endpoint/properties/write',body))
 def test_upstream_errors_are_forwarded(self):
  self.assertEqual(self.request('/properties/write',b'{"force_error":true}'),(422,{'error':'test rejection'}))
 def test_other_routes_are_not_exposed(self):
  count=len(self.seen)
  self.assertEqual(self.request('/')[0],404)
  self.assertEqual(self.request('/properties/report?other=1')[0],404)
  self.assertEqual(len(self.seen),count)
 def test_oversized_write_is_rejected(self):
  count=len(self.seen)
  self.assertEqual(self.request('/properties/write',b'x'*8193)[0],413)
  self.assertEqual(len(self.seen),count)

if __name__=='__main__':unittest.main()
