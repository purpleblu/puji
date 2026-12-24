// Page coordinates always use 1080 units across, regardless of zoom or export size.
const sheet=$('sheet'), ctx=sheet.getContext('2d'), paper=$('paper')
const demoBook=DESIRE.map((rows,i)=>({
  name:'DESIRE',src:'scores/'+(i+1)+'.jpg',history:[],
  notes:rows.map(([x,y,size,hand,digit,sign,plain])=>({x,y,size,hand,digit,sign,plain}))
}))
const ownBook=[]
let book=demoBook, index=0, current=null, picture, zoom=1, keyed=true, annotated=true, erase=false, request=0
let userIndex=0, demoIndex=0, brush={digit:1,hand:1,sign:'',size:24}
const fmt=n=>String(n).padStart(2,'0')
const fontReady=document.fonts.load('600 32px Fredoka')
function message(s){$('notice').textContent=s}
function guide(){
  message(!annotated?'Original view. Turn on annotations to edit.':erase?'Tap a number to erase it. Tap Erase again to stop.':'Choose a hand and number, then tap the score. Tap any number to edit it.')
}
function refresh(){
  press($('view'),annotated)
  press($('key'),keyed)
  press($('erase'),erase)
  $('palette').hidden=!annotated
  $('key').hidden=book!==demoBook
  $('key').disabled=!annotated
  $('undo').disabled=!current?.history.length
  $('return').hidden=book!==demoBook||!ownBook.length
  $('prev').disabled=index===0
  $('next').disabled=index===book.length-1
  $('counter').textContent=fmt(index+1)+' / '+fmt(book.length)
  $('book').textContent=book[index].name
  $('details').textContent=(book===demoBook?'Demo · 5 sharps':'Manual')+(current?' / '+current.notes.length+' marks':'')
  $('save').disabled=!current
  sheet.style.cursor=annotated?'crosshair':'default'
}
function resize(n){
  const old=zoom
  zoom=Math.max(1,Math.min(5,n))
  sheet.style.width=zoom*100+'%'
  $('scale').textContent=zoom*100+'%'
  $('minus').disabled=zoom===1
  $('plus').disabled=zoom===5
  paper.scrollTo((paper.scrollLeft+paper.clientWidth/2)*zoom/old-paper.clientWidth/2,(paper.scrollTop+paper.clientHeight/2)*zoom/old-paper.clientHeight/2)
}
$('minus').onclick=()=>resize(zoom-.5)
$('plus').onclick=()=>resize(zoom+.5)
$('scale').onclick=()=>resize(1)

function draw(){
  if(!current)return
  const sc=sheet.width/1080,h=sheet.height/sc
  ctx.setTransform(sc,0,0,sc,0,0)
  ctx.fillStyle='white'
  ctx.fillRect(0,0,1080,h)
  ctx.drawImage(picture,0,0,1080,h)
  ctx.textAlign='center'
  if(annotated)for(const n of current.notes){
    const {x,y,size,digit,hand}=n
    const sign=keyed?n.sign:n.plain
    ctx.fillStyle=colors[hand]
    ctx.font='600 '+(size*1.13)+'px Fredoka, sans-serif'
    ctx.fillText(digit,x+(sign?size*.18:0),y+size*.38,size*.72)
    if(sign){
      ctx.font='bold '+size*.78+'px Arial'
      ctx.fillText(sign,x-size*.29,y+size*.11,size*.41)
    }
  }
  refresh()
}
async function show(i, collection=book){
  if(!collection[i])return
  const id=++request
  book=collection
  index=i
  if(book===ownBook)userIndex=i
  else demoIndex=i
  const page=book[i]
  current=null
  picture=null
  sheet.hidden=true
  resize(1)
  refresh()
  message('Opening page…')
  const img=new Image()
  const url=page.file?URL.createObjectURL(page.file):page.src
  try{
    img.src=url
    await Promise.all([img.decode(),fontReady])
    if(id!==request)return
    const w=img.naturalWidth,h=img.naturalHeight
    const factor=Math.min(Math.max(1,2160/w),Math.sqrt(15500000/(w*h)),8192/w,8192/h)
    sheet.width=Math.round(w*factor)
    sheet.height=Math.round(h*factor)
    if(sheet.width<100||sheet.height<100)throw Error('size')
    current=page
    picture=img
    sheet.hidden=false
    paper.scrollTo(0,0)
    guide()
    draw()
  }catch{
    if(id!==request)return
    current=null
    sheet.hidden=true
    refresh()
    message('Could not open this page. Try a clear JPG, PNG or WebP image.')
  }finally{if(page.file)URL.revokeObjectURL(url)}
}
$('prev').onclick=()=>show(index-1)
$('next').onclick=()=>show(index+1)
$('return').onclick=()=>{annotated=true;erase=false;show(userIndex,ownBook)}
$('key').onclick=()=>{keyed=!keyed;draw();message(keyed?'Including five sharps from the key signature.':'Showing only accidentals within each measure.')}
$('view').onclick=()=>{annotated=!annotated;erase=false;guide();draw()}
function go(){ $('station').scrollIntoView({block:'start'}) }
all('.demo').forEach(b=>b.onclick=()=>{
  $('localInfo').close()
  annotated=true
  keyed=true
  erase=false
  show(demoIndex,demoBook)
  go()
})
all('.pick').forEach(b=>b.onclick=()=>$('file').click())
function loadFiles(files){
  const accepted=files.filter(f=>/^image\/(png|jpeg|webp)$/i.test(f.type))
  if(!accepted.length){
    $('editor').scrollIntoView()
    message('Please choose JPG, PNG or WebP images. PDFs require the local version.')
    return
  }
  annotated=true
  erase=false
  const first=ownBook.length
  for(const file of accepted){
    ownBook.push({file,name:file.name.replace(/\.[^.]+$/,''),notes:[],history:[]})
  }
  show(first,ownBook)
  go()
}
$('file').onchange=e=>{loadFiles([...e.target.files]);e.target.value=''}
document.ondragover=e=>{
  if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('drop').hidden=false}
}
document.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true}
document.ondrop=e=>{
  e.preventDefault()
  $('drop').hidden=true
  if(e.dataTransfer.files.length)loadFiles([...e.dataTransfer.files])
}

