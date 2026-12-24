"""Private loopback bridge. No upload directory and no network-facing listener."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import sys,os,secrets,hashlib,json,threading,mimetypes,tempfile,io
ROOT=Path(__file__).resolve().parent
WEB=ROOT/'web'
PREFIX='/'+secrets.token_hex(24)+'/'
pdf_lock=threading.Lock()
jobs=threading.Lock()

def pdf_page(raw,which):
    import pypdfium2 as pdf
    with pdf_lock,pdf.PdfDocument(raw) as doc:
        if which=='count': return str(len(doc)).encode()
        page=doc[int(which)]
        try:
            w,h=page.get_size()
            if not w or not .18<h/w<5.2: raise ValueError()
            bitmap=page.render(scale=min(2400/w,6000/h))
            try:
                result=io.BytesIO()
                bitmap.to_pil().save(result,format='PNG')
                return result.getvalue()
            finally: bitmap.close()
        finally: page.close()

def identify(raw):
    from recognize import recognize,CACHE,Image
    from PIL import ImageOps
    key=hashlib.sha256(raw).hexdigest()
    cache=CACHE/('01-'+key+'.json')
    with jobs:
        if cache.exists():return cache.read_bytes()
        with Image.open(io.BytesIO(raw)) as original:
            if original.width*original.height>50000000:raise ValueError('Image too large. Please resize it.')
            im=ImageOps.exif_transpose(original).convert('RGBA')
            sheet=Image.new('RGB',im.size,'white')
            sheet.paste(im,mask=im.getchannel('A'))
        data=json.dumps(recognize(sheet)).encode()
        with tempfile.NamedTemporaryFile(dir=CACHE,delete=False) as f:
            f.write(data)
        os.replace(f.name,cache)
        return data

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def send(self,data,kind='application/json',status=200):
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"frame-ancestors 'none'")
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def route(self):
        if self.headers.get('Host')!=self.server.host or not self.path.startswith(PREFIX):return None
        return self.path[len(PREFIX):].split('?')[0] or 'index.html'
    def do_GET(self):
        name=self.route()
        file=assets.get(name)
        if not file:return self.send_error(404)
        types={'.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.html':'text/html; charset=utf-8'}
        self.send(file.read_bytes(),types.get(file.suffix,mimetypes.guess_type(name)[0] or 'application/octet-stream'))
    def do_POST(self):
        route=self.route()
        if not route or self.headers.get('Origin')!='http://'+self.server.host or self.headers.get('Content-Type')!='application/octet-stream':
            return self.send_error(403)
        try:
            size=int(self.headers['Content-Length'])
            if not 0<size<=83886080:return self.send(b'Choose a file up to 80 MB.','text/plain',413)
            raw=self.rfile.read(size)
            if route=='recognize':return self.send(identify(raw))
            if route.startswith('pdf/'):
                n=route.split('/')[1]
                return self.send(pdf_page(raw,n),'application/json' if n=='count' else 'image/png')
            self.send_error(404)
        except (ConnectionError,BrokenPipeError):pass
        except Exception:
            msg='Could not open PDF. Check for a password or damaged page.' if route.startswith('pdf/') else 'No usable notes found. Try a clear, upright scan or add marks manually.'
            self.send(msg.encode(),'text/plain',422)

if __name__=='__main__':
    assets={f.relative_to(WEB).as_posix():f for f in WEB.rglob('*') if f.is_file()}
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    server.host='127.0.0.1:'+str(server.server_port)
    print('http://'+server.host+PREFIX,flush=True)
    def parent():
        # Monitor the launcher's lifetime without blocking the Windows CRT on stdin.
        import ctypes
        from ctypes import wintypes
        kernel=ctypes.WinDLL('kernel32',use_last_error=True)
        kernel.OpenProcess.restype=wintypes.HANDLE
        handle=kernel.OpenProcess(0x00100000,False,os.getppid())
        if handle:
            kernel.WaitForSingleObject(wintypes.HANDLE(handle),0xFFFFFFFF)
            kernel.CloseHandle(wintypes.HANDLE(handle))
            server.shutdown()
    threading.Thread(target=parent,daemon=True).start()
    server.serve_forever()
