"""Launch the local pregame and post-match viewer on loopback."""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
import webbrowser, json, secrets, sys
from opgg import Provider
ROOT=Path(__file__).resolve().parent
def serve():
    html=(ROOT/'dist/RiftDraft.html').read_text(encoding='utf-8')
    catalog=json.loads((ROOT/'dist/catalog.json').read_text(encoding='utf-8'))
    p=Provider(catalog['ids'],catalog['patch'])
    token=secrets.token_hex(20)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def respond(self,status,payload,mime='application/json'):
            b=payload.encode('utf-8')
            self.send_response(status)
            self.send_header('Content-Type',mime+'; charset=utf-8')
            self.send_header('X-Frame-Options','DENY')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(b)))
            self.end_headers()
            self.wfile.write(b)
        def do_GET(self):
            if self.path!='/' or self.headers.get('Host')!=host: return self.respond(404,'{}')
            self.respond(200,html.replace('LOCAL_API_TOKEN',token),'text/html')
        def do_POST(self):
            if (self.path!='/stats' or self.headers.get('Host')!=host or self.headers.get('Origin')!='http://'+host
                or self.headers.get('X-Rift')!=token or self.headers.get('Content-Type')!='application/json'):
                return self.respond(403,'{}')
            try:
                n=int(self.headers.get('Content-Length','0'))
                if not 1<=n<=160: raise ValueError()
                a=json.loads(self.rfile.read(n))
                if not isinstance(a,list) or len(a)!=3 or not all(isinstance(k,str) for k in a): raise ValueError()
                if a[0] not in p.ids or a[1] not in ('top','jungle','mid','adc','support') or (a[2] and a[2] not in p.ids) or a[0]==a[2]: raise ValueError()
            except (ValueError,TypeError): return self.respond(400,'{}')
            try: result=p.fetch(*a)
            except Exception as e:
                return self.respond(503,json.dumps({'version':str(e)=='version'}))
            self.respond(200,json.dumps(result))
    with ThreadingHTTPServer(('127.0.0.1',39741),Handler) as httpd:
        host='127.0.0.1:'+str(httpd.server_port)
        print('http://'+host,flush=True)
        if '--no-browser' not in sys.argv: webbrowser.open('http://'+host)
        try: httpd.serve_forever()
        except KeyboardInterrupt: pass

if __name__=='__main__': serve()
