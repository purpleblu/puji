"""Run with Python 3.13 on Windows x64. Outputs build/out."""
import os, sys, shutil, subprocess, hashlib, zipfile, urllib.request, tempfile
from pathlib import Path
from front import site,here,render

build=site/'build'
out=build/'out'
app=build/'app'
cache=Path(os.getenv('NO7ELY_CACHE',build/'cache')).resolve()
for folder in (out,app,cache,app/'notices'):folder.mkdir(parents=True,exist_ok=True)
version=(here/'version.txt').read_text().strip()
os.environ['NO7ELY_VERSION']=version
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def fetch(name,url,sha):
    target=cache/name
    if not target.exists() or digest(target)!=sha:
        print('Downloading',name,flush=True)
        with urllib.request.urlopen(url,timeout=180) as r,target.open('wb') as f:shutil.copyfileobj(r,f)
    if digest(target)!=sha:raise RuntimeError('Checksum failed for '+name)
    return target

def run(*args,cwd=site,timeout=300):
    print('Running',Path(args[0]).name,flush=True)
    subprocess.run([str(a) for a in args],cwd=cwd,check=True,timeout=timeout)

def runtimes():
    py=fetch('python.zip','https://www.python.org/ftp/python/3.13.12/python-3.13.12-embed-amd64.zip','76f238f606250c87c6beac75dccd35ee99070a13490555936abb6cb64ecce3d0')
    runtime=app/'python'
    with zipfile.ZipFile(py) as z:z.extractall(runtime)
    (runtime/'python313._pth').write_text('python313.zip\n.\n..\n',encoding='ascii')
    packages={
        'pillow-13.0.0-cp313-cp313-win_amd64.whl':'9dda0788a9932776a75d8bcc020076edc308ce2508b51f6739a45e3158b3fc42',
        'numpy-2.5.5-cp313-cp313-win_amd64.whl':'e0608d1585557b68dcb6a70a41654f7536567960afad79d91752d2863b242b68',
        'opencv_python_headless-5.1.0.95-cp37-abi3-win_amd64.whl':'2fd11ce2e88feb28869ad5762a31546ce0062e7c55c130c425ccd3918a19e4fa',
        'pypdfium2-5.16.0-py3-none-win_amd64.whl':'20b6c37a2e88c2f8a446f4c64fa782fb55851202026bff743583be7ea7be47dc'
    }
    for filename,sha in packages.items():
        wheel=cache/filename
        if not wheel.exists():
            package,ver=filename.split('-')[:2]
            run(sys.executable,'-m','pip','download','--no-deps','--only-binary=:all:','-d',cache,package+'=='+ver)
        if digest(wheel)!=sha:raise RuntimeError('Invalid wheel '+filename)
        with zipfile.ZipFile(wheel) as z:z.extractall(runtime)
    webview=fetch('webview.zip','https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3595.46/microsoft.web.webview2.1.0.3595.46.nupkg','f448c20859199ecd846a7d693710d143a8cd019ad1dcdc4cd6332d842d871054')
    with zipfile.ZipFile(webview) as z:
        for filename in ['lib/net462/Microsoft.Web.WebView2.'+a+'.dll' for a in ['WinForms','Core']]+['runtimes/win-x64/native/WebView2Loader.dll']:
            (app/Path(filename).name).write_bytes(z.read(filename))
        for name in ['LICENSE.txt','NOTICE.txt']:(app/'notices'/('WebView2-'+name)).write_bytes(z.read(name))
    dest=app/'engine'
    if os.getenv('NO7ELY_AUDIVERIS'):
        source=Path(os.environ['NO7ELY_AUDIVERIS'])
        shutil.copytree(source,dest/'Audiveris',dirs_exist_ok=True)
    else:
        msi=fetch('audiveris.msi','https://github.com/Audiveris/audiveris/releases/download/5.11.0/Audiveris-5.11.0-windowsConsole-x86_64.msi','5f1b4e96a12c53c7da426814b76e599363c4181e291855996e0a6878dda95f71')
        run('msiexec.exe','/a',msi,'/qn','TARGETDIR='+str(dest))
        for path in dest.glob('*.msi'):path.unlink()
    if not (dest/'Audiveris/Audiveris.exe').is_file():raise RuntimeError('Audiveris missing')
    shutil.copy(dest/'Audiveris/runtime/bin/msvcp140.dll',runtime)

def compile_app():
    render(app)
    for filename in ['server.py','recognize.py','NOTICE.txt','Audiveris-LICENSE.txt']:shutil.copy(here/filename,app)
    shutil.copytree(here,app/'source',ignore=shutil.ignore_patterns('__pycache__'),dirs_exist_ok=True)
    run(app/'python/python.exe','-B',here/'icon.py',build/'No7ely.ico')
    compiler=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    run(compiler,'/nologo','/target:winexe','/platform:x64','/optimize+','/win32icon:'+str(build/'No7ely.ico'),'/out:'+str(app/'No7ely.exe'),
        '/reference:'+str(app/'Microsoft.Web.WebView2.WinForms.dll'),'/reference:'+str(app/'Microsoft.Web.WebView2.Core.dll'),here/'No7ely.cs')

def package():
    compiler=Path(os.getenv('NO7ELY_ISCC',build/'Inno/ISCC.exe'))
    if not compiler.exists():
        setup=fetch('inno.exe','https://github.com/jrsoftware/issrc/releases/download/is-6_4_3/innosetup-6.4.3.exe','f3c42116542c4cc57263c5ba6c4feabfc49fe771f2f98a79d2f7628b8762723b')
        run(setup,'/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/CURRENTUSER','/NOICONS','/PORTABLE=1','/DIR='+str(compiler.parent))
    run(compiler,'/Qp',here/'installer.iss',timeout=600)
    exe=out/('No7ely-'+version+'-Windows-x64.exe')
    checksum=digest(exe)
    print(exe,exe.stat().st_size,checksum)
    exe.with_suffix('.exe.sha256').write_text(checksum+'  '+exe.name+'\n',encoding='ascii',newline='\n')

if __name__=='__main__':
    if '--reuse' not in sys.argv:runtimes()
    compile_app()
    if '--test' in sys.argv:
        with tempfile.TemporaryDirectory(dir=build) as state:
            os.environ['LOCALAPPDATA']=state
            run(app/'python/python.exe','-B','-c',"import server,json; result=json.loads(server.identify(open('web/scores/1.jpg','rb').read())); print(result['key'],len(result['notes']));assert len(result['notes'])>=200 and result['key']==5",cwd=app,timeout=260)
    if '--stage' not in sys.argv:package()
