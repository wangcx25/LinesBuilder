'use strict';
const spacing=4.6;
// Station capacity follows the number of distinct destinations, even at a small town.
function stationSize(id){
  const degree=new Set(allRails().filter(t=>t.a===id||t.b===id).map(t=>t.a===id?t.b:t.a)).size;
  const count=degree>=6?4:degree>=4?3:degree>=2?2:1;
  return {degree,count,extent:[0,81,108,135,156][count]}
}
function connection(l,back){
  const a=back?l:trip.legs[trip.index-1],b=back?trip.legs[trip.index+1]:l;
  if(!a||!b)return null;
  const delta=direction(b,0)-direction(a,a.len);
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  const reverse=a.a===b.b||abs(turn)>Math.PI*.81;
  if(!reverse&&abs(turn)<Math.PI*.28)return null;
  // For a reversal the driver changes cabs while stationary. The crossover
  // leads out of the platform loop and does not require a U-turn at speed.
  const side=reverse?(back?-1:1):Math.sign(turn);
  return {turn,reverse,side,offset:reverse?14:10+abs(turn)*6}
}
function junction(l,id){
  const home=towns[id],back=id===l.b;
  const incoming=direction(l,back?l.len:0)+(back?Math.PI:0);
  const branches=[];
  const shared=edge=>l.pieces?.some(p=>p.rail===edge.rail&&(p.a===id||p.b===id));
  for(const line of stationLinks(id)){
    if(line.pieces?.some(shared))continue;
    if(line.a!==id&&line.b!==id)continue;
    const other=line.a===id?line.b:line.a;
    if(other===l.a||other===l.b)continue;
    const dest=towns[other];
    const heading=direction(line,line.a===id?0:line.len)+(line.a===id?0:Math.PI);
    const delta=heading-incoming;
    // Sign in the cab's frame, including on reverse runs.
    const side=(Math.sin(delta)>0?1:-1)*(back?-1:1);
    branches.push({side,id:other,name:dest.name,heading,angle:abs(Math.atan2(Math.sin(delta),Math.cos(delta)))})
  }
  // A built junction has a fixed trunk, independent of fare history and train order.
  const size=stationSize(id),large=size.count>1;
  const link=connection(l,back);
  const swap=!back&&!!link?.reverse;
  const others=[...branches.map(b=>b.id),back?l.a:l.b];
  const trunk=others.sort((a,b)=>towns[b].pop-towns[a].pop||a-b)[0];
  const main=branches.find(b=>b.id===trunk);
  const diverge=main?{side:-main.side,offset:clamp(main.angle*24,16,38),main}:null;
  const parked=large&&Math.random()<.48+.09*size.count;
  let platform=1+(l.a*3+l.b)%size.count;
  if(!back&&trip.index&&trip.traffic?.end.id===id)platform=trip.traffic.end.platform;
  const leads=[];
  let reach=min(1850,l.len*OPTICAL*.41);
  // Measure clearance from the same end in both travel directions.
  for(const p of l.points)if([2,3,9].includes(p.t))
    reach=min(reach,(back?l.len-p.len:p.len)*OPTICAL-160);
  const ordered=branches.sort((a,b)=>Number(b.id===trunk)-Number(a.id===trunk)||a.angle-b.angle||a.id-b.id);
  const canClimb=line=>{
    if(line.len*OPTICAL*.41<1570)return false;
    return !line.points.some(p=>[2,3,9].includes(p.t)&&(line.a===id?p.len:line.len-p.len)*OPTICAL<1730)
  };
  const gradeSeparated=reach>=1570&&routeKey(id,id,113)%5<3&&
    stationLinks(id).filter(t=>t.a===id||t.b===id).every(canClimb);
  const elevated=!!main&&gradeSeparated;
  const reserve=ordered.length?min(reach,1510):0;
  for(const b of ordered){
    if(gradeSeparated&&leads.length||reach<size.extent+194||leads.some(j=>j.side===b.side))continue;
    // Facing the trunk, see the other line rise and cross it. Facing the
    // branch, climb the same flyover and see the trunk continue below.
    const over=gradeSeparated&&!main&&!leads.length;
    const under=elevated&&b===main;
    const cross=over||under;
    const start=size.extent+24,split=min(350-start,(reach-start)*.41);
    const ready=start+split,room=min(reach-88,548)-ready;
    const roll=Math.random(),service=room>8&&roll<.63;
    const moving=service&&room>55&&roll<.38;
    leads.push({...b,rank:leads.length,start,split,offset:10+min(b.angle,2)*3,
      ready,room,service,moving,over,under,cross,reach,entry:cross?-b.side:b.side})
  }
  return {id,...size,large,parked,platform,link,swap,diverge,branches,leads,reserve,elevated,trunk}
}
function timetable(l){
  const start=junction(l,l.a),end=junction(l,l.b),total=l.len*OPTICAL;
  const opposing=[];
  const count=max(1,Math.floor(l.len/15)+1);
  for(let i=0;i<count;i++){
    const speed=72+Math.random()*29;
    opposing.push({speed,initial:total*(.76+Math.random()*.18+1.78*i)/count,style:i%2})
  }
  return {start,end,total,opposing}
}
function yardAt(m){
  const {start,end,total}=trip.traffic;
  const home=m<total*.5?start:end;
  const distance=home===start?max(0,m):max(0,total-m);
  const f=home.large?1-smooth((distance-home.extent-12)/244):0;
  const swap=home.swap?1-smooth((distance-home.extent-14)/210):0;
  const shift=spacing*f,offset=home.swap?-shift-spacing*swap:shift;
  return {home,distance,shift,offset,swap}
}
function runningOffset(m){
  const {start,end,total}=trip.traffic;
  const bend=(home,distance)=>{
    const b=home.diverge;
    const transition=home.link&&!home.link.reverse?home.link:null;
    // Cross the trunk on a sweeping S curve, with zero slope at both joins.
    if(home.elevated)return b.side*(31*smooth((distance-475)/510)-16*smooth((distance-175)/260)-15);
    const lead=b||transition;
    return lead?-lead.side*lead.offset*(1-smooth((distance-home.extent-20)/465)):0
  };
  return yardAt(m).offset+bend(start,m)+bend(end,total-m)
}
const platformPitch=10.8;
function outside(y,side){
  const {home,shift,offset}=y;
  const extra=max(0,home.count-2)*platformPitch*shift/spacing;
  if(side>0)return shift-offset+(home.swap?extra:0);
  return -spacing-shift-offset-(home.swap?0:extra)
}
function leadAxis(lead,m){
  const y=yardAt(m),d=y.distance;
  const f=smooth((d-lead.start)/lead.split);
  const near=outside(y,lead.entry);
  const crossed=lead.cross?smooth((d-480)/492):0;
  const sign=lead.entry*(1-2*crossed);
  const base=blend(near,outside(y,-lead.entry),crossed);
  // At a river or mountain throat turn away earlier, before the flat ground ends.
  const start=lead.cross?920:min(465,lead.ready+(lead.reach-lead.ready)*.13);
  const away=max(0,d-start),room=max(1,lead.reach-start);
  const turn=lead.cross?.00176:max(.00095,.69/room);
  return base+lead.offset*f*sign+lead.side*away*away*turn
}
function turnout(m){
  const y=yardAt(m),{home,distance,shift,offset}=y;
  const offsets=[-spacing-offset];
  if(abs(offset)>.02)offsets.push(-offset);
  if(shift>.03){
    const outer=home.swap?shift-offset:-spacing-shift-offset;
    for(let i=0;i<home.count-1;i++)offsets.push(outer+(home.swap?1:-1)*i*platformPitch*shift/spacing)
  }
  for(const lead of home.leads)
    if(distance>lead.start&&distance<lead.start+lead.split+2)offsets.push(leadAxis(lead,m));
  return offsets
}
function roadside(m,side){
  const y=yardAt(m),{distance,home}=y;
  let width=0;
  for(const lead of home.leads){
    if(lead.entry!==side)continue;
    width=max(width,(lead.offset+5)*smooth((distance-home.extent)/170)*(1-smooth((distance-650)/250)))
  }
  return outside(y,side)+side*width
}
function projectSide(p,offset){
  return {...p,x:p.x+offset*p.s}
}
function secondPlatform(p,q,j,home,i){
  const off=-3*spacing-i*platformPitch;
  const a=projectSide(p,off),b=projectSide(q,off);
  const strip=(x1,x2,h1,h2,col)=>shape([a.x-x1*a.s,a.y-h1*a.s,a.x-x2*a.s,a.y-h2*a.s,
    b.x-x2*b.s,b.y-h2*b.s,b.x-x1*b.s,b.y-h1*b.s],col);
  strip(1.8,1.8,0,.87,'#575654');strip(1.8,8,.87,.87,'#c5bdaf');strip(2,2.17,.88,.88,'#ffcd50');
  strip(1.9,8,4.7,4.74,'#344552');strip(1.9,1.9,4.66,5.03,'#e6e9e0');strip(1.89,1.89,4.7,4.82,'#146f73');
  if(j%4===0)box(a.x-4.5*a.s,a.y-4.77*a.s,.21*a.s,4*a.s,'#566b76');
  if(j%10===4){
    box(a.x-5.6*a.s,a.y-4.48*a.s,3.46*a.s,.93*a.s,'#154664');
    ctx.font='bold '+max(2,a.s*.41)+'px sans-serif';ctx.fillStyle=white;
    platformBoard(towns[home.id].name+' · '+(1+(home.platform+i)%home.count)+'台',a.x-5.42*a.s,a.y-3.87*a.s,3.05*a.s,home.swap)
  }
}
// Draw the sides as perspective quads so a passing train remains visible after its nose passes.
function train(front,style,parked,point,position,lead=null){
  const count=lead?3:parked?4:6,car=21;
  if(front>limitZ||front+car*count<2)return;
  const stripe=style?'#bd4836':'#1b7389';
  const at=z=>{
    const p=point(z),y=yardAt(position+z),{home,shift,offset}=y;
    if(lead){
      p.y-=(lead.over?1:lead.under?-1:0)*flyHeight(y.distance)*p.s;
      return projectSide(p,leadAxis(lead,position+z))
    }
    return projectSide(p,parked&&home.swap?shift-offset:-spacing-offset-(parked?shift:0))
  };
  ctx.save();
  for(let c=count-1;c>=0;c--){
    const near=front+c*car,far=near+car-.48;
    if(far<1||near>limitZ)continue;
    function panel(z1,z2,h1,h2,col){
      if(z2<1||z1>=limitZ)return;
      const p=at(max(1,z1)),q=at(min(limitZ,z2));
      const side=lead?.entry===1||parked&&yardAt(position+z1).home.swap?-1:1;
      const x=p.x+side*1.53*p.s,u=q.x+side*1.53*q.s;
      shape([x,p.y-h1*p.s,x,p.y-h2*p.s,u,q.y-h2*q.s,u,q.y-h1*q.s],col)
    }
    panel(near,far,.22,4.06,'#dedfd8');panel(near,far,.18,.7,'#303c44');
    panel(near,far,.74,.96,stripe);panel(near,far,3.88,4.11,'#758187');
    panel(near,far,2,3.25,'#48616e');
    for(let j=0;j<9;j++){
      let z=near+2.18*j+.8;
      panel(z,z+.18,1.9,3.32,'#243443');
      panel(z+.2,z+.74,2.16,3.2,'#72919c')
    }
    for(let z of [near+1,far-2.4]){
      panel(z,z+1.42,1,3.58,stripe);panel(z+.2,z+1.21,2,3.1,'#233744');
      panel(z+.68,z+.73,1,3.58,'#304756')
    }
    if(near<=1)continue;
    const p=at(near);
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.s,p.s);
    function tile(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
    tile(-1.32,-.62,2.64,.58,'#242c32');
    ctx.fillStyle='#e5e7e2';ctx.beginPath();ctx.roundRect(-1.53,-4.12,3.06,3.75,.39);ctx.fill();
    if(c===0){
      ctx.fillStyle='#1b3344';ctx.beginPath();ctx.roundRect(-1.41,-3.97,2.82,2.11,.44);ctx.fill();
      shape([-1.29,-3.33,1.29,-3.33,1.15,-2.24,-1.15,-2.24],'#527787');
      tile(-.04,-3.36,.08,1.18,'#152a37');
      tile(-1.52,-1.76,3.04,.29,stripe);tile(-1.31,-.78,2.62,.37,'#384958');
      ctx.font='bold .265px sans-serif';ctx.fillStyle='#ffdc8c';ctx.textAlign='center';
      ctx.fillText(lead?(parked?'支线待发':'支线客车'):parked?'停 靠':'城 际',0,-3.54);
      for(let sign of [-1,1]){
        tile(sign*.97-.27,-1.42,.54,.32,'#263543');
        tile(sign*.97-.18,-1.36,.36,.19,parked?'#da503d':'#fff6c5');
        if(!parked)mist(sign*.97,-1.29,.85,'#ffdf87aa')
      }
    }
    ctx.restore()
  }
  ctx.restore()
}
function trainPositions(position){
  const {total,start,end,opposing}=trip.traffic,arr=[];
  for(const {speed,initial,style} of opposing){
    const z=initial-trip.elapsed*speed/3600*OPTICAL-position;
    if(z<limitZ&&z>-130&&position+z<total-112)arr.push({z,style,parked:false})
  }
  if(start.parked&&position<start.extent)arr.push({z:start.extent-91-position,style:1,parked:true});
  if(end.parked&&total-position<limitZ+end.extent)arr.push({z:total-position-end.extent+7,style:1,parked:true});
  for(const home of [start,end])for(const lead of home.leads){
    if(!lead.service)continue;
    const approach=home===end;
    const gap=approach?total-position:position;
    if(gap>lead.ready+lead.room+limitZ+90)continue;
    // Approach services roll to a stop on their own lead, clear of the points.
    if(lead.entered==null)lead.entered=trip.life.time;
    const t=trip.life.time-lead.entered;
    const progress=lead.moving?smooth(t/max(5,lead.room/14)):.48;
    const distance=lead.ready+lead.room*(1-progress);
    const z=(approach?total-distance-63:distance)-position;
    if(z<limitZ&&z>-64)arr.push({z,style:lead.rank,parked:!lead.moving||progress>=1,lead})
  }
  return arr.sort((a,b)=>b.z-a.z)
}
