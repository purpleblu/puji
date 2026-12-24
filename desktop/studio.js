const colors=['#064fdf','#db0064']
$('help').onclick=()=>$('localInfo').showModal()
all('dialog .close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
async function bridge(route,file){
  const response=await fetch(route,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file})
  if(!response.ok)throw Error(await response.text())
  return response
}
function updatePanel(){
  const page=book[index]
  const busy=page.started&&page.pending
  document.body.classList.toggle('busy',!!busy)
  $('phase').textContent=busy?'Reading score…':book===demoBook?'Demo / DESIRE':page.failed?'Manual mode':'Recognized'
  $('amount').textContent=busy?Math.floor((Date.now()-page.started)/1000):page.notes.length
  $('unit').textContent=busy?'sec':'notes'
  $('retry').hidden=!page.failed||!!busy||!current
  $('details').textContent=busy?'Audiveris · On device':(page.failed?'Check the scan':signature(page))+(page.skipped?' / '+page.skipped+' unplaced':'')
}
function signature(page){
  const n=page.key||0
  return !n?'No key alterations':Math.abs(n)+' '+(n>0?'sharp':'flat')+(Math.abs(n)>1?'s':'')
}
setInterval(()=>{if(book[index].pending)updatePanel()},500)
function layoutNotes(info){
  const scale=sheet.width/1080
  const ink=inkMap(sheet.width,sheet.height)
  arrange(info.notes,(x,y,w,h)=>ink(x*scale,y*scale,w*scale,h*scale))
  return labels.map(({note:n,x,y,size})=>({x,y,size,hand:n.up?1:0,digit:n.d,sign:n.sign,plain:n.plain}))
}
async function show(i,collection=book){
  if(!collection[i])return
  const id=++request
  book=collection;index=i
  if(book===ownBook)userIndex=i
  else demoIndex=i
  const page=book[i]
  current=picture=null
  sheet.hidden=true
  resize(1)
  refresh()
  message('Opening page…')
  let url
  try{
    const blob=page.pdf?await (await bridge('pdf/'+page.number,page.file)).blob():page.file
    if(id!==request)return
    url=blob?URL.createObjectURL(blob):page.src
    const img=new Image()
    img.src=url
    await Promise.all([img.decode(),fontReady])
    if(id!==request)return
    const w=img.naturalWidth,h=img.naturalHeight
    const factor=Math.min(Math.max(1,2160/w),Math.sqrt(15500000/(w*h)),8192/w,8192/h)
    sheet.width=Math.round(w*factor);sheet.height=Math.round(h*factor)
    if(sheet.width<100||sheet.height<100)throw Error('This image is too small.')
    picture=img
    sheet.hidden=false
    paper.scrollTo(0,0)
    ctx.fillStyle='white';ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.drawImage(img,0,0,sheet.width,sheet.height)
    if(blob&&!page.done){
      if(!page.pending){
        page.started=Date.now()
        page.pending=bridge('recognize',blob).then(r=>r.json()).catch(()=>null)
      }
      updatePanel()
      message('Recognizing page '+(i+1)+' locally. First pass may take a minute…')
      const info=await page.pending
      if(id!==request)return
      page.pending=null
      page.failed=!info?.notes?.length
      if(!page.failed){
        page.key=info.key
        const auto=layoutNotes(info)
        page.skipped=info.notes.length-auto.length
        page.notes=auto.concat(page.notes)
        page.history=[]
      }
      page.done=true
    }
    current=page
    guide()
    draw()
    if(page.failed)message('Recognition failed. Use a clearer scan, retry, or click to mark by hand.')
    if(window.chrome?.webview)requestAnimationFrame(()=>requestAnimationFrame(()=>window.chrome.webview.postMessage('ready')))
  }catch(e){
    if(id!==request)return
    sheet.hidden=true
    current=null
    page.pending=null
    page.failed=true
    refresh()
    message('Cannot open page. Check the image or choose an unlocked PDF under 80 MB.')
  }finally{if(url&&blobURL(url))URL.revokeObjectURL(url)}
}
function blobURL(url){return url.startsWith('blob:')}
$('retry').onclick=()=>{book[index].done=false;show(index)}
async function loadFiles(files){
  const list=[]
  message('Reading files…')
  try{
    for(const file of files){
      const name=file.name.replace(/\.[^.]+$/,'')
      if(file.size>83886080)throw Error('Maximum size is 80 MB per file.')
      if(/\.pdf$/i.test(file.name)||file.type==='application/pdf'){
        const count=await (await bridge('pdf/count',file)).json()
        for(let number=0;number<count;number++)list.push({name,file,number,pdf:true,history:[],notes:[]})
      }else if(/^image\/(png|jpeg|webp)$/i.test(file.type))list.push({name,file,history:[],notes:[]})
    }
    if(!list.length)throw Error('Choose JPG, PNG, WebP or an unlocked PDF.')
    const first=ownBook.length
    ownBook.push(...list)
    annotated=keyed=true;erase=false
    show(first,ownBook)
  }catch(e){message(e.message)}
}

