'use strict';
// Use the same chainage, reference side and random streams in either direction.
function routeKey(a,b,salt=0){
  let h=(state.seed^Math.imul(min(a,b)+1,73856093)^Math.imul(max(a,b)+1,19349663)^Math.imul(salt,83492791))>>>0;
  h=Math.imul(h^h>>>16,0x7feb352d);h=Math.imul(h^h>>>15,0x846ca68b);
  return (h^h>>>16)>>>0
}
function namedRoad(key){
  const n=key>>>4;
  return [['国道','G'+(100+n%399),'#a22b23'],['省道','S'+(10+n%89),'#ae691f'],['县道','X'+(100+n%900),'#2365a3']][key%3]
}
function corridorPlan(l,base=0){
  if(l.sections){
    const result={streets:[],highways:[],crossings:[],sign:1};
    let offset=0;
    for(const [i,section] of l.sections.entries()){
      const [start,end]=trip.traffic.homes.slice(i*2,i*2+2);
      const local=section.pieces?corridorPlan(section,offset):railCorridor(section,{start,end});
      for(const k of ['streets','crossings'])for(const r of local[k])result[k].push({...r,m:r.m+offset});
      for(const h of local.highways)result.highways.push({...h,start:h.start+offset,end:h.end+offset,
        events:h.events.map(e=>({...e,m:e.m+offset}))});
      offset+=section.len*OPTICAL
    }
    return result
  }
  if(!l.pieces)return railCorridor(l,trip.traffic);
  const result={streets:[],highways:[],crossings:[],sign:l.a>l.b?-1:1};
  const rails=allRails(),byRail=new Map();
  // Convert the physical alignment's fixed chainage into this service's
  // distance. A through service inherits the signs of the shared track.
  for(const part of l.pieces){
    const line=rails[part.rail],dir=Math.sign(part.to-part.from);
    const origin=line.points[part.from].len*OPTICAL,start=part.start*OPTICAL,end=start+part.len*OPTICAL;
    const pos=m=>start+(m-origin)*dir;
    const onPart=m=>m>=start&&m<end;
    if(!byRail.has(line)){
      const clearance=id=>({reserve:id>=0&&stationSize(id).degree>1?1510:0});
      byRail.set(line,railCorridor(line,{start:clearance(line.a),end:clearance(line.b)}))
    }
    const plan=byRail.get(line);
    for(const k of ['streets','crossings'])for(const a of plan[k]){
      const m=pos(a.m);
      if(onPart(m)&&!trip.forks.some(f=>abs(f.m-base-m)<f.reach+120))
        result[k].push({...a,m,side:dir*a.side})
    }
    for(const h of plan.highways){
      const a=min(pos(h.start),pos(h.end)),b=max(pos(h.start),pos(h.end));
      if(!onPart((a+b)/2)||trip.forks.some(f=>f.m-base>a-f.reach&&f.m-base<b+f.reach))continue;
      result.highways.push({...h,start:a,end:b,sign:h.sign*dir,side:h.side*dir,events:h.events.map(e=>({...e,m:pos(e.m)}))})
    }
  }
  return result
}
function railCorridor(l,traffic){
  const total=l.len*OPTICAL,rev=l.a>l.b,sign=rev?-1:1;
  const pos=m=>rev?total-m:m;
  const key=n=>routeKey(l.a,l.b,n);
  const streets=[],highways=[];
  function settlement(m){
    const p=along(l,pos(m)/OPTICAL);
    let id=null,level=0;
    for(const t of towns){
      const amount=1-Math.hypot(t.x-p.x,t.y-p.y)/(5.8+t.pop*.48);
      if(amount>level){level=amount;id=t.id}
    }
    return {id,level,p}
  }
  function urban(m,type,side){
    const {id,level,p}=settlement(m);
    if(level<.16||towns[id].pop<9||[2,3,9].includes(terrain(p.x,p.y)))return;
    const seed=key(round(m));
    if(streets.some(a=>abs(a.ref-m)<300))return;
    if(traffic.start.reserve>pos(m)-180||traffic.end.reserve>total-pos(m)-180)return;
    streets.push({m:pos(m),ref:m,id,seed,type,side:side*sign,route:namedRoad(seed),letter:side>0?'B':'A'})
  }
  for(const end of [false,true]){
    const s=end?-1:1,at=d=>end?total-d:d;
    urban(at(1725),'flyover',s);
    urban(at(870),'walk',s);
    urban(at(2440),'walk',s)
  }
  for(let m=1275;m<total-1040;m+=610){
    const r=key(m+7);
    if(r%5<3)urban(m,r%4?'flyover':'walk',r&8?1:-1)
  }
  // Survey broad, dry rural corridors at regular distances on the canonical line.
  const randomWay=random(key(9173));
  let a=null;
  function section(b){
    if(a===null)return;
    let start=a+90;
    while(start+1370<b){
      const end=min(b-45,start+1900+randomWay()*3620);
      if(end-start<1290)break;
      const hash=key(round(start/10)),side=hash&1?1:-1;
      const code=(hash%4?'G':'S')+(11+(hash>>>5)%88);
      const mid=blend(start,end,.5);
      const point=along(l,pos(mid)/OPTICAL);
      const names=towns.slice().sort((u,v)=>Math.hypot(point.x-u.x,point.y-u.y)-Math.hypot(point.x-v.x,point.y-v.y)).slice(0,2).map(t=>t.name.replace(/[市镇]$/,''));
      const h={start:min(pos(start),pos(end)),end:max(pos(start),pos(end)),ref:start,sign,side:sign*side,
        code,hash,names,km:22+hash%275,events:[],phase:Math.random()*110};
      const event=(x,type,value)=>h.events.push({m:pos(x),type,value});
      if(hash%7!==0)event(start+488,'exit',1+hash%62);
      if(hash%3!==0&&end-start>1680)event(mid,'hub',names[0]);
      for(let x=start+657,i=0;x<end-360;x+=1000,i++)if(abs(x-mid)>78)event(x,'km',h.km+i);
      highways.push(h);start=end+1800+randomWay()*4900
    }
    a=null
  }
  for(let m=2220;m<total-2219;m+=76){
    const {level,p}=settlement(m);
    const ok=!level&&[0,4,5,6,8].includes(terrain(p.x,p.y))&&shoreValue(p.x,p.y)>3.3&&p.h<860;
    if(ok&&a===null)a=m;
    if(!ok)section(m)
  }
  section(total-2220);
  const crossings=[];
  for(let ref=3360;ref<total-3100;ref+=3920){
    const seed=key(ref+43);
    if(seed%100>=46)continue;
    const m=pos(ref);
    if(highways.some(h=>m>h.start-330&&m<h.end+330))continue;
    if([-380,-180,0,180,380].some(delta=>{
      const {level,p}=settlement(ref+delta);
      return level>0||[2,3,9].includes(terrain(p.x,p.y))||shoreValue(p.x,p.y)<2.6
    }))continue;
    const code=(seed&8?'G':'S')+(11+(seed>>>4)%88);
    crossings.push({m,ref,seed,code,side:sign*(seed&1?1:-1)})
  }
  return {streets,highways,sign,crossings}
}
function motorwayOffset(h,m){
  const along=h.sign>0?m-h.start:h.end-m;
  const size=h.end-h.start,key=h.hash;
  const inRun=min(size*.37,235+(key>>>7)%394),outRun=min(size*.42,260+(key>>>16)%369);
  const sweep=(173+key%104)*(1-smooth(along/inRun))+
    (212+(key>>>9)%94)*(1-smooth((size-along)/outRun));
  const drift=11*Math.sin(along*.0035+key%10)+8*Math.cos(along*.0067+key%19);
  const setback=25+(key>>>4)%55+drift+((along/size)-.5)*((key>>>8)%54-27);
  return h.side*(max(23,setback)+sweep)-spacing/2
}
function motorwayFrame(position){
  const roads=trip.corridor.highways.filter(h=>h.end>position&&h.start<position+limitZ);
  const traffic=new Map(),events=new Map();
  const put=(map,m,v)=>{
    const j=Math.floor(m/3);
    if(!map.has(j))map.set(j,[]);
    map.get(j).push(v)
  };
  for(const h of roads){
    for(const e of h.events)put(events,e.m,{e,h});
    for(const dir of [-1,1])for(const lane of [0,1]){
      const speed=lane?31.2:24.6,interval=lane?96:68;
      const travel=h.phase+trip.life.time*speed*dir+lane*31+dir*21;
      for(let i=Math.floor((position-travel)/interval);;i++){
        const r=noise(i*7+lane*29,dir*14,1),m=i*interval+travel+interval*r*.45;
        if(m>=position+limitZ)break;
        if(m<position+1||m<h.start+18||m>h.end-18)continue;
        put(traffic,m,{m,h,dir,off:dir*(lane?2.37:5.93),k:Math.floor(r*68)})
      }
    }
  }
  return {roads,traffic,events}
}
function motorwaySlice(h,j,frame,point,position){
  const m=j*3,at=d=>projectSide(point(d-position),motorwayOffset(h,d));
  const a=at(m),b=at(m+3);
  const fade=x=>smooth(min(x-h.start,h.end-x)/205);
  ctx.save();ctx.globalAlpha*=fade(m);
  const strip=(l,r,col,lo=0,hi=lo)=>{
    shape([a.x+a.s*l,a.y-a.s*lo,a.x+a.s*r,a.y-a.s*hi,
      b.x+b.s*r,b.y-b.s*hi-.55,b.x+b.s*l,b.y-b.s*lo-.55],col)
  };
  strip(-10.6,10.6,'#b3ad90');strip(-9.9,9.9,'#545f64');
  for(const dir of [-1,1]){
    strip(.84*dir,1*dir,'#f6d782');
    if(j%4<2)strip(4*dir,4.18*dir,'#f4f1db');
    strip(7.87*dir,8.05*dir,'#fff9e9');
    strip(9.8*dir,9.8*dir,'#b4c2c7',.42,.68);
    if(j%2===0)box(a.x+9.8*dir*a.s,a.y-.66*a.s,.105*a.s,.69*a.s,'#53636a')
  }
  strip(-.68,.68,'#51624a',.32);strip(.68,.68,'#82827b',0,.46);
  if(j%2===0)box(a.x-.31*a.s,a.y-1.33*a.s,.62*a.s,1.05*a.s,'#2c765a');
  for(const car of frame.traffic.get(j)||[]){
    if(car.h!==h)continue;
    const len=car.k%9===0?8:4.26;
    const dz=len/Math.hypot(1,(motorwayOffset(h,car.m+1)-motorwayOffset(h,car.m-1))*.5);
    motorCar(projectSide(at(car.m),car.off),projectSide(at(car.m+dz),car.off),car.k,car.dir)
  }
  for(const event of frame.events.get(j)||[])if(event.h===h)motorwaySign(at(event.e.m),h,event.e,at);
  ctx.restore()
}
function motorwaySign(p,h,e,at){
  const {x,y,s}=p,side=h.side;
  if(e.type==='hub'){
    // A connector crosses both carriageways, curving away into the fields.
    const edge=(t,v)=>{const r=at(e.m+h.sign*t*abs(t)*.004);return [r.x+side*t*r.s,r.y-(v+.009*t)*r.s]};
    for(let t=170;t>-14;t-=4){
      const quad=(a,b,color)=>shape([...edge(t,a),...edge(t-4,a),...edge(t-4,b),...edge(t,b)],color);
      if(t%24===14||t===-10){
        const u=t===-10?-13:t,v=edge(u,6.1),r=at(e.m+h.sign*u*abs(u)*.004).s;
        box(v[0]-r*.71,v[1],1.42*r,r*6.34,'#8d918c');box(v[0]-.63*r,v[1],.74*r,6.27*r,'#c0c1b6');
        shape([...edge(u-2.3,6.15),...edge(u+2.3,6.15),...edge(u+.68,4.68),...edge(u-.68,4.68)],'#a6a89f')
      }
      quad(6.1,7.25,'#737e82');quad(7.16,7.45,'#d0d5cb');quad(8.1,8.24,'#a8b6ba')
    }
    // Descend from the inside edge of the overpass onto the far carriageway.
    const ramp=(i,k)=>{
      const f=i/34,theta=f*Math.PI/2;
      const a=at(e.m+h.sign*(18*(1-Math.cos(theta))+f*f*95));
      const u=8.8-23*(1-Math.sin(theta));
      return [a.x+side*u*a.s,a.y-((1-smooth(f))*6.15+k)*a.s]
    };
    for(let i=34;i>0;i--){
      const rail=(a,b,c)=>shape([...ramp(i,a),...ramp(i-1,a),...ramp(i-1,b),...ramp(i,b)],c);
      if(i%7===0&&i<28){
        const foot=ramp(i,0),height=(1-smooth(i/34))*6.15;
        shape([foot[0],foot[1],foot[0],foot[1]+s*height*.77],'#928b7e',true,.57*s)
      }
      rail(0,.85,'#888e8e');rail(.8,1.07,'#ede3cb')
    }
  }
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const rect=(a,b,w,z,c)=>{ctx.fillStyle=c;ctx.fillRect(a,b,w,z)};
  const label=(text,a,b,size,width,c='#fff')=>{
    ctx.fillStyle=c;ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.fillText(text,a,b,width)
  };
  const panel=(a,b,w,z)=>{
    rect(a,b,w,z,'#0b624c');ctx.strokeStyle='#e6f8e6';ctx.lineWidth=.095;ctx.strokeRect(a+.14,b+.14,w-.28,z-.28)
  };
  if(e.type==='km'){
    const u=-side*10.8;
    rect(u-.1,-4.8,.2,4.8,'#485e61');panel(u-1.72,-5.36,3.44,3.36);
    label(h.code,u,-4.04,1.09,3);label(e.value+' km',u,-2.56,.94,3.04)
  }else{
    for(const dir of [-1,1])rect(dir*10.14-.13,-8.4,.26,8.4,'#65757a');
    rect(-10.35,-8.12,20.7,.38,'#515d67');
    const hub=e.type==='hub',top=hub?-12:-10.15;
    panel(-9.6,top,19.2,4.26);rect(-8.99,top+.49,4.2,1.69,'#133e35');
    rect(-8.99,top+.35,4.2,.38,'#b93427');
    label(h.code,-6.89,top+1.98,1.36,3.86);
    label(hub?h.names[0]+'枢纽':h.names.join('  '),1.14,top+1.99,1.8,10.48);
    label(hub?'互通立交    ↑   '+h.names[1]:'出口 '+e.value+'     1 km',-.3,top+3.64,1.1,15.4);
    label(side*h.sign>0?'↗':'↖',7.7,top+3.12,2.69,2.8)
  }
  ctx.restore()
}

