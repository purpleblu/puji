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
const clamp = n=>Math.min(1,Math.max(0,n))
function smooth(n){n=clamp(n);return n*n*(3-2*n)}

// Screen each ink separately. A fixed seed keeps the fine grain still when resizing.
function printSection(canvas,cover){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const mobile=w<=760
  const dpr=Math.min(2,devicePixelRatio,3600/w)
  canvas.width=w*dpr
  canvas.height=h*dpr
  const c=canvas.getContext('2d')
  c.scale(dpr,dpr)
  let seed=75291
  function random(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  function tint(ink){c.fillStyle=ink;c.fillRect(0,0,w,h)}
  function plate(cx,cy,bounds,pitch,ink,coverage){
    const x0=Math.floor(Math.max(0,cx-bounds)/pitch)
    const x1=Math.ceil(Math.min(w,cx+bounds)/pitch)
    const y0=Math.floor(Math.max(0,cy-bounds)/pitch)
    const y1=Math.ceil(Math.min(h,cy+bounds)/pitch)
    c.fillStyle=ink
    for(let j=y0;j<=y1;j++){
      const y=j*pitch
      c.beginPath()
      for(let i=x0;i<=x1;i++){
        const x=(i+.5*(j%2))*pitch
        const amount=coverage(x-cx,y-cy)
        if(amount<=0)continue
        const r=pitch*amount*(1+(random()-.5)*.19)
        if(r<.085)continue
        const a=x+pitch*(random()-.5)*.085,b=y+pitch*(random()-.5)*.085
        c.moveTo(a+r,b)
        c.arc(a,b,r,0,2*Math.PI)
      }
      c.fill()
    }
  }
  function sphere(cx,cy,r,reverse=false){
    const p=mobile?2.65:Math.min(6.3,Math.max(4.2,w/270))
    // A diffuse white plate, then an offset darker ink with a grazing reflection.
    plate(cx,cy,r*1.1,p*.57,'white',(x,y)=>{
      const u=x/r,v=y/r,d=u*u+v*v
      if(d>1.08)return 0
      const l=Math.sqrt(Math.max(0,1-d))*.61-(reverse?-1:1)*u*.5-v*.61
      return smooth((1.08-d)*6.8)*(.105+.55*smooth((l+.11)*1.04))
    })
    plate(cx,cy,r*1.08,p,reverse?'#ff56a5':'#171616',(x,y)=>{
      const u=x/r,v=y/r,d=u*u+v*v
      if(d>1.085)return 0
      const z=Math.sqrt(Math.max(0,1-d))
      const l=z*.61-(reverse?-1:1)*u*.5-v*.61
      const shade=1-smooth((l+.46)/1.45)
      return smooth((1.085-d)*5.8)*(.067+.55*shade)*(1-.27*(1-z)**5)
    })
  }
  if(cover){
    tint('#ff63ad')
    const grid=mobile?2.15:3
    plate(0,0,Math.max(w,h),grid,'white',(x,y)=>{
      const v=y/h,u=x/w
      const wave=.12*Math.sin(u*5+.4+v*2.3)+.045*Math.cos(v*9-u*3.5)
      const t=smooth((v+wave-.005)*1.19)
      return .715*t+(.23*random()-.11)*Math.sin(t*Math.PI)
    })
    const rect=canvas.getBoundingClientRect()
    const top=document.querySelector('.no7ely').getBoundingClientRect()
    const row=document.querySelector('.score').getBoundingClientRect()
    if(mobile){
      const r=Math.min(w*.109,row.height*.46)
      sphere(w*.792,row.top-rect.top+row.height*.49,r)
    }else{
      const size=Math.min(w*.157,(row.bottom-top.top)*.483)
      sphere(w*.766,(row.bottom+top.top)*.5-rect.top,size)
    }
  }else{
    tint('#ff63ad')
    sphere(w*.06,h*.75,mobile?w*.69:w*.32,true)
    sphere(w*.96,h*.21,mobile?w*.52:w*.28,true)
  }
}
const printObserver=new ResizeObserver(entries=>{
  for(const {target} of entries) printSection(target,target.id==='dots')
})
printObserver.observe($('dots'))
printObserver.observe($('screen'))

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

const traces=document.querySelector(".traces")
const panels=all('.desk .window')
let topLayer=3
for(const panel of panels){
  const title=panel.querySelector('.bar')
  const close=title.querySelector('button')
  close.setAttribute('aria-label','Close '+title.textContent)
  close.onclick=()=>panel.hidden=true
  panel.onpointerdown=e=>{
    if(!e.target.closest("button")) panel.style.zIndex=++topLayer
  }
  title.onpointerdown=e=>{
    if(e.target===close||innerWidth<=760||e.button!==0)return
    const area=panel.parentElement.getBoundingClientRect()
    const x=e.clientX-panel.offsetLeft,y=e.clientY-panel.offsetTop
    title.setPointerCapture(e.pointerId)
    title.onpointermove=p=>{
      panel.style.left=Math.max(0,Math.min(p.clientX-x,area.width-panel.offsetWidth))/area.width*100+'%'
      panel.style.top=Math.max(0,Math.min(p.clientY-y,area.height-panel.offsetHeight))/area.height*100+'%'
      panel.style.right=panel.style.bottom='auto'
      if(panel.classList.contains('flow')){
        traces.style.left=Math.max(0,panel.offsetLeft-area.width*.07)+'px'
        traces.style.top=Math.max(0,panel.offsetTop-72)+'px'
      }
    }
    title.onlostpointercapture=()=>title.onpointermove=null
  }
}
$('restore').onclick=()=>{
  traces.removeAttribute("style")
  panels.forEach(p=>{p.hidden=false;p.removeAttribute('style')})
  keySelect(0)
  setBadges(true)
  setPlaying(!reduced.matches)
}
matchMedia('(max-width:760px)').onchange=()=>{
  traces.removeAttribute('style')
  panels.forEach(p=>p.removeAttribute('style'))
  paint()
}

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
  const small=innerWidth<=760
  for(const rh of [1,0]){
    const mid=rh?112:263, dir=rh?-1:1
    c.fillStyle='#161616'
    for(let j=-2;j<=2;j++)c.fillRect(0,mid+12*j,750,.85)
    for(let i=0;i<12;i++){
      const x=(i*76+tick*15+(rh?41:8))%912-76
      const pos=(i*5+Math.floor(i/2)*3+tone+rh*3)%9-4
      const y=mid+pos*6
      const digit=((rh?6:1)+7-pos+14)%7+1
      const fifths=sharpCount[tone]
      const sym=(fifths<0?'7362514':'4152637').slice(0,Math.abs(fifths)).includes(String(digit))?(fifths<0?'♭':'#'):''
      c.save()
      c.translate(x,y)
      c.fillStyle='#161616'
      c.beginPath()
      c.ellipse(0,0,8.25,5.6,-.38,0,2*Math.PI)
      c.fill()
      const stem=pos===0?rh===1:pos>0
      if(!stem)c.scale(-1,-1)
      c.fillRect(6.3,-36,1.6,35)
      if(i%3===1){
        c.beginPath()
        c.moveTo(7,-36)
        c.bezierCurveTo(13,-27,27,-25,17,-11)
        c.bezierCurveTo(21,-23,11,-23,7,-26)
        c.fill()
      }
      c.restore()
      if(!badges)continue
      const phase=2*Math.PI*(tick/5.8-i/6+rh*.12)
      const brightness=(.5+.5*Math.cos(phase))**1.5
      c.save()
      c.translate(x,mid+dir*71)
      c.globalAlpha=.45+.55*brightness
      c.fillStyle=colors[rh]
      c.beginPath()
      c.arc(0,0,small?18:15,0,Math.PI*2)
      c.fill()
      c.globalAlpha=1
      c.fillStyle='white'
      const size=small?25:21
      c.font='600 '+size+'px Fredoka, sans-serif'
      c.textAlign='center'
      c.fillText(digit,sym?3:0,size*.34)
      if(sym){c.font='bold 11px Arial';c.fillText(sym,-7,0)}
      c.restore()
    }
  }
}
keySelect(0)
setPlaying(playing)
document.fonts.load('600 21px Fredoka').then(paint)

