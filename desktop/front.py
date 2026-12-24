from pathlib import Path
import shutil
here=Path(__file__).resolve().parent
site=here.parent
def render(app):
    web=app/'web'
    web.mkdir(exist_ok=True)
    def output(name,s):(web/name).write_text(s,encoding='utf-8')
    def read(name):return (site/name).read_text(encoding='utf-8')
    def portion(s,a,b):return s[s.index(a):s.index(b,s.index(a))]
    for name in ['style.css','desire.js','desktop/place.js','desktop/studio.css']:
        shutil.copy(site/name,web)
    for name in ['assets','scores']:
        shutil.copytree(site/name,web/name,dirs_exist_ok=True)
    src=read('index.html')
    page=read('desktop/studio.html')
    page=page.replace('<!--SYMBOLS-->',portion(src,'<svg class="symbols"','<header>'))
    page=page.replace('<!--STATION-->',portion(src,'<div id="station"','<div class="status mono">').replace('Download PNG','Save PNG'))
    page=page.replace('<!--CHANGE-->',portion(src,'<dialog id="change"','</body>'))
    output('index.html',page)
    js=read('site.js').split('function menu(')[0].replace(",$('screen')",'')
    output('ink.js',js)
    js=read('editor.js')
    js=js[:js.index('async function show(')]+read('desktop/studio.js')+'\n'+js[js.index("$('prev').onclick"):]
    js=js.replace(portion(js,'function loadFiles(files){\n  const accepted', "$('file').onchange"),'')
    js=js.replace("name:'DESIRE'","key:5,name:'DESIRE'").replace("$('key').hidden=book!==demoBook","$('key').hidden=false")
    js=js.replace(portion(js,"  $('details').textContent=(book===demoBook","  $('save').disabled"),"""  updatePanel()
  for(const control of palette.querySelectorAll('button,select'))control.disabled=!current
  $('view').disabled=!current
  $('key').disabled=!current||!annotated
  $('undo').disabled=!current?.history.length
""").replace("'Including five sharps from the key signature.'","'Key signature on. '+signature(current)")
    js=js.replace("function go(){ $('station').scrollIntoView({block:'start'}) }","function go(){paper.scrollTo(0,0)}")
    output('studio.js',js)

