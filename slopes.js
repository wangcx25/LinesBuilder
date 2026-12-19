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
    for(let j=max(0,i-7);j<=min(raw.length-1,i+7);j++){
      const w=smooth(1-abs(l.points[j].len-p.len)/.25);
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
  return trip.relief[i][side>0?1:0].district||trip.styles[id]
}
function snowyPine(){
  // Keep the silhouette and shaded underside of each bough. Snow rests
  // on the upper edges and on horizontal clusters of needles.
  const c=surface(192,240),g=c.getContext('2d');
  g.drawImage(scenery.fir,0,0);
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
function bankSection(m,side,p,layer){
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
  const dune=val('sand'),snow=max(val('snow'),trip.streetSky.snow*.84);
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
  if(site.water<0)rise=0;
  const left=side<0?-trackGap(m):0;
  const base=p.x+(left+side*foot)*p.s,top=p.x+(left+side*distance)*p.s;
  const canopy=p.y-rise*p.s;
  return {base,top,y:p.y,canopy,rise,side,broad,detail,knoll,dune,snow,hill,ridge,
    wood:val('forest'),s:p.s,layer,m}
}
function paintBank(a,b,j){
  if(max(a.rise,b.rise)<.6||min(a.base,b.base)>view.width&&a.side===1||max(a.base,b.base)<0&&a.side<0)return;
  const {side,layer,dune,snow,detail,wood,ridge}=a;
  const sun=clamp(.86+.105*side+clamp((b.rise-a.rise)*.03,-.105,.105)+.11*detail,.62,1.18);
  const stone=slopeTint([127,113,96],[203,146,76],dune);
  const grass=slopeTint([121,147,62],[37,84,52],min(1,.16+wood+.32*ridge));
  const cover=slopeTint(slopeTint(grass,[242,194,115],dune),[228,239,246],snow);
  const toe=slopeTint(slopeTint(stone,cover,layer?.72:.12),[153,178,196],snow*.58);
  const color=(c,k)=>mixLand(c.map(v=>min(255,v*sun*k)),[166,195,206],layer?.12:0);
  const g=gradient(min(a.canopy,b.canopy),max(a.y,b.y),[color(cover,1.08),color(cover,.95),color(toe,1),color(toe,.75)]);
  const dir=side;
  const quad=[a.base+dir*1.4,a.y+1,a.top+dir*1.4,a.canopy,b.top-dir*1.2,b.canopy,b.base-dir*1.2,b.y+1];
  shape(quad,g);
  ctx.save();ctx.clip();
  const x0=a.base,y0=a.y,du=b.base-x0,dv=b.y-y0;
  const scale=layer?15:31;
  ctx.transform(du/scale,dv/scale,(a.top-a.base)/192,(a.canopy-a.y)/192,x0,y0);
  ctx.globalAlpha*=(layer?.4:.63)*(1-dune*.65);
  ctx.drawImage(scenery.bank,(j*scale)%480,0,scale,256,-3,0,scale+6,256);
  ctx.restore();
  if(!layer&&a.rise>4&&b.rise>3&&dune<.6){
    const xy=(p,f)=>[blend(p.base,p.top,f),blend(p.y,p.canopy,f)];
    shape([...xy(a,0),...xy(b,0),...xy(b,.15),...xy(a,.15)],'#524e435c');
    shape([...xy(a,.15),...xy(b,.15)],'#d9d4bd99',true,max(1,a.s*.05));
    if(a.rise>9)shape([...xy(a,.5),...xy(b,.5)],'#3c372b50',true,max(1,a.s*.08))
  }
  if(!layer&&a.rise>6&&b.rise>6&&dune<.45){
    const count=Math.floor(min(a.rise,b.rise)/3);
    for(let i=1;i<count;i++){
      const f=i*2.7/a.rise;
      const x=blend(a.base,a.top,f),y=blend(a.y,a.canopy,f),u=a.s*.19;
      box(x-u,y-u,u*2,u*2,'#504a42aa');box(x-u,y-u,u*1.74,u*1.6,'#b4b1a1');
      box(x-u*.5,y-u*.5,u,u,'#635c55')
    }
  }
  const seed=noise(j,side,1);
  if(dune<.46&&a.rise>1.6&&seed<.24+wood*.68+.12*ridge){
    const h=(layer?11:4.8)*(1+seed)*a.s;
    const grove=layer&&wood>.29;
    const pic=grove?woodland(j,snow>.38):snow>.38?scenery.snowFir:wood>.47||ridge>.3?scenery.fir:scenery.oak;
    const w=h*(grove?3.6:.79);
    ctx.drawImage(pic,a.top-w*.5,a.canopy-h*.91,w,h)
  }
}
function hillsAt(j,z,ground,open){
  const m=j*3,p=ground(z),q=ground(z+6.05);
  for(const side of [-1,1])for(const layer of [1,0]){
    if(!layer&&!open)continue;
    const a=bankSection(m,side,p,layer),b=bankSection(m+6,side,q,layer);
    paintBank(a,b,j)
  }
}
