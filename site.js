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
// The same two inks are screened on paper and on the interactive plate.
const clamp = n=>Math.min(1,Math.max(0,n))
function smooth(n){n=clamp(n);return n*n*(3-2*n)}
function sampler(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
function surface(canvas,limit=2){
  const w=canvas.clientWidth,h=canvas.clientHeight
  const scale=Math.min(limit,devicePixelRatio,3200/w)
  canvas.width=Math.round(w*scale)
  canvas.height=Math.round(h*scale)
  const c=canvas.getContext('2d')
  c.scale(scale,scale)
  return {w,h,c}
}

// Error diffusion produces clusters of ink and small voids, including at the edge.
function separate(radius,step,seed,hero,put){
  const random=sampler(seed), side=Math.ceil(radius*1.44/step)
  const error=new Float32Array(side*2+4)
  for(let j=-side;j<=side;j++){
    let carry=0, diagonal=0
    for(let i=-side;i<=side;i++){
      const u=i*step/radius,v=j*step/radius, k=i+side+1
      const d=Math.sqrt(u*u+v*v), z=Math.sqrt(Math.max(0,1-d*d))
      const ripple=.028*Math.sin(18*u+v*6)+.017*Math.cos(22*v-u*9)
      const rim=smooth((1.09-d+ripple)/.26)
      const light=clamp(.52*z-.46*u-.59*v)
      const density=hero ? .89-.78*light : .43+.3*z-.2*(u-v)
      const fuzz=(random()-.5)*.12
      const spill=.029*smooth((1.43-d)/.41)
      const value=clamp(rim*(density+fuzz)+spill)+error[k]+carry
      const black=value>.5
      const delta=value-Number(black)
      carry=delta*7/16
      error[k-1]+=delta*3/16
      error[k]=diagonal+delta*5/16
      diagonal=delta/16
      const white=hero&&!black&&random()<rim*(.36+.59*light)
      if(!black&&!white)continue
      const spread=(1-rim)**2*radius*.20+step*.17
      const x=i*step+(random()-.5)*spread
      const y=j*step+(random()-.5)*spread
      put(x,y,step*(.78+random()*.34),white,random())
    }
  }
}

function printPaper(canvas){
  const {w,h,c}=surface(canvas,1.5)
  const cover=canvas.id==='dots',random=sampler(7823)
  const ink=c.createImageData(canvas.width,canvas.height),pixels=ink.data
  const pitch=w>760?3.5:2.6
  const colors=[255,121,160]
  for(let y=0,k=0;y<canvas.height;y++){
    const v=y/canvas.height
    for(let x=0;x<canvas.width;x++,k+=4){
      const u=x/canvas.width
      const grain=(random()+random()-1)
      const wash=cover?smooth((v-.02+.12*(1-u)+grain*.24)*1.15):0
      const strength=cover?1-wash:1
      const stain=grain*(cover?32:18)*strength
      pixels[k]=255+stain
      pixels[k+1]=255-(255-colors[1])*strength+stain
      pixels[k+2]=255-(255-colors[2])*strength+stain
      pixels[k+3]=255
    }
  }
  c.putImageData(ink,0,0)
  for(let y=0;y<h;y+=pitch){
    const v=y/h
    for(let x=0;x<w;x+=pitch){
      const u=x/w
      if(cover){
        const amplitude=Math.sin(Math.PI*clamp(v*1.2))
        const size=pitch*amplitude*(.23+.55*random()+.16*Math.sin(7*u+v*6))
        if(size<.2)continue
        c.fillStyle=random()<.035?'#17161770':'#fff9'
        c.fillRect(x+random()*.8,y+random()*.8,size,size)
      }else{
        const size=.65+random()*.55
        c.fillStyle='#18161788'
        c.fillRect(x,y,size,size)
      }
    }
  }
  if(cover)return
  const pitch2=Math.max(2,Math.min(3.4,w/480))
  c.fillStyle='#191718'
  for(const [x,y,r] of [[.025,.65,.225],[.98,.39,.205],[.55,1.15,.22]]){
    const radius=w*(w<=760?r*1.8:r)
    separate(radius,pitch2,Math.round(723*x),false,(a,b,s)=>c.fillRect(w*x+a,h*y+b,s,s))
  }
}

const globe=$('globe')
let field, active=false, animation=0, time=0
const cursor={x:0,y:0,inside:false}
function makeGlobe(){
  const {w,h,c}=surface(globe)
  const r=w*.355
  const points=[[],[]]
  separate(r,Math.max(1.55,r/79),1352,true,(x,y,s,white,n)=>{
    const dist=Math.sqrt(x*x+y*y)/r
    points[Number(white)].push({x,y,s,dx:0,dy:0,drift:smooth((dist-.69)/.53),phase:n*6.283})
  })
  field={c,w,h,r,points}
  c.translate(w/2,h/2)
  renderGlobe(0)
}
function renderGlobe(now){
  if(!field)return
  const {c,w,h,r,points}=field
  c.clearRect(-w/2,-h/2,w,h)
  const t=now*.00043
  const reach=r*.53
  // A small tangential push keeps the displaced marks circulating around the pointer.
  for(let group=1;group>=0;group--){
    c.fillStyle=group?'#fff':'#191719'
    for(const p of points[group]){
      let ax=0,ay=0
      if(cursor.inside){
        const dx=p.x-cursor.x,dy=p.y-cursor.y
        const distance=Math.max(1,Math.sqrt(dx*dx+dy*dy))
        if(distance<reach){
          const grain=.08+.92*(.5+.5*Math.sin(p.phase))**.65
          const force=(1-distance/reach)**2*reach*.94*grain/distance
          ax=(dx-dy*.45)*force
          ay=(dy+dx*.66)*force
        }
      }
      const ease=cursor.inside ? .19 : .085
      p.dx+=(ax-p.dx)*ease
      p.dy+=(ay-p.dy)*ease
      const x=p.x+p.dx+r*(.023*Math.sin(t+p.y/r*5)+p.drift*.081*Math.sin(t*1.7+p.phase))
      const y=p.y+p.dy+r*(.016*Math.cos(t+p.x/r*4)+p.drift*.074*Math.cos(t*1.3+p.phase))
      c.fillRect(x,y,p.s,p.s)
    }
  }
}
function runGlobe(now){
  if(!active||reduced.matches)return
  if(now-time>32){time=now;renderGlobe(now)}
  animation=requestAnimationFrame(runGlobe)
}
function scheduleGlobe(){
  cancelAnimationFrame(animation)
  if(reduced.matches)makeGlobe()
  else if(active)animation=requestAnimationFrame(runGlobe)
}
new IntersectionObserver(([entry])=>{active=entry.isIntersecting;scheduleGlobe()}).observe(globe)
reduced.addEventListener('change',scheduleGlobe)
$('hero').addEventListener('pointermove',e=>{
  if(reduced.matches)return
  const box=globe.getBoundingClientRect()
  cursor.x=e.clientX-box.left-box.width/2
  cursor.y=e.clientY-box.top-box.height/2
  cursor.inside=cursor.x**2+cursor.y**2<(box.width*.64)**2
},{passive:true})
for(const name of ['pointerleave','pointercancel','pointerup']){
  $('hero').addEventListener(name,e=>{if(name!=='pointerup'||e.pointerType!=='mouse')cursor.inside=false})
}
const printObserver=new ResizeObserver(entries=>{
  for(const {target} of entries)target===globe?makeGlobe():printPaper(target)
})
for(const el of [$('dots'),$('screen'),globe])printObserver.observe(el)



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
let topLayer=5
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

    }
    title.onlostpointercapture=()=>title.onpointermove=null
  }
}
$('restore').onclick=()=>{
  panels.forEach(p=>{p.hidden=false;p.removeAttribute('style')})
  setSpeed(5)
  keySelect(0)
  setBadges(true)
  setPlaying(!reduced.matches)
}
matchMedia('(max-width:760px)').onchange=()=>{
  panels.forEach(p=>p.removeAttribute('style'))
  paint()
}

