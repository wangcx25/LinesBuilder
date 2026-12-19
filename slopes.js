'use strict';
// Surface cover and relief are independent. Sample each side in map space,
// including across the edges of a settlement and the mouths of tunnels.
const regionTypes=['plain','fir','hill','river','hill','sand','frost','river','steppe','sea'];
function hillside(l,p,side,hood){
  const theta=direction(l,p.len),dx=-Math.sin(theta)*side,dy=Math.cos(theta)*side;
  let snow=0,sand=0,forest=0,weight=0,height=0,rough=0,landWeight=0;
  const scores={};
  for(const k of [0,.85,1.9,3.5,5.5,8,12]){
    const x=p.x+k*dx,y=p.y+k*dy,i=cell(x,y),b=habitat[i],t=land[i];
    const w=1/(1+.26*k),h=elevation[i]||0;
    const type=t===9||t===3?t:b===5||b===6?b:h>420?4:b;
    const style=regionTypes[type]||'plain';
    scores[style]=(scores[style]||0)+w;
    weight+=w;
    snow+=w*(coldField[i]||0);sand+=w*(b===5);forest+=w*(b===1);
    height+=w*h;rough+=w*max(0,h-p.h);
    if(t!==3&&t!==9)landWeight+=w
  }
  const hill=smooth((height/weight-172)/390),ridge=smooth((height/weight-490)/520);
  const relief=max(.84*hill,smooth(rough/weight/210),sand/weight*.52);
  const patch={snow:snow/weight,sand:sand/weight,forest:forest/weight,hill:relief,ridge,
    dry:smooth((landWeight/weight-.56)/.43)};
  if(hood){
    const base=trip.styles[hood.id].style;
    scores[base]=(scores[base]||0)+weight*.36;
    if(base==='river'||base==='sea')scores[base]+=.48*weight;
    patch.scores=scores
  }
  return patch
}
function localDistrict(samples,side,hood){
  const values={},colors=['sun','shade','trim','roof'];
  let total=0;
  for(const [field,w] of samples){
    for(const [key,num] of Object.entries(field[side].scores||{})){
      values[key]=(values[key]||0)+num*w;total+=num*w
    }
  }
  const best=Object.keys(values).sort((a,b)=>values[b]-values[a])[0];
  if(!best)return trip.styles[hood.id];
  const [,,,,park,shop,estate]=districtsByLand[best],out={style:best,park,shop,estate};
  for(const [i,key] of colors.entries()){
    const rgb=[0,0,0];
    for(const [id,score] of Object.entries(values)){
      const col=parseInt(districtsByLand[id][i].slice(1),16);
      for(let k=0;k<3;k++)rgb[k]+=((col>>(16-8*k))&255)*score/total
    }
    out[key]='rgb('+rgb.map(round).join(' ')+')'
  }
  return out
}
function planRelief(l){
  const raw=l.points.map((p,i)=>[hillside(l,p,-1,trip.neighborhoods[i]),hillside(l,p,1,trip.neighborhoods[i])]);
  return raw.map((row,i)=>{
    const samples=[],hood=trip.neighborhoods[i],p=l.points[i];
    let weight=0;
    for(let j=max(0,i-13);j<=min(raw.length-1,i+13);j++){
      const w=smooth(1-abs(l.points[j].len-p.len)/.46);
      samples.push([raw[j],w]);weight+=w
    }
    return row.map((_,side)=>{
      const data={};
      for(const key of ['snow','sand','forest','hill','ridge','dry']){
        let n=0;
        for(const [pair,w] of samples)n+=w*pair[side][key];
        data[key]=n/weight
      }
      if(hood)data.district={...localDistrict(samples,side,hood),snow:data.snow,sand:data.sand};
      return data
    })
  })
}
function districtAt(id,m,side){
  const i=sceneIndex(trip.l,m/OPTICAL);
  const local=trip.relief[i][side>0?1:0].district||trip.styles[id];
  return {...local,snow:localSnowAt(m,side)}
}
function snowyTree(tree){
  // Keep the silhouette and shaded underside of each bough. Snow rests
  // on the upper edges and on horizontal clusters of needles.
  const c=surface(192,240),g=c.getContext('2d');
  g.drawImage(tree,0,0);
  const img=g.getImageData(0,0,c.width,c.height),a=img.data;
  for(let y=0;y<213;y++)for(let x=0;x<c.width;x++){
    const i=(x+y*c.width)*4;
    if(!a[i+3]||a[i]>a[i+1])continue;
    const top=y<5||a[i-c.width*20+3]<80;
    const n=noise(x,y-abs(x-96)*.37,9)*.73+noise(x,y,2.6)*.27;
    const f=top?.99:smooth((n-.24)*2.1);
    const light=clamp(.68+n*.41+x*.00083,.69,1);
    for(let k=0;k<3;k++)a[i+k]=blend(a[i+k],[225,243,255][k]*light,f)
  }
  g.putImageData(img,0,0);
  return c
}
function woodland(j,cold){
  return cold?scenery.atlas.snowWoods[j%4]:scenery.atlas.woods[j%4]
}


