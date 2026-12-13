'use strict';
// Project the same height field used by the map. Coordinates are map cells (100 m).
const smooth=x=>{const t=sat(x);return t*t*(3-2*t)};
const blend=(a,b,t)=>a+(b-a)*t;
const landRGB=[[142,162,79],[62,102,62],[103,112,84],[57,147,176],[133,143,74],
  [221,171,99],[199,218,225],[70,135,112],[178,190,84],[34,121,158]];
function mixLand(a,b,t){
  return 'rgb('+a.map((v,i)=>round(blend(v,b[i],t))).join(' ')+')'
}
function along(l,d){
  const i=sceneIndex(l,d),a=l.points[i],b=l.points[i+1]||a;
  const f=sat((d-a.len)/max(.000001,b.len-a.len));
  return {x:blend(a.x,b.x,f),y:blend(a.y,b.y,f),h:blend(a.h,b.h,f)}
}
function direction(l,d){
  const a=along(l,d-.42),b=along(l,d+.42);
  return Math.atan2(b.y-a.y,b.x-a.x)
}
function fieldAt(x,y){
  const u=clamp(x+PX,0,MW-1.01),v=clamp(y+PY,0,MH-1.01);
  const i=(u|0)+(v|0)*MW,f=u%1,g=v%1;
  const sample=arr=>blend(blend(arr[i],arr[i+1],f),blend(arr[i+MW],arr[i+MW+1],f),g);
  return {z:sample(elevation),water:sample(water),t:land[round(u)+round(v)*MW]}
}
// Cache ground colours and the lateral banks. Sample both sides independently.
function surroundings(l){
  return l.points.map(p=>{
    const heading=direction(l,p.len),dx=-Math.sin(heading),dy=Math.cos(heading);
    const side=sign=>{
      const bands=[];
      for(let k of [.65,1.8,4,8,14]){
        const a=fieldAt(p.x+sign*k*dx,p.y+sign*k*dy);
        bands.push(a)
      }
      return bands
    };
    const color=[0,0,0];
    for(let i=-4;i<=4;i++){
      const type=atRoute(l,p.len+i*.04).t;
      const rgb=landRGB[[2,3,9].includes(type)?p.t:type];
      for(let c=0;c<3;c++)color[c]+=rgb[c]*(5-abs(i))/25
    }
    return {left:side(-1),right:side(1),color}
  })
}
function gradeProfile(l){
  // Smooth the surveyed terrain over a vertical curve. A tunnel cuts through a
  // summit and a bridge spans a depression instead of following the bed.
  const n=Math.ceil(l.len*40),step=l.len/n,values=new Float64Array(n+1);
  for(let i=0;i<=n;i++)values[i]=along(l,i*step).h;
  for(let i=1;i<n;i++){
    if(![2,3,9].includes(atRoute(l,i*step).t))continue;
    const start=i-1;
    while(i<n&&[2,3,9].includes(atRoute(l,i*step).t))i++;
    for(let j=start+1;j<i;j++)values[j]=blend(values[start],values[i],(j-start)/(i-start))
  }
  const smoothed=values.map((_,i)=>{
    let v=0;
    for(let j=-28;j<=28;j++)v+=values[clamp(i+j,0,n)]*(29-abs(j));
    return v/(29*29)
  });
  const grades=smoothed.map((_,i)=>{
    const slope=(smoothed[min(n,i+6)]-smoothed[max(0,i-6)])/(12*step);
    return 24*Math.tanh(slope/165)*smooth((min(i,n-i)*step-.12)/.36)
  });
  return d=>{
    const x=clamp(d/step,0,n),i=Math.floor(x);
    return blend(grades[i],grades[min(n,i+1)],x-i)
  }
}
const relief=surface(780,370),reliefCtx=relief.getContext('2d');
const pixels=reliefCtx.createImageData(relief.width,relief.height);
function skyline(w,h,F,horizon,theta){
  const {l,d}=trip,origin=along(l,d),cs=Math.cos(theta),sn=Math.sin(theta);
  const width=relief.width,height=relief.height,buf=pixels.data;
  buf.fill(0);
  const base=(along(l,d-.55).h+origin.h*2+along(l,d+.55).h)*.25;
  const groundY=horizon+6;
  // Near-to-far columns keep ridges behind intervening terrain occluded.
  for(let i=0;i<width;i++){
    const offset=(i/width-.5)*w/F,dx=cs-sn*offset,dy=sn+cs*offset;
    let bottom=height;
    for(let r=3;r<216&&bottom>0;r+=.58+r*.025){
      const x=origin.x+r*dx+PX,y=origin.y+r*dy+PY;
      if(x<1||y<1||x>=MW-2||y>=MH-2)break;
      const idx=(x|0)+(y|0)*MW,u=x%1,v=y%1;
      const z=blend(blend(elevation[idx],elevation[idx+1],u),blend(elevation[idx+MW],elevation[idx+MW+1],u),v);
      const falloff=smooth((r-3)/23)*smooth((216-r)/60);
      const rise=max(0,z-base*.82)*falloff;
      const heightRatio=.89*rise/(r*100+rise)+min(z,170)*.00011*falloff;
      const coarse=height*(1-heightRatio);
      if(coarse>=bottom+5)continue;
      // Fine relief and vegetation are anchored in world space, even when the viewpoint changes.
      const grain=noise(x,y,1.6)*.54+noise(x,y,.39)*.29+noise(x,y,.095)*.17;
      const top=clamp(round(coarse-(grain-.5)*9*falloff),0,height);
      if(top>=bottom)continue;
      const rock=sat((z-520)/660),snow=sat((z-1490)/510+(grain-.5)*.67);
      const light=clamp(.85+(elevation[idx+1]-elevation[idx-1]+elevation[idx+MW]-elevation[idx-MW])*.0015+(grain-.5)*.64,.44,1.28);
      const fog=.18+.76*sat(r/172);
      const rgb=(c,stone,ice,sky)=>{
        const v1=blend(landRGB[land[idx]][c],landRGB[land[idx+1]][c],u);
        const v2=blend(landRGB[land[idx+MW]][c],landRGB[land[idx+MW+1]][c],u);
        const field=blend(v1,v2,v)*.69;
        return blend(blend(blend(field,stone,rock),ice,snow)*light,sky,fog)
      };
      const red=rgb(0,104,225,175),green=rgb(1,114,237,201),blue=rgb(2,120,246,223);
      for(let row=top;row<bottom;row++){
        const k=(row*width+i)*4;
        const tint=(noise(x+.023*(row-top),y+.025*(row-top),.13)-.5)*31*(1-fog);
        buf[k]=red+tint;buf[k+1]=green+tint;buf[k+2]=blue+tint;buf[k+3]=255
      }
      bottom=top
    }
  }
  reliefCtx.putImageData(pixels,0,0);
  const skyWidth=max(w*1.36,h*.9);
  ctx.drawImage(scenery.sky,(w-skyWidth)*.5+Math.sin(theta)*w*.15,0,skyWidth,groundY);
  ctx.drawImage(relief,0,groundY-h*.68,w,h*.68);
  distantDistricts(w,F,groundY-6,origin,cs,sn);
  box(0,groundY-19,w,19,gradient(groundY-19,groundY,['#a6c3c700','#95b9bc55']))
}
// Perpendicular samples are compressed laterally to keep rivers in the cab's field of view.
function banks(p,q,side,bands,next,f,g,m){
  const waterAt=(k,t)=>blend(bands[k].water,next[k].water,t);
  // Interpolate the zero crossing of the shoreline between map samples.
  const edges=[5.6,11,18,31,53,91,146];
  const shore=(k,t)=>{
    const a=waterAt(k,t);
    const b=k===0?1:waterAt(k-1,t),c=k===4?-1:waterAt(k+1,t);
    const center=edges[k+1],near=b>=0?blend(edges[k],center,sat(b/max(.0001,b-a))):edges[k];
    const far=c>=0?blend(center,edges[k+2],sat(-a/max(.0001,c-a))):edges[k+2];
    const delta=noise(m,k,7)*.83;
    return a<0?[near+delta,far+delta]:[center+delta,center+delta]
  };
  for(let k=0;k<bands.length;k++){
    if(waterAt(k,f)>=0&&waterAt(k,g)>=0)continue;
    const [a,end]=shore(k,f),[b,far]=shore(k,g);
    function strip(left,right,farLeft,farRight,col){
      shape([p.x+side*left*p.s,p.y,p.x+side*right*p.s,p.y,
        q.x+side*farRight*q.s,q.y-.6,q.x+side*farLeft*q.s,q.y-.6],col)
    }
    const wave=noise(m,k,3.7);
    strip(a,end,b,far,bands[k].t===9?'#287d9c':'#4086a2');
    strip(a,end,b,far,'rgba(199,238,236,'+wave*.18+')');
    if(!k||waterAt(k-1,f)>=0)strip(a,a+.36,b,b+.36,'#c1c99b');
    if(wave>.46){
      const pos=a+(end-a)*noise(m,k,1);
      const v=blend(p.y,q.y,.14);
      shape([p.x+side*pos*p.s,v,p.x+side*(pos+1.4)*p.s,v],'#c0e9e966',true,min(1.6,p.s*.075))
    }
  }
}
