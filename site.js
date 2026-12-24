const $ = id => document.getElementById(id)
const all = selector => [...document.querySelectorAll(selector)]
const press = (node, value) => node.setAttribute('aria-pressed',value)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function fitText(){
  for(const svg of all('.fit')){
    const box=svg.firstElementChild.getBBox()
    svg.setAttribute('viewBox',[box.x+2,-74,box.width-4,75].join(' '))
  }
}
fitText()
document.fonts.ready.then(fitText)
function halftone(){
  const canvas=$('dots'), ctx=canvas.getContext('2d')
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(devicePixelRatio,2)
  canvas.width=w*scale
  canvas.height=h*scale
  ctx.scale(scale,scale)
  ctx.fillStyle='#ff63ae'
  ctx.fillRect(0,0,w,h)
  const step=w>740?3.5:2.6
  // Vary the size of each knockout to create a rolling halftone screen.
  for(let i=0;i<h/step+1;i++){
    const y=i*step, v=y/h
    if(v>.86){ctx.fillStyle='white';ctx.fillRect(0,y-step,w,h-y+step);break}
    const t=(v-.02)*1.27
    ctx.fillStyle='white'
    ctx.beginPath()
    for(let j=0;j<w/step+1;j++){
      const x=(j+(i%2)*.5)*step,u=x/w
      const wave=Math.sin(u*6.5+v*4)*.12+Math.sin(u*12-v*8)*.038
      const n=(Math.random()-.5)*.11
      const a=Math.max(0,Math.min(1,t+(wave+n)*Math.sin(v*Math.PI/.86)))
      const r=step*(a*.47+.23*a**5)
      if(r>.06){ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2)}
    }
    ctx.fill()
  }
}
new ResizeObserver(halftone).observe($('hero'))
function menu(open){
  $('links').classList.toggle('open',open)
  $('menu').setAttribute('aria-expanded',open)
  $('menu').textContent=open?'Close ×':'Menu +'
}
$('menu').onclick=()=>menu(!$('links').classList.contains('open'))
$('links').onclick=()=>menu(false)
all('.local').forEach(b=>b.onclick=()=>$('localInfo').showModal())
all('dialog .close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
all('dialog').forEach(d=>d.addEventListener('click',e=>{
  if(e.target!==d) return
  const r=d.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) d.close()
}))

const panels=all('.desk .window')
let topLayer=3
for(const panel of panels){
  const title=panel.querySelector('.bar')
  const close=title.querySelector('button')
  close.setAttribute('aria-label','Close '+title.textContent)
  close.onclick=()=>panel.hidden=true
  panel.onpointerdown=()=>panel.style.zIndex=++topLayer
  title.onpointerdown=e=>{
    if(e.target===close||innerWidth<=760||e.button!==0)return
    const area=panel.parentElement.getBoundingClientRect()
    const x=e.clientX-panel.offsetLeft,y=e.clientY-panel.offsetTop
    title.setPointerCapture(e.pointerId)
    title.onpointermove=p=>{
      panel.style.left=Math.max(0,Math.min(p.clientX-x,area.width-panel.offsetWidth))/area.width*100+'%'
      panel.style.top=Math.max(0,Math.min(p.clientY-y,area.height-panel.offsetHeight))/area.height*100+'%'
      panel.style.right=panel.style.bottom='auto'
    }
    title.onlostpointercapture=()=>title.onpointermove=null
  }
}
$('restore').onclick=()=>{
  panels.forEach(p=>{p.hidden=false;p.removeAttribute('style')})
  keySelect(0)
  setBadges(true)
  setPlaying(!reduced.matches)
}
matchMedia('(max-width:760px)').onchange=()=>panels.forEach(p=>p.removeAttribute('style'))