// Tiling striations are mapped along the cut, not attached to the windshield.
function bankTexture(){
  const c=surface(512,256),g=c.getContext('2d'),im=g.createImageData(512,256);
  const r=random(13547);
  for(let y=0,i=0;y<256;y++)for(let x=0;x<512;x++,i+=4){
    const u=x+y*.38+noise(x,y,31)*21;
    const v=y-x*.12+noise(x,y,16)*6;
    const seam=abs(noise(u,v,22)-.53);
    const light=(noise(u,v*2,26)-.5)*96+(noise(u,v*3,7)-.5)*67+(r()-.5)*48-
      55*sat(1-seam*24);
    im.data[i]=im.data[i+1]=im.data[i+2]=light>0?255:8;
    im.data[i+3]=abs(light)*1.55
  }
  g.putImageData(im,0,0);return c
}
function slopeTint(a,b,t){
  return [blend(a[0],b[0],t),blend(a[1],b[1],t),blend(a[2],b[2],t)]
}
// Reserve the full road cross-section plus a safety margin, including both
// sides of each 6 m mesh face and the adjoining bends. The cut slopes away
// from the outside shoulder instead of being disabled at the road endpoint.
function slopeClearance(m,side){
  const {life,corridor,forks}=trip;
  let width=0;
  for(const h of corridor.highways){
    if(h.side!==side||m<h.start-130||m>h.end+130)continue;
    for(const d of [-8,0,8]){
      const at=clamp(m+d,h.start,h.end);
      width=max(width,(abs(motorwayOffset(h,at))+17)*smooth(1-abs(m+d-at)/118))
    }
  }
  for(const lane of life.roads[side>0?1:0]){
    if(m<lane.start-130||m>lane.end+130)continue;
    for(const d of [-8,0,8]){
      const at=clamp(m+d,lane.start,lane.end);
      width=max(width,(localRoad(lane,at).x+10)*smooth(1-abs(m+d-at)/118))
    }
  }
  for(const f of forks)if(m>=f.lo-150&&m<=f.hi+150){
    const d=max(0,(m-f.m)*f.sense);
    for(const lane of [0,1])width=max(width,(side*forkAxis(f,d,lane)+13)*smooth(1-max(0,m-f.hi,f.lo-m)/136))
  }
  const y=yardAt(m);
  for(const lead of y.home.leads)if(y.distance<=lead.reach+150){
    for(const mate of [false,true])width=max(width,(side*leadAxis(lead,m,mate)+14)*smooth((lead.reach+145-y.distance)/145))
  }
  for(const g of life.gates)if(abs(g.m-m)<156)width=max(width,175*smooth((156-abs(g.m-m))/108));
  return width
}
function bankProfile(m,side,layer){
  const {l,relief,neighborhoods}=trip;
  const idx=sceneIndex(l,m/OPTICAL),u=l.points[idx],v=l.points[idx+1]||u;
  const f=sat((m/OPTICAL-u.len)/max(.0001,v.len-u.len));
  const a=relief[idx][side>0?1:0],b=(relief[idx+1]||relief[idx])[side>0?1:0];
  const val=k=>blend(a[k],b[k],f);
  const built=blend(neighborhoods[idx]?.level||0,neighborhoods[idx+1]?.level||0,f);
  const x=blend(u.x,v.x,f)*OPTICAL*unit,y=blend(u.y,v.y,f)*OPTICAL*unit;
  const sign=side*(l.a<l.b?1:-1);
  const broad=noise(x+973*sign,y,165),knoll=noise(x,y+199*sign,65);
  const detail=noise(x-365*sign,y,16);
  const dune=val('sand'),snow=val('snow');
  const hill=val('hill'),ridge=val('ridge');
  const band=trip.fields[idx][side>0?'right':'left'];
  const dry=val('dry'),urban=smooth(built*6);
  const advance=trip.spans.reduce((k,s)=>max(k,smooth(1-max(0,s.a-m,m-s.b)/1200)),0);
  const climb=max(hill,advance);
  let distance,rise,foot;
  if(layer){
    foot=34+32*urban+24*broad;
    distance=foot+41+knoll*34;
    rise=(7+climb*35+ridge*36+advance*31)*(.19+1.04*broad+.33*knoll+(.05+.12*ridge)*detail);
    rise*=dry*max(climb,advance,urban*.38);
  }else{
    const cut=smooth((climb*(.24+.71*broad+.39*knoll)-.38)*2.45);
    const bank=max(cut,advance*smooth(advance+.16));
    foot=6.1+(1-bank)*(8+24*knoll)+urban*38;
    rise=(1+6*knoll+5*broad+2*detail+ridge*(4+8*broad)+advance*13)*climb;
    rise*=dry*smooth((climb-.12)/.3)*(.21+.79*bank)*(1-urban);
    distance=foot+rise*(.66+dune*.62)+1.8+3*knoll
  }
  const site=band[layer?3:1];
  rise*=smooth((site.water+1)/3);
  const clearance=slopeClearance(m,side);
  const width=distance-foot;
  foot=max(clearance+layer*29,foot);
  if(layer)foot=max(foot,46+knoll*17);
  const shoulder=foot+width*(.42+.09*detail);
  const crest=foot+width;
  const toe=side<0?-trackGap(m):0;
  const far=crest+(layer?39:12)+knoll*width;
  return {m,side,layer,foot,clearance,wood:val('forest'),snow,dune,ridge,detail,rise,
    offsets:[foot,shoulder,crest,far].map(x=>toe+side*x),
    heights:[0,rise*(.56+.14*detail+.09*knoll),rise,0]}
}
function bankAt(m,side,layer){
  const key=m*4+side+layer;
  let bank=trip.banks.get(key);
  if(!bank){
    if(trip.banks.size>2400)for(const [k,b] of trip.banks)if(abs(b.m-m)>730)trip.banks.delete(k);
    bank=bankProfile(m,side,layer);trip.banks.set(key,bank)
  }
  return bank
}
function paintBank(a,b,p,q,j){
  const {side,layer,dune,detail,wood,ridge}=a;
  if(max(a.rise,b.rise)<.25)return;
  const left=p.x+a.offsets[0]*p.s,right=q.x+b.offsets[0]*q.s;
  if(side>0?min(left,right)>view.width:max(left,right)<0)return;
  const snow=settled(a.snow),fade=smooth((limitZ-p.z)/110);
  const ax=[],ay=[],bx=[],by=[];
  for(let k=0;k<4;k++){
    ax[k]=p.x+p.s*a.offsets[k];ay[k]=p.y-p.s*a.heights[k]*fade;
    bx[k]=q.x+q.s*b.offsets[k];by[k]=q.y-q.s*b.heights[k]*smooth((limitZ-q.z)/110)
  }
  // Solid rock has an opaque cap, two front facets and a descending back
  // face. Compute illumination from both longitudinal and transverse slopes.
  const alpha=ctx.globalAlpha;ctx.globalAlpha=1;
  const grass=slopeTint([126,152,64],[42,83,51],min(1,.15+wood+.27*ridge));
  const cover=slopeTint(slopeTint(grass,[236,181,94],dune),[225,237,249],snow);
  const stone=slopeTint([129,116,102],[213,147,72],dune);
  const toe=slopeTint(slopeTint(stone,cover,layer?.75:.08),[157,179,192],snow*.62);
  const fog=sat((layer?.11:.015)+.28*(p.z/limitZ)**2+.56*(1-fade));
  const color=(c,k)=>mixLand([c[0]*k,c[1]*k,c[2]*k],[162,183,190],fog);
  const lift=clamp((b.rise-a.rise)/6,-1.3,1.3);
  const light=.87+.1*detail+.11*side+.19*lift;
  // Close the front cross-section, preventing holes at convex seams.
  shape([ax[0],ay[0]+1,ax[1],ay[1],ax[2],ay[2],ax[3],ay[3]+1],color(cover,light*.88));
  const far=p.z>155;
  for(let k=2;k>=0;k--){
    const slope=(a.heights[k+1]-a.heights[k])/max(.1,abs(a.offsets[k+1]-a.offsets[k]));
    const sun=clamp(light+.13*side*slope+(k===1?.10:k===2?-.11:-.06),.48,1.24);
    const lo=k===0?toe:cover;
    let gradientY;
    if(far||k===2)gradientY=color(lo,sun);
    else{
      const base=color(lo,sun*.84),top=color(cover,sun*1.04);
      gradientY=gradient(min(ay[k+1],by[k+1]),max(ay[k],by[k]),[top,k?top:color(toe,sun),base])
    }
    shape([ax[k]+side,ay[k]+.7,ax[k+1]+side,ay[k+1]-.6,bx[k+1]-side,by[k+1]-.6,bx[k]-side,by[k]+.7],gradientY)
  }
  if(p.z<210&&a.rise>1){
    ctx.save();
    shape([ax[0],ay[0],ax[1],ay[1],ax[2],ay[2],bx[2],by[2],bx[1],by[1],bx[0],by[0]],'#34281209');
    ctx.clip();
    const scale=layer?19:33;
    ctx.transform((bx[0]-ax[0])/scale,(by[0]-ay[0])/scale,(ax[2]-ax[0])/202,(ay[2]-ay[0])/202,ax[0],ay[0]);
    ctx.globalAlpha=(layer?.43:.7)*(1-dune*.53)*smooth((210-p.z)/80);
    ctx.drawImage(scenery.bank,(j*scale)%460,0,scale+8,256,-4,0,scale+8,256);ctx.restore()
  }
  if(!layer&&min(a.rise,b.rise)>3&&dune<.58){
    const edge=(x,y,t)=>[blend(x[0],x[1],t),blend(y[0],y[1],t)];
    shape([...edge(ax,ay,0),...edge(ax,ay,.22),...edge(bx,by,.22),...edge(bx,by,0)],'#40393080');
    shape([...edge(ax,ay,.22),...edge(bx,by,.22)],'#d8d2bc',true,max(.6,p.s*.064));
    if(side<0){
      const shadow=min(3.2,a.rise*.29);
      shape([ax[0],ay[0],ax[0]+shadow*p.s,ay[0],bx[0]+shadow*q.s,by[0],bx[0],by[0]],'#1d302b52')
    }
    for(let n=1;n*3<min(a.heights[1],b.heights[1])&&p.z<130;n++){
      const [x,y]=edge(ax,ay,3*n/a.heights[1]),r=.16*p.s;
      box(x-r,y-r,2*r,2*r,'#b4b1a1');box(x-r*.5,y-r*.5,r,r,'#635c55')
    }
  }
  ctx.globalAlpha=alpha;
  const seed=noise(j,side,1);
  if(dune<.46&&a.rise>1.6&&seed<.24+wood*.68+.12*ridge){
    const h=(layer?10:4.8)*(1+seed)*p.s,grove=layer&&wood>.29;
    const w=h*(grove?3.6:.79),x=ax[2]-w*.5,y=ay[2]-h*.89;
    if(grove)drawWoods(j,snow,x,y,w,h);
    else snowSprite(wood>.47||ridge>.3?scenery.fir:scenery.oak,scenery.snowFir,snow,x,y,w,h)
  }
}
function hillsAt(j,z,ground){
  const m=j*3,p=ground(z),q=ground(z+6);
  for(const side of [-1,1])for(const layer of [1,0])
    paintBank(bankAt(m,side,layer),bankAt(m+6,side,layer),p,q,j)
}

