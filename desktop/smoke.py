"""Exercise the same HTTP worker and threaded request path as the Windows app."""
import json,os,subprocess,urllib.request,urllib.parse
from pathlib import Path

app=Path.cwd()
worker=subprocess.Popen([str(app/'python/python.exe'),'-B','server.py'],cwd=app,
                        stdin=subprocess.PIPE,stdout=subprocess.PIPE,creationflags=subprocess.CREATE_NO_WINDOW)
try:
    url=worker.stdout.readline().decode().strip()
    assert url.startswith("http://127.0.0.1:")
    origin='http://'+urllib.parse.urlsplit(url).netloc
    score=(app/'web/scores/1.jpg').read_bytes()
    request=urllib.request.Request(url+'recognize',data=score,
        headers={'Content-Type':'application/octet-stream','Origin':origin})
    with urllib.request.urlopen(request,timeout=225) as response:
        data=json.load(response)
    print('Key and note count',data['key'],len(data['notes']))
    assert len(data['notes'])>=200 and data['key']==5
finally:
    worker.terminate()
    worker.wait(timeout=10)