const parade=$('parade'), pen=parade.getContext('2d')
const colors=['#064fdf','#db0064']
const keyNames=['C','D','E','F','G','A','B']
const sharpCount=[0,2,4,-1,1,3,5]
let tone=0, badges=true, playing=!reduced.matches, visible=false, tick=0, frame=0, last=0
function keySelect(index){
  tone=(index+7)%7
  $('keyName').textContent=keyNames[tone]
  document.querySelector('.miniKeys').innerHTML='<i style="left:'+tone*100/7+'%"></i>'
  paint()
}
$('backKey').onclick=()=>keySelect(tone-1)
$('nextKey').onclick=()=>keySelect(tone+1)
function setBadges(value){
  badges=value
  press($('badges'),badges)
  $('badges').textContent=badges?'On':'Off'
  paint()
}
$('badges').onclick=()=>setBadges(!badges)
function setPlaying(value){
  playing=value
  $('pause').textContent=playing?'Ⅱ Pause':'▶ Play'
  animate()
}
$('pause').onclick=()=>setPlaying(!playing)
reduced.onchange=()=>setPlaying(!reduced.matches)
function animate(){
  cancelAnimationFrame(frame)
  if(visible && playing){
    const now=performance.now()
    tick+=Math.min(50,now-last)/1000
    last=now
    paint()
    frame=requestAnimationFrame(animate)
  }
}
new IntersectionObserver(([e])=>{visible=e.isIntersecting;animate()}).observe(parade)
function paint(){
  const c=pen
  c.setTransform(2,0,0,2,0,0)
  c.fillStyle='white'
  c.fillRect(0,0,750,375)
  for(const rh of [1,0]){
    const mid=rh?112:260, dir=rh?-1:1
    c.fillStyle='#161616'
    for(let j=-2;j<=2;j++)c.fillRect(0,mid+13*j,750,1)
    for(let i=0;i<11;i++){
      const x=(i*86+tick*57+(rh?40:0))%946-85
      const pos=(i*5+Math.floor(i/2)*3+tone+rh*3)%9-4
      const bounce=Math.max(0,Math.cos(tick*3+i*1.65+rh))**4
      const y=mid+pos*6.5+dir*bounce*17
      const digit=((rh?6:1)+7-pos+14)%7+1
      const fifths=sharpCount[tone]
      const sym=(fifths<0?'7362514':'4152637').slice(0,Math.abs(fifths)).includes(String(digit))?(fifths<0?'♭':'#'):''
      c.save()
      c.translate(x,y)
      c.rotate(dir*bounce*.15)
      c.fillStyle='#161616'
      c.beginPath()
      c.ellipse(0,0,12,8,-.42,0,2*Math.PI)
      c.fill()
      c.scale(-dir,-dir)
      c.fillRect(8,-43,3,42)
      if(i%3!==0){
        c.beginPath()
        c.moveTo(10,-43)
        c.bezierCurveTo(19,-32,35,-31,21,-11)
        c.bezierCurveTo(25,-26,15,-26,10,-30)
        c.fill()
      }
      c.restore()
      if(!badges)continue
      const phase=((tick*.35+i*.29+rh*.34)%1)
      const growth=Math.min(1,phase*6,(1-phase)*8)
      const size=growth*(1+.21*Math.sin(phase*24)*Math.exp(-phase*4))
      if(size<.01)continue
      c.save()
      c.translate(x,mid+dir*(77+bounce*11-(1-growth)*31))
      c.scale(size,size)
      c.fillStyle=colors[rh]
      c.beginPath()
      c.arc(0,0,23,0,Math.PI*2)
      c.fill()
      if(phase>.12&&phase<.28){
        for(let a=0;a<7;a++){
          c.rotate(2*Math.PI/7)
          c.fillRect(26+55*(phase-.12),-1,6*(.28-phase)*8,2)
        }
      }
      c.fillStyle='white'
      c.font='600 34px Fredoka, sans-serif'
      c.textAlign='center'
      c.fillText(digit,sym?4:0,11)
      if(sym){c.font='bold 16px Arial';c.fillText(sym,-10,0)}
      c.restore()
    }
  }
}
keySelect(0)
setPlaying(playing)
document.fonts.load('600 34px Fredoka').then(paint)
