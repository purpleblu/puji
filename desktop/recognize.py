from pathlib import Path
import sys, zipfile, statistics, subprocess, tempfile, threading
import xml.etree.ElementTree as ET
import os
ROOT=Path(__file__).resolve().parent
CACHE=Path(os.environ.get('LOCALAPPDATA', tempfile.gettempdir()))/'No7ely'/'Cache'
CACHE.mkdir(exist_ok=True,parents=True)
import cv2 as cv
import numpy as np
from PIL import Image

lock = threading.Lock()
accidentals = {'SHARP':'#', 'FLAT':'♭', 'NATURAL':'', 'DOUBLE_SHARP':'##', 'DOUBLE_FLAT':'♭♭'}

def center(n):
    b = n.find('bounds')
    return (float(b.get('x')) + float(b.get('w'))/2) / 2.5

def matches(image):
    # Small print templates at a reference interline of nine pixels.
    specs = [(1,298,1115,9,25,'TREBLE',.81),(1,436,1111,11,13,'BASS',.83),
             (1,194,1036,6,9,'rest',.82),(1,806,872,7,5,'half',.87),
             (2,195,632,8,5,'whole',.86),(2,195,664,8,5,'whole',.85),
             (2,525,610,8,5,'whole',.89),(2,361,888,8,5,'whole',.93),
             (1,282,173,6,5,'solid',.9)]
    refs = {i:cv.imdecode(np.frombuffer((ROOT/'web'/f'scores/{i}.jpg').read_bytes(),dtype=np.uint8),0) for i in [1,2]}
    for i,x,y,w,h,label,threshold in specs:
        model = refs[i][y-h:y+h,x-w:x+w]
        scores = cv.matchTemplate(image,model,cv.TM_CCOEFF_NORMED)
        ys,xs = np.where((scores>threshold)&(scores==cv.dilate(scores,np.ones((7,7),np.uint8))))
        for u,v in zip(xs,ys):
            yield float(u+w),float(v+h),label

def parse(path, image):
    with zipfile.ZipFile(path) as book:
        root = ET.fromstring(book.read('sheet#1/sheet#1.xml'))
    links = {n.get('target'):n.get('source') for n in root.findall('.//relation') if n.find('alter-head') is not None}
    alterations = {n.get('id'):accidentals.get(n.get('shape')) for n in root.iter('alter')}
    staves = []
    for system in root.iter('system'):
        rows = system.findall('.//staff[@left]')
        for index,row in enumerate(rows):
            lines = [[(float(p.get('x'))/2.5,float(p.get('y'))/2.5) for p in line.findall('point')] for line in row.findall('lines/line')]
            if len(lines)!=5: continue
            gap = (lines[-1][0][1]-lines[0][0][1])/4
            staves.append((row.get('id'),lines[2],gap,index==0,len(rows)))
    if not staves: raise ValueError('No staves found. Try a straight, sharp scan.')
    scale = 9/statistics.median(s[2] for s in staves)
    normalized = cv.resize(image,None,fx=scale,fy=scale)
    extras = [(x/scale,y/scale,k) for x,y,k in matches(normalized)]
    notes = []
    keys = []
    for sid,line,gap,above,total in staves:
        def events(tag):
            return sorted(root.findall(f".//{tag}[@staff='{sid}'][bounds]"), key=center)
        def middle(x):
            return float(np.interp(x,*zip(*line)))
        clefs = [(center(c),c.get('kind')) for c in events('clef')]
        key = [(center(k),int(k.get('fifths','0'))) for k in events('key')]
        keys.extend(v for _,v in key)
        bars = [center(n) for n in events('barline')]
        heads = []
        for n in events('head'):
            if not n.get('pitch'): continue
            x,pitch = center(n),round(float(n.get('pitch')))
            # A slur touching a ledger line can resemble a hollow note.
            if n.get('shape')=='NOTEHEAD_VOID' and float(n.get('grade','1'))<.36:
                u,v = round(x*scale),round((middle(x)+pitch*gap/2)*scale)
                if (normalized[v-4:v+5,u-5:u+6]<145).sum()<43: continue
            heads.append((x,pitch,alterations.get(links.get(n.get('id')))))
        ignore = []
        for x,y,kind in extras:
            if not line[0][0]+3*gap<x<line[-1][0]: continue
            pitch = (y-middle(x))*2/gap
            if kind in ('BASS','TREBLE') and abs(pitch)<1.6:
                clefs.append((x,kind))
                ignore.append((x,1.1*gap))
            elif kind=='rest' and abs(pitch)<2:
                ignore.append((x,.72*gap))
            elif kind in ('half','whole','solid') and abs(pitch)<17:
                if kind=='solid' and (x<line[0][0]+10*gap or abs(pitch)>6): continue
                if any(abs(a-x)<gap and abs(b-pitch)<1.35 for a,b,_ in heads): continue
                if min(abs(y-float(np.interp(x,*zip(*other)))) for _,other,*_ in staves) < abs(y-middle(x))-.1: continue
                heads.append((x,round(pitch),None))
        clefs.sort()
        state = {}
        for x,pitch,mark in sorted(heads,key=lambda h:h[0]):
            if any(abs(x-a)<width for a,width in ignore): continue
            clef = next((v for a,v in reversed(clefs) if a<=x),'TREBLE' if above else 'BASS')
            fifths = next((v for a,v in reversed(key) if a<=x),key[0][1] if key else (keys[-1] if keys else 0))
            height = {'BASS':22,'ALTO':28,'TENOR':26}.get(clef,34)-pitch
            digit = height%7+1
            bar = sum(a<x for a in bars)
            if mark is not None: state[bar,height] = mark
            local = state.get((bar,height))
            signature = '4152637' if fifths>0 else '7362514'
            sign = ('#' if fifths>0 else '♭') if str(digit) in signature[:abs(fifths)] else ''
            y = middle(x)+pitch*gap/2
            if any(n['staff']==sid and abs(n['x']-x)<gap*.7 and abs(n['y']-y)<gap*.35 for n in notes): continue
            notes.append(dict(staff=sid,x=round(x,2),y=round(y,2),mid=round(middle(x),2),gap=round(gap,2),
                              up=above if total>1 else clef!='BASS',d=digit,sign=sign if local is None else local,plain=local or ''))
    if not notes: raise ValueError('No notes found. Try a clearer page.')
    return dict(notes=notes,key=statistics.mode(keys) if keys else 0)

def recognize(im):
    height = round(im.height*1080/im.width)
    if not 200<=height<=5500: raise ValueError('Please open one full page at a time.')
    gray = im.convert('L')
    with lock,tempfile.TemporaryDirectory(dir=CACHE) as folder:
        path = Path(folder)
        gray.resize((2700,round(height*2.5)),Image.Resampling.BICUBIC).save(path/'page.png')
        subprocess.run([str(ROOT/'engine'/'Audiveris'/'Audiveris.exe'),'-batch','-save','-step','PAGE','-output',str(path),'--',str(path/'page.png')],
                       timeout=200,stdout=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW)
        return parse(next(path.rglob('page.omr')),np.array(gray.resize((1080,height))))

