'use strict';
// Distances in this file are visual metres, the same coordinate used by scene.js.
// Each feature has a fixed home on the route. Moving objects use a separate clock.
function routeLife(l){
  const total=l.len*OPTICAL,fields=trip.fields,hoods=trip.neighborhoods;
  const r=random(state.seed^Math.imul(l.a+1,67307)^Math.imul(l.b+1,9973));
  const gates=[],boats=[],birds=[],roads=[[],[]],highlights=[];
  const wet=t=>t===3||t===9,open=t=>[0,1,4,7,8].includes(t);
  function runs(test,add){
    let start=null;
    for(let i=0;i<l.points.length;i++){
      const p=l.points[i],ok=i<l.points.length-1&&test(p,i);
      if(ok&&start===null)start=p.len*OPTICAL;
      if(!ok&&start!==null){
        add(start,p.len*OPTICAL);start=null
      }
    }
  }
  for(const side of [-1,1]){
    const lanes=roads[side===1?1:0],key=side===1?'right':'left';
    runs((p,i)=>!hoods[i]&&[0,8,4].includes(p.t)&&fields[i][key].slice(0,4).every(f=>f.water>2&&f.z<780),(a,b)=>{
      for(let start=a+50+r()*220;start+740<b;){
        const end=min(b-28,start+1250+r()*2490);
        lanes.push({start,end,side,k:r()*6});
        start=end+590+r()*1750
      }
    });
    // Long stretches of navigable water parallel to a railway.
    runs((p,i)=>!hoods[i]&&open(p.t)&&fields[i][key][2].water<-1.5&&fields[i][key][3].water<-1,(a,b)=>{
      for(let m=a+135+r()*180;m<b-110;m+=2100+r()*2150)
        boats.push({m,side,off:37,k:r()*6,kind:0})
    })
  }
  runs(p=>wet(p.t),(a,b)=>{
    for(let m=a+min(210,(b-a)*.55);m<b-45&&m>a+50;m+=1250+r()*1930){
      const sea=l.points[sceneIndex(l,m/OPTICAL)].t===9;
      boats.push({m,side:r()<.5?1:-1,off:sea?(68+r()*13):(51+r()*10),k:r()*6,kind:sea?2:1})
    }
  });
  // A road crossing needs dry approaches on both sides of the running lines.
  runs((p,i)=>!hoods[i]&&[0,8,4].includes(p.t)&&
    fields[i].left.slice(0,3).concat(fields[i].right.slice(0,3)).every(f=>f.water>1.6),(a,b)=>{
    if(b-a<310)return;
    const prev=gates.at(-1)?.m??-4200;
    for(let m=max(a+154+r()*min(620,(b-a-310)*.72),prev+5360+r()*4120);m<b-140;m+=6440+r()*6020){
      if(trip.works.height(m)<1.76&&abs(trip.grade(m/OPTICAL))<19)gates.push({m:round(m/3)*3,k:Math.floor(r()*40)})
    }
  });
  runs((p,i)=>open(p.t)&&!hoods[i],(a,b)=>{
    const last=birds.at(-1)?.m??-3400;
    for(let m=max(a+250+r()*610,last+5300+r()*5900);m<b-160;m+=5400+r()*8000){
      if(gates.some(g=>abs(g.m-m)<500))continue;
      birds.push({m,k:r()*6,side:r()<.5?1:-1,count:2+Math.floor(r()*5)})
    }
  });
  for(const h of trip.corridor.highways){
    const lanes=roads[h.side===1?1:0];
    for(let i=lanes.length-1;i>=0;i--)if(lanes[i].end>=h.start&&lanes[i].start<=h.end)lanes.splice(i,1);
    for(let i=gates.length-1;i>=0;i--)if(gates[i].m>h.start-90&&gates[i].m<h.end+90)gates.splice(i,1);
    for(const e of h.events)highlights.push(e.m)
  }
  for(const s of trip.spans)highlights.push(s.a-145,s.a,s.b);
  for(const item of [...trip.corridor.crossings,...trip.forks]){
    const range=item.code?145:item.reach+100;
    highlights.push(item.m);
    if(!item.code){
      highlights.push(item.m-95,item.m+110);
      if(item.fly)highlights.push(item.m+item.sense*615,item.m+item.sense*850)
    }
    for(const lanes of roads)for(let i=lanes.length-1;i>=0;i--)
      if(lanes[i].end>item.m-range&&lanes[i].start<item.m+range)lanes.splice(i,1);
    for(let i=gates.length-1;i>=0;i--)if(abs(gates[i].m-item.m)<range)gates.splice(i,1)
  }
  const afloat=alignBoats(l,boats);
  boats.length=0;boats.push(...afloat);
  for(const [j,items] of trip.details)if(items.some(o=>o.type==='flyover'||o.type==='walk'||o.type==='plant'))highlights.push(j*3);
  for(const item of [...gates,...boats,...birds])highlights.push(item.m);
  for(const {a,b,ramp} of trip.works.bridges){
    highlights.push(a-ramp*.52,a,b,b+ramp*.52)
  }
  for(const v of trip.traffic.via)highlights.push(v.center-140,v.center,v.center+120);
  for(const home of trip.traffic.homes)if(home.leads.length)
    for(const d of [365,610,795,995])highlights.push(home.center+home.sense*d);
  highlights.sort((a,b)=>a-b);
  return {gates,boats,birds,roads,highlights,time:0,lastSound:-10}
}
function nextOnLine(list,m){
  let a=0,b=list.length;
  while(a<b){const i=(a+b)>>1;if(list[i]<m)a=i+1;else b=i}
  return list[a]??Infinity
}
function viewingRate(){
  if(!state.scenic||state.rate===1)return state.rate;
  const m=trip.d*OPTICAL;
  let gap=nextOnLine(trip.life.highlights,m-25)-m;
  for(const train of trip.traffic.opposing){
    const distance=train.initial-trip.elapsed*train.speed*OPTICAL/3600-m;
    if(distance>-118)gap=min(gap,distance*.5)
  }
  // Bound the acceleration towards the selected rate. A slow rendering frame
  // must not skip an entire encounter when the timetable is running at 50x.
  return min(state.rate,1+max(0,gap-202)/43)
}
function updateLife(dt,rate){
  const m=trip.d*OPTICAL,life=trip.life;
  life.time+=dt*min(3,Math.sqrt(rate));
  const play=(name,side,gap=0)=>{
    if(gap&&trip.clock-life.lastSound<gap)return;
    soundscape.cue(name,side);life.lastSound=trip.clock
  };
  for(const f of trip.forks)if(!f.passed&&m>=f.m){
    f.passed=true;
    if(m-f.m<max(65,rate*34))play('points',0,.085)
  }
  for(const train of trip.traffic.opposing){
    const z=train.initial-trip.elapsed*train.speed*OPTICAL/3600-m;
    if(!train.called&&z<max(264,rate*62)){
      train.called=true;
      if(z>-1250)play('oncoming',-1)
    }
  }
  for(const boat of life.boats){
    if(boat.m-m<limitZ&&boat.entered==null)boat.entered=life.time;
    if(boat.called||boat.m-m>max(188,rate*27))continue;
    boat.called=true;
    if(boat.m>m-440)play('ship',boat.side,4)
  }
  for(const gate of life.gates){
    if(gate.called||gate.m-m>max(288,rate*24))continue;
    gate.called=true;
    if(gate.m>m-115)play('bell',0,1)
  }
  for(const bird of life.birds){
    if(bird.start!=null||bird.m-m>160)continue;
    bird.start=life.time;
    if(bird.m>m+30)play('chirp',bird.side,2)
  }
}
function localRoad(lane,m){
  const {k,start,end}=lane,d=min(m-start,end-m),len=end-start;
  const bendIn=1-smooth((m-start)/min(205+45*k,len*.44));
  const bendOut=1-smooth((end-m)/min(490-42*k,len*.41));
  const u=(m-start)/len;
  const near=13+5.7*k+5*Math.sin(m*.004+k)+8*Math.sin(m*.0023+k*4)+
    (u-.5)*16*Math.cos(k);
  return {x:12+.5*(near-12+Math.hypot(near-12,4))+(116+14*k)*bendIn+(207-15*k)*bendOut,alpha:smooth(d/123)}
}
function lifeFrame(position,point){
  const {gates,boats,birds,roads,time}=trip.life;
  const ahead=m=>m>position-18&&m<position+limitZ+30;
  const active=roads.map(lanes=>lanes.filter(l=>l.end>=position&&l.start<position+limitZ));
  const actors=new Map();
  function add(m,item){
    if(m-position<1||m-position>=limitZ)return;
    const j=Math.floor(m/3);
    if(!actors.has(j))actors.set(j,[]);
    actors.get(j).push({...item,m})
  }
  const nearGates=gates.filter(g=>ahead(g.m));
  for(const gate of nearGates)add(gate.m,{type:'gate',gate});
  for(const boat of boats)if(ahead(boat.m))add(boat.m,{type:'boat',boat});
  for(const bird of birds)if(ahead(bird.m)&&bird.start!=null)add(bird.m,{type:'bird',bird});
  const rural=(m,side)=>active[side===1?1:0].find(l=>l.start<=m&&l.end>=m);
  const {distance,at}=trip.mileage;
  // Infinite traffic streams avoid wrapping vehicles to the other end of a visible street.
  for(const side of [-1,1])for(const dir of [-1,1])for(const walk of [false,true]){
    const interval=walk?14:42,speed=walk?1.29:dir===1?11.3:9.4;
    const shift=time*dir*speed+side*17+dir*6;
    for(let n=Math.floor((distance(position)-shift)/interval);;n++){
      const seed=noise(n*5+side*7,dir*13,1),m=at(n*interval+shift+seed*interval*.55);
      if(m>position+limitZ)break;
      if(m<position+1)continue;
      const i=sceneIndex(trip.l,m/OPTICAL),t=trip.l.points[i].t;
      if([2,3,9].includes(t)||nearGates.some(g=>abs(m-g.m)<13))continue;
      const hood=trip.neighborhoods[i],lane=rural(m,side);
      if(!hood&&(!lane||walk||seed<.66))continue;
      if(lane&&(m<lane.start+12||m>lane.end-12))continue;
      if(hood&&(!trip.streets[i]||streetFade(m)<=0||walk&&seed>.62))continue;
      add(m,{type:walk?'pedestrian':'car',lane,dir,side,seed,serial:n,k:Math.floor(seed*89)})
    }
  }
  return {actors,rural,nearGates}
}
function countryRoad(p,q,side,m,lane){
  const a=localRoad(lane,m);
  if(!a.alpha)return;
  const ax=p.x+roadAxis(m,side,lane)*p.s,bx=q.x+roadAxis(m+3,side,lane)*q.s;
  if(min(ax,bx)>view.width+4*p.s||max(ax,bx)<-4*p.s)return;
  const prev=ctx.globalAlpha;
  ctx.globalAlpha*=a.alpha;
  function strip(l,r,col){
    shape([ax+l*p.s,p.y,ax+r*p.s,p.y,bx+r*q.s,q.y-.64,bx+l*q.s,q.y-.64],col)
  }
  strip(-3.75,3.75,'#b8ae92');strip(-3.3,3.3,'#686f71');
  strip(-3.1,-2.96,'#ece9d9');strip(2.96,3.1,'#ece9d9');
  if(m%12<6)strip(-.075,.075,'#f2d794');
  if(m%36===0)box(ax-side*3.57*p.s,p.y-.76*p.s,.12*p.s,.78*p.s,'#eae6ce');
  ctx.globalAlpha=prev
}
function vessel(p,boat){
  const {side,k,kind}=boat,t=trip.life.time;
  const width=kind===2?1.44:kind===1?1:.67;
  // Keep one heading across the visible reach. Fade before recycling.
  const heading=k<3?1:-1,dir=side*heading;
  const phase=((t-(boat.entered??t))*(kind?.036:.047)+.36+k*.036)%1;
  const drift=(phase-.5)*(kind?21:6)*heading;
  const x=p.x+p.s*side*(boat.off+drift)-(side===-1?spacing*p.s:0);
  ctx.save();ctx.globalAlpha*=smooth(phase/.12)*smooth((1-phase)/.12);
  ctx.translate(x,p.y);ctx.scale(dir*p.s*width,p.s*width);
  ctx.translate(0,.082*Math.sin(t*2+k));
  const tile=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const color=kind===2?'#334f61':kind===1?'#16797c':'#8f462d';
  // Broken reflected strips and a spreading wake.
  for(let j=0;j<8;j++){
    const ripple=Math.sin(j*14+t*2)*.47;
    tile(-6+ripple,j*.079,12,.065,j%3?'#132e4644':'#e8f6f567');
    shape([-5,-.05,-13-ripple-j*.78,.16+j*.13,-8,.22+j*.08],'#d6f6f66a')
  }
  ctx.rotate(.015*Math.sin(t*1.7+k));
  shape([-7,-1.86,3.4,-1.86,7.51,-2.41,6.31,-.61,5.12,0,-6.18,0],color);
  shape([-6.58,-.48,6.15,-.48,5.12,0,-6.18,0],'#b35a3f');
  shape([-7,-1.86,3.4,-1.86,7.51,-2.41],'#fcf2de',true,.15);
  for(let a=-5.9;a<5;a+=2.05)disk(a,-1.18,.22,'#263640');
  tile(-4.8,-3.52,8.2,1.69,'#f5e9d4');tile(-5.1,-3.72,8.9,.26,'#456372');
  for(let j=-4.46;j<3.12;j+=1.02)tile(j,-3.23,.73,.78,'#324b5d');
  tile(-.35,-4.99,3.38,1.35,'#fcf0db');tile(-.7,-5.22,4.05,.24,'#344f5e');
  for(let j=0;j<3;j++)tile(j,-4.87,.82,.72,'#2b4657');
  tile(-3.67,-5.17,1.01,1.56,'#ba4c37');tile(-3.67,-5.37,1.01,.39,'#293d48');
  tile(1.21,-6.81,.09,1.65,'#384650');
  shape([1.21,-6.8,.09,-6.76+.12*Math.sin(t*6),1.21,-6.18],'#c03625');
  for(let i=0;i<6;i++){
    const d=(i+t*1.13)%6;
    disk(-3.12-d*.59,-5.45-d*.52,.24+d*.144,'rgba(50,65,76,'+(.24-.04*d)+')')
  }
  ctx.restore()
}
function flock(p,bird){
  const t=trip.life.time-bird.start;
  const u=max(t/2.54,(160-p.z)/144);
  if(u>1.32)return;
  ctx.save();ctx.globalAlpha*=smooth(u/.22)*(1-smooth((u-1.01)/.26));
  for(let j=0;j<bird.count;j++){
    const f=u-j*.044,wave=t*13+j*1.74;
    const x=(-54+f*100)*bird.side,y=6.8+Math.sin(f*3.7+bird.k)*1.21+j*.89+4.3*Math.sin(f*2.9);
    const s=p.s*(1.07+noise(j,bird.k,1)*.88);
    ctx.save();ctx.translate(p.x+x*p.s,p.y-y*p.s);ctx.scale(s*bird.side,s);
    ctx.rotate(Math.cos(wave*.24)*.17);
    for(const k of [-1,1]){
      const lift=Math.sin(wave+k*.26)*.47,tip=Math.sin(wave-.53)*.51;
      shape([0,0,-.13+k*.17,-lift*.65,k*.64-.11,-tip,k*.28,-lift*.37,-.12,.064],k===1?'#182934':'#3b4d54')
    }
    shape([-.32,.108,-.05,-.068,.19,-.035,.25,.027,.01,.056],'#202c35');ctx.restore()
  }
  ctx.restore()
}