const pointers=all('.meter i'), scaleLabels=all('.scaleRow span')
const speeds=[.02,.1,.25,.5,1,1.5,2,4,8,16,32,64,128,256]
let speed=1.5, distanceTravelled=0
function setSpeed(index){
  index=Math.max(0,Math.min(speeds.length-1,Number(index)))
  speed=speeds[index]
  $('speed').value=index
  $('rate').value=speed+'×'
  $('slower').disabled=index===0
  $('faster').disabled=index===speeds.length-1
}
$('speed').oninput=e=>setSpeed(e.target.value)
$('slower').onclick=()=>setSpeed(+$('speed').value-1)
$('faster').onclick=()=>setSpeed(+$('speed').value+1)
setSpeed(5)
const parade=$('parade'), pen=parade.getContext('2d')
const colors=['#064fdf','#db0064']
const keyNames=['C','D','E','F','G','A','B']
const sharpCount=[0,2,4,-1,1,3,5]
let tone=0, badges=true, playing=!reduced.matches, visible=false, tick=0, frame=0, last=0
function keySelect(index){
  tone=(index+7)%7
  scaleLabels.forEach((label,i)=>label.classList.toggle('hot',i===tone))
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
    const elapsed=Math.min(50,now-last)/1000
    tick+=elapsed
    distanceTravelled=(distanceTravelled+elapsed*speed*9)%912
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
  c.fillRect(0,0,750,268)
  const small=innerWidth<=760
  for(const rh of [1,0]){
    const progress=.5+.5*Math.sin(tick*(rh ? .97 : 1.31)+(rh?1.7:-.85))
    pointers[1-rh].style.left='calc('+progress*100+'% - '+progress*.78+'em)' 
    const mid=rh?79:189, dir=rh?-1:1
    c.fillStyle='#161616'
    for(let j=-2;j<=2;j++)c.fillRect(0,mid+10*j,750,.85)
    for(let i=0;i<24;i++){
      const x=(i*38+distanceTravelled+(rh?41:8))%912-38
      const pos=(i*5+Math.floor(i/2)*3+tone+rh*3)%9-4
      const y=mid+pos*5
      const digit=((rh?6:1)+7-pos+14)%7+1
      const fifths=sharpCount[tone]
      const sym=(fifths<0?'7362514':'4152637').slice(0,Math.abs(fifths)).includes(String(digit))?(fifths<0?'♭':'#'):''
      c.save()
      c.translate(x,y)
      c.fillStyle='#161616'
      c.beginPath()
      c.ellipse(0,0,7.65,5.3,-.38,0,2*Math.PI)
      c.fill()
      const stem=pos===0?rh===1:pos>0
      if(!stem)c.scale(-1,-1)
      c.fillRect(5.75,-31,1.55,30)
      if(i%3===1){
        c.beginPath()
        c.moveTo(7,-31)
        c.bezierCurveTo(13,-27,27,-25,17,-11)
        c.bezierCurveTo(21,-23,11,-23,7,-26)
        c.fill()
      }
      c.restore()
      if(!badges)continue
      const phase=2*Math.PI*(tick/8.4-i/12+rh*.12)
      const brightness=(.5+.5*Math.cos(phase))**1.5
      c.save()
      const depth=.5+.5*Math.sin(i*2.618+rh*2+tick*.49)
      const radius=(small?13:10.8)+depth*(small?5.7:7.5)
      c.translate(x,mid+dir*(49+depth*7))
      c.globalAlpha=.62+.38*brightness
      c.fillStyle=colors[rh]
      c.beginPath()
      c.arc(0,0,radius,0,Math.PI*2)
      c.fill()
      c.globalAlpha=1
      c.fillStyle='white'
      const size=radius*1.42
      c.font='600 '+size+'px Fredoka, sans-serif'
      c.textAlign='center'
      c.fillText(digit,sym?radius*.19:0,size*.34)
      if(sym){c.font='bold '+radius*.72+'px Arial';c.fillText(sym,-radius*.51,0)}
      c.restore()
    }
  }
}
keySelect(0)
setPlaying(playing)
document.fonts.load('600 21px Fredoka').then(paint)

