'use strict';
// The map uses 100 m cells. Read the signed shoreline field in map coordinates,
// including narrow inlets, islands and every separate arm of a river.
const cellMetres=100;
function shoreValue(x,y){
  const a=clamp(x+PX,0,MW-1.001),b=clamp(y+PY,0,MH-1.001);
  const i=(a|0)+(b|0)*MW,f=a%1;
  return blend(blend(water[i],water[i+1],f),blend(water[i+MW],water[i+MW+1],f),b%1)
}
function shoreFrame(l,m){
  const d=clamp(m/OPTICAL,0,l.len),p=along(l,d),a=direction(l,d);
  return {x:p.x,y:p.y,dx:-Math.sin(a),dy:Math.cos(a)}
}
function wetAt(f,x){
  return shoreValue(f.x+f.dx*x/cellMetres,f.y+f.dy*x/cellMetres)
}
function waterCuts(f,left,right){
  const cuts=[];
  let x=left,v=wetAt(f,x),a=v<0?x:null;
  // Bracket every zero. Coarser steps are safe far from the shoreline.
  while(x<right){
    const b=min(right,x+(abs(v)>3?48:abs(v)>.7?19:6));
    const w=wetAt(f,b);
    if((v<0)!==(w<0)){
      const root=blend(x,b,v/(v-w));
      if(a===null)a=root;
      else{cuts.push([a,root]);a=null}
    }
    x=b;v=w
  }
  if(a!==null)cuts.push([a,right]);
  return cuts
}
function shoreRenderer(l,position,w,horizon,focus){
  const center=shoreFrame(l,position),dist=wetAt(center,0);
  const cache=new Map();
  function sample(z){
    const key=round(z*2);
    if(!cache.has(key))cache.set(key,shoreFrame(l,position+key*.5));
    return cache.get(key)
  }
  return (p,y,m,screen,gravel,farY)=>{
    let z=p.z;
    if(y<farY)z*=clamp((farY-horizon)/max(.2,y-horizon),1,16);
    const s=focus/z,x=p.x-spacing*s/2;
    const left=-x/s-2,right=(w-x)/s+2;
    const far=max(abs(left),abs(right));
    if(dist>far/cellMetres+z/cellMetres+3)return;
    // Resolve the foreground on the surveyed line. Project the banks farther
    // down the sightline at natural scale as they approach the horizon.
    const aim=z/cellMetres;
    const extra=(aim-p.z/OPTICAL)*smooth(z/240);
    const a0=sample(Math.floor(p.z*2)*.5),a1=sample(Math.ceil(p.z*2)*.5);
    const frac=(p.z*2)%1,dx=blend(a0.dx,a1.dx,frac),dy=blend(a0.dy,a1.dy,frac);
    const f={x:blend(a0.x,a1.x,frac)+extra*dy,y:blend(a0.y,a1.y,frac)-extra*dx,dx,dy};
    for(const [a,b] of waterCuts(f,left,right)){
      const mid=(a+b)/2/cellMetres;
      const sea=terrain(f.x+mid*f.dx,f.y+mid*f.dy)===9;
      const u=x+a*s,v=x+b*s,span=v-u;
      const ice=!sea&&isIce(f.x+mid*f.dx,f.y+mid*f.dy);
      const wave=noise(m,13,1.8),shine=noise(m,31,3.6);
      box(u,y,span+1,1,ice?'#9bcbdc':sea?'#237b9b':'#3889a1');
      ctx.globalAlpha=.065+wave*.105;
      ctx.drawImage(gravel,0,screen,640,1,u,y,span+1,1);ctx.globalAlpha=1;
      if(ice){
        // Wind-swept snow streaks and thin fractures fixed to the surface.
        const grain=noise(m,24,3.2),dir=grain>.54?1:-1;
        const x0=u+span*noise(m,33,13);
        box(u,y,span,1,'rgba(222,244,253,'+(.08+.41*grain)+')');
        if(grain>.5)box(x0,y,min(v-x0,(grain-.5)*s*18),1,'#e6faffaa');
        for(let k=0;k<3;k++){
          const xx=x+s*(13*Math.sin(m*.027+k*13)+2*noise(m,k,2)+k*41-38);
          if(xx<u+2||xx>v-3)continue;
          box(xx,y,max(1,s*.04),1,'#588ca574');box(xx+dir,y,1,1,'#ffffff98')
        }
      }
      if(y<horizon+48)box(u,y,span+1,1,'rgba(184,220,223,'+(.45*sat(1-(y-horizon)/48))+')');
      for(const [edge,dir] of [[u,1],[v,-1]]){
        if(edge<-1||edge>w+1)continue;
        const foam=min(span*.46,.74+s*.2);
        const sand=foam*(2.1+noise(m,dir*11,6));
        if(ice){
          box(edge-dir*sand,y,dir*sand*1.5,1,'#e5f5fa');
          box(edge+dir*foam*.5,y,dir*foam*.66,1,'#77a9c2');continue
        }
        box(edge-dir*sand,y,dir*sand,1,'#a19669');
        box(edge-dir*sand*1.66,y,dir*sand*.62,1,'#5e7745');
        box(edge,y,dir*foam,1,'#c3dacf');
        box(edge-dir*foam,y,dir*foam,1,'#b5aa78');
        box(edge+dir*foam,y,dir*foam*2,1,'#65aaa86b')
      }
      if(!ice&&shine>.58&&span>12){
        const len=min(span*.2,1.7*s+1);
        box(u+noise(m,5,1)*(span-len),y,len,1,'#c9f3f492')
      }
      const shadow=min(v,x+4*s)-max(u,x-9*s);
      if(shadow>0)box(max(u,x-9*s),y,shadow,1,'#173a4754')
    }
  }
}
function alignBoats(l,boats){
  return boats.filter(b=>{
    const f=shoreFrame(l,b.m);
    for(const side of [b.side,-b.side]){
      const reach=b.kind?160:245,margin=b.kind?27:12;
      for(const [a,c] of waterCuts(f,side>0?20:-reach,side>0?reach:-20)){
        if(c-a<margin*2)continue;
        const offset=clamp(b.off*side,a+margin,c-margin);
        if([-margin,0,margin].some(dx=>isIce(f.x+f.dx*(offset+dx)/cellMetres,f.y+f.dy*(offset+dx)/cellMetres)))continue;
        b.side=side;b.off=abs(offset)-spacing/2;return true
      }
    }
    return false
  })
}