// Snow on the land is a slowly changing reservoir independent of precipitation.
function accumulateSnow(previous,fall,dt){
  const tau=fall>previous?19:46;
  return blend(previous,fall,1-Math.exp(-max(dt,0)/tau))
}
function settled(local=0){
  return 1-(1-sat(local))*(1-(trip.snowpack||0))
}
function snowAt(m,side=0){return settled(localSnowAt(m,side))}
function localSnowAt(m,side){
  const {l,relief}=trip,i=sceneIndex(l,m/OPTICAL);
  const a=relief[i],b=relief[i+1]||a;
  const f=sat((m/OPTICAL-l.points[i].len)/max(.00001,(l.points[i+1]?.len??l.len)-l.points[i].len));
  const weight=side*.22+.5;
  return blend(blend(a[0].snow,a[1].snow,weight),blend(b[0].snow,b[1].snow,weight),f)
}
function snowSprite(base,frozen,snow,x,y,w,h){
  if(base===scenery.oak)frozen=scenery.snowOak;
  if(snow<.998)ctx.drawImage(base,x,y,w,h);
  if(snow>.002){
    const alpha=ctx.globalAlpha;
    ctx.globalAlpha=alpha*snow;
    ctx.drawImage(frozen,x,y,w,h);
    ctx.globalAlpha=alpha
  }
}
function drawWoods(j,snow,x,y,w,h){
  snowSprite(woodland(j,false),woodland(j,true),snow,x,y,w,h)
}