const palette=$('palette'), controls=$('controls')
palette.querySelector('.digits').innerHTML=Array.from({length:7},(_,i)=>'<button data-digit="'+(i+1)+'">'+(i+1)+'</button>').join('')
for(const selector of ['.hands','.digits','.signs'])controls.append(palette.querySelector(selector).cloneNode(true))
const sizePicker=$('size').cloneNode(true)
sizePicker.removeAttribute('id')
controls.append(sizePicker)
function sync(panel,tool){
  panel.style.setProperty('--hand',colors[tool.hand])
  for(const k of ['digit','hand','sign']){
    for(const el of panel.querySelectorAll('[data-'+k+']')) press(el,el.dataset[k]===String(tool[k]))
  }
  const select=panel.querySelector('select')
  select.value=tool.size
  if(!select.value){
    select.querySelector('.auto')?.remove()
    const option=new Option('Auto',tool.size,true,true)
    option.className='auto'
    select.add(option)
  }
}
function wire(panel,tool){
  sync(panel,tool)
  const select=panel.querySelector('select')
  select.onchange=()=>{tool.size=+select.value;if(panel===palette)useBrush()}
  for(const b of panel.querySelectorAll('button[data-digit],button[data-hand],button[data-sign]')){
    b.onclick=()=>{
      const key=Object.keys(b.dataset)[0],value=b.dataset[key]
      if(key==='sign')tool.sign=tool.sign===value?'':value
      else tool[key]=+value
      if(panel===palette)useBrush()
      sync(panel,tool)
    }
  }
}
function useBrush(){
  erase=false
  refresh()
  guide()
}
wire(palette,brush)
function edit(fn){
  if(!current)return
  current.history.push(current.notes.slice())
  if(current.history.length>100)current.history.shift()
  fn(current.notes)
  draw()
}
function change(n){
  const draft={...n,sign:keyed?n.sign:n.plain}
  const previous=draft.sign
  controls.querySelector('.auto')?.remove()
  wire(controls,draft)
  $('apply').onclick=()=>{
    if(previous!==draft.sign||n.digit!==draft.digit) draft.plain=draft.sign
    else draft.sign=n.sign
    edit(list=>list[list.indexOf(n)]=draft)
    $('change').close()
  }
  $('remove').onclick=()=>{edit(list=>list.splice(list.indexOf(n),1));$('change').close()}
  $('change').showModal()
}
$('erase').onclick=()=>{erase=!erase;refresh();guide()}
$('undo').onclick=()=>{
  if(!current?.history.length)return
  current.notes=current.history.pop()
  draw()
}
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.tagName==='SELECT'||!annotated)return
  const r=paper.getBoundingClientRect()
  if(r.bottom<0||r.top>innerHeight)return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$('undo').click()}
  else if(/^[1-7]$/.test(e.key)&&!e.ctrlKey&&!e.metaKey)palette.querySelector('[data-digit="'+e.key+'"]').click()
})
sheet.onclick=e=>{
  if(!current||!annotated)return
  const r=sheet.getBoundingClientRect(),ratio=1080/r.width
  const x=(e.clientX-r.left)*ratio,y=(e.clientY-r.top)*ratio
  let nearest, distance=Infinity
  for(const n of current.notes){
    const d=Math.hypot(n.x-x,n.y-y)
    if(d<Math.max(n.size*.55,6*ratio)&&d<distance){distance=d;nearest=n}
  }
  if(erase){
    if(nearest)edit(list=>list.splice(list.indexOf(nearest),1))
    return
  }
  if(nearest)return change(nearest)
  const s=brush.size*.58
  const note={...brush,x:Math.min(1080-s,Math.max(x,s)),y:Math.min(r.height*ratio-s,Math.max(y,s)),plain:brush.sign}
  edit(list=>list.push(note))
}
$('save').onclick=()=>{
  if(!current)return
  const name=current.name+'-'+fmt(index+1)+(annotated?'-No7ely':'-original')+'.png'
  sheet.toBlob(blob=>{
    if(!blob)return message('Could not export. Please try a smaller image.')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download=name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  },'image/png')
}
show(0)
