let labels=[]
function inkMap(width,height){
  const pixels=ctx.getImageData(0,0,width,height).data
  const stride=width+1
  const sum=new Uint32Array(stride*(height+1))
  for(let y=0;y<height;y++){
    let row=0
    for(let x=0;x<width;x++){
      row+=pixels[4*(y*width+x)]<170
      sum[(y+1)*stride+x+1]=sum[y*stride+x+1]+row
    }
  }
  return (x,y,w,h)=>{
    const a=Math.floor(x),b=Math.floor(y),c=Math.ceil(x+w),d=Math.ceil(y+h)
    if(a<0||b<0||c>width||d>height)return true
    return sum[d*stride+c]-sum[b*stride+c]-sum[d*stride+a]+sum[b*stride+a]>0
  }
}
function arrange(notes,blocked){
  const groups=[]
  const boxes=[]
  labels=[]
  for(const note of notes){
    const prev=groups.at(-1)
    if(prev && prev[0].staff===note.staff && Math.abs(prev[0].x-note.x)<note.gap*.66)prev.push(note)
    else groups.push([note])
  }
  for(const group of groups){
    group.sort((a,b)=>a.y-b.y)
    const n=group[0],g=n.gap
    let chosen
    for(const [up,factor] of [[n.up,1.56],[n.up,1.34],[n.up,1.12],[!n.up,1.35],[!n.up,1.08]]){
      const dir=up?-1:1
      const size=g*factor,w=size*1.01,h=size*group.length
      const edge=up?Math.min(n.mid-2*g,n.y):Math.max(n.mid+2*g,group.at(-1).y)
      const baseline=n.mid+dir*4.9*g
      for(let k=0;k<12&&!chosen;k++){
        const distance=Math.max(Math.abs(edge-n.mid)+1.55*g,Math.abs(baseline-n.mid))+k*.32*g
        const y=n.mid+dir*distance-(up?h-size/2:size/2)
        for(const dx of [0,-.24,.24,-.5,.5]){
          const x=n.x+dx*g-w/2
          if(blocked(x,y,w,h)||boxes.some(b=>x<b.x+b.w&&x+w>b.x&&y<b.y+b.h&&y+h>b.y))continue
          chosen={x,y,w,h,size}
          break
        }
      }
      if(chosen)break
    }
    // In tight spacing, put a chord beside the ledger lines.
    if(!chosen && group.length>1){
      for(const factor of [1.45,1.23,1.05,.98]){
        const size=g*factor,w=size*1.01,h=size*group.length
        for(let j=0;j<12&&!chosen;j++){
          const y=n.up?n.mid-2.6*g-h-j*.4*g:n.mid+2.6*g+j*.4*g
          for(const dx of [1.9,-1.9,2.4,-2.4,3,-3,3.5,-3.5,4,-4,4.5,-4.5,5,-5]){
            const x=n.x+dx*g-w/2
            if(blocked(x,y,w,h)||boxes.some(b=>x<b.x+b.w&&x+w>b.x&&y<b.y+b.h&&y+h>b.y))continue
            chosen={x,y,w,h,size}
            break
          }
        }
        if(chosen)break
      }
    }
    if(!chosen)continue
    boxes.push(chosen)
    const {x,y,w,size}=chosen
    group.forEach((note,i)=>labels.push({note,x:x+w/2,y:y+size*(i+.5),size}))
  }
}