// A divided expressway crosses above both tracks. Two decks share a pier
// line, with road traffic on top and a shaded soffit below the beams.
function expressBridge(site,point,position){
  const z=site.m-position-10;
  if(z+21<1)return;
  const p=point(max(1,z)),q=point(z+21);
  const h=9.1,edge=(a,u,v)=>[a.x+(u-spacing*.5)*a.s,a.y-v*a.s];
  const strip=(a,b,u,v,color)=>shape([...edge(a,-230,u),...edge(a,230,u),...edge(b,230,v),...edge(b,-230,v)],color);
  strip(p,q,.05,.05,'#14273748');
  for(const r of [q,p]){
    if(r.z<=1.01)continue;
    for(const side of [-1,1])for(let i=0;i<6;i++){
      const off=side*(13+i*32);
      const col=(x1,x2,y1,y2,c)=>shape([...edge(r,off+x1,y1),...edge(r,off+x2,y1),...edge(r,off+x2,y2),...edge(r,off+x1,y2)],c);
      col(-1,1,0,h,'#858b89');col(-.94,.26,0,h,'#bfc1b7');col(-1.36,1.36,0,.7,'#767e7f');
      shape([...edge(r,off-1,h-2.3),...edge(r,off+1,h-2.3),...edge(r,off+3.3,h),...edge(r,off-3.3,h)],'#a3a8a1');
      col(-3.4,3.4,h-.48,h,'#747c7e')
    }
  }
  for(const [r,dir] of [[q,-1],[p,1]]){
    if(r===p){
      strip(p,q,h,h,'#3b454e');
      for(let k=0;k<=6;k++){
        const u=z+k*3.5;
        if(u>1)strip(point(u),point(u),h,h+.31,'#263640')
      }
    }
    if(r.z<=1.01)continue;
    const travel=trip.life.time*(dir>0?32:27)+site.seed%49;
    for(let i=Math.floor((travel-195)/39);i*39<travel+195;i++){
      const k=(i%41+41)%41,x=r.x+(dir*(travel-i*39+7*Math.sin(i*53))-spacing*.5)*r.s;
      if(x<-r.s*5||x>view.width+r.s*5)continue;
      profileCar(x,r.y-(h+1.38)*r.s,r.s,dir,k)
    }
    strip(r,r,h,h+1.14,'#90999c');strip(r,r,h+.22,h+.59,'#626e72');
    strip(r,r,h+1.14,h+1.63,'#d8d9cb');strip(r,r,h+2.29,h+2.39,'#384d5a');
    for(let k=-70;k<=70;k++){
      const [x,y]=edge(r,k*2.9,h+2.32);
      box(x,y,max(1,r.s*.073),.72*r.s,'#425566');
      if(k%2===0)box(x,y+.91*r.s,.82*r.s,.22*r.s,'#f2bc49')
    }
  }
  if(z<1)return;
  ctx.save();ctx.translate(...edge(p,site.side*5.6,h+1.02));ctx.scale(p.s,p.s);
  const rect=(u,v,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(u,v,w,h)};
  rect(-5,-1.55,10,3,'#173c39');rect(-4.9,-1.44,9.8,2.77,'#f1f5ed');
  rect(-4.78,-1.32,9.56,2.53,'#006b54');rect(-4.44,-1,3.38,.38,'#ba3c33');
  ctx.font='bold 1.27px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff';
  ctx.fillText(site.code,-2.76,.69,3.3);ctx.fillText('高速公路',1.8,.42,5.15);
  ctx.restore()
}
