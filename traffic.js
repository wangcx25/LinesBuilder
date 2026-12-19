'use strict';
const spacing=4.6;
// Count each physical approach once, including shared approaches to a rural junction.
function stationSize(id){
  const degree=new Set(allRails().filter(t=>t.a===id||t.b===id).map(t=>t.a===id?t.b:t.a)).size;
  const count=degree>=6?4:degree>=4?3:degree>=2?2:1;
  return {degree,count,extent:[0,81,108,135,156][count]}
}
function connection(l,back){
  const a=back?l:trip.legs[trip.index-1],b=back?trip.legs[trip.index+1]:l;
  const move=transferAt(a,b);
  if(!move||!move.reverse&&!move.link)return null;
  const {turn,reverse}=move;
  const side=reverse?(back?-1:1):Math.sign(turn)||1;
  return {turn,reverse,side,offset:reverse?14:10+abs(turn)*6}
}
function junction(l,id,through=false){
  const back=id===l.b;
  const {rail,end,lines,main:primary,branch}=stationAccess(l,id);
  const branches=[];
  for(const line of lines){
    if(line===rail)continue;
    const other=line.a===id?line.b:line.a;
    const heading=line.ends[id].heading,delta=heading-end.heading;
    const sine=Math.sin(delta);
    const side=(abs(sine)<1e-7?Math.sign(builtOrder(line)-builtOrder(rail))||1:Math.sign(sine))*(back?-1:1);
    branches.push({side,id:other,name:endpoint(other).name,heading,angle:abs(Math.atan2(sine,Math.cos(delta)))})
  }
  const size=stationSize(id),large=size.count>1;
  const link=through?null:connection(l,back);
  const swap=!back&&!!link?.reverse;
  const trunk=primary.a===id?primary.b:primary.a;
  const main=branch?branches.find(b=>b.id===trunk):null;
  const diverge=main?{side:-main.side,offset:clamp(main.angle*24,16,38),main}:null;
  const parked=large&&Math.random()<.48+.09*size.count;
  let platform=1+(l.a*3+l.b)%size.count;
  if(!through&&!back&&trip.index&&trip.traffic?.end.id===id)platform=trip.traffic.end.platform;
  const leads=[];
  let reach=min(1850,...[rail,...lines].map(t=>t.len*OPTICAL*.41));
  // Measure clearance from the same end in both travel directions.
  for(const line of lines)for(const p of line.points)if([2,3,9].includes(p.t))
    reach=min(reach,(line.b===id?line.len-p.len:p.len)*OPTICAL-160);
  const ordered=branches.sort((a,b)=>Number(b.id===trunk)-Number(a.id===trunk)||a.angle-b.angle||a.id-b.id);
  const canClimb=line=>{
    if(line.len*OPTICAL*.41<1570)return false;
    return !line.points.some(p=>[2,3,9].includes(p.t)&&(line.a===id?p.len:line.len-p.len)*OPTICAL<1730)
  };
  const gradeSeparated=reach>=1570&&routeKey(id,id,113)%5<3&&
    lines.every(canClimb);
  // Assign the flyover to a physical line, independently of the service.
  const elevated=gradeSeparated&&rail===lines[1];
  const high=gradeSeparated?lines[1]:null;
  const highId=high&&(high.a===id?high.b:high.a);
  const ranks=[0,0];
  const reserve=ordered.length?min(reach,1510):0;
  for(const b of ordered){
    if(reach<size.extent+74)continue;
    const over=!!high&&b.id===highId;
    const under=elevated;
    const cross=over||under;
    const entry=cross?-b.side:b.side;
    const rank=ranks[entry>0?1:0]++;
    const start=size.extent+18+min(rank*39,(reach-size.extent)*.28);
    const split=min(365-start+rank*39,(reach-start)*.46);
    const ready=start+split,room=min(reach-88,548)-ready;
    const roll=Math.random(),service=room>8&&roll<.63;
    const moving=service&&room>55&&roll<.38;
    leads.push({...b,rank:leads.length,start,split,offset:9+min(b.angle,2)*4+rank*9,
      ready,room,service,moving,over,under,cross,reach,entry})
  }
  return {id,sense:back?-1:1,port:end.letter,branch,...size,large,parked,platform,link,swap,diverge,branches,leads,reserve,elevated,trunk}
}
function timetable(l){
  const start=junction(l.sections?.[0]||l,l.a),end=junction(l.sections?.at(-1)||l,l.b),total=l.len*OPTICAL;
  start.center=0;end.center=total;
  const via=(l.via||[]).map(v=>{
    const center=v.d*OPTICAL,inbound=junction(v.before,v.id,true),outbound=junction(v.after,v.id,true);
    inbound.center=outbound.center=center;
    outbound.platform=inbound.platform;outbound.parked=inbound.parked;
    return {id:v.id,center,inbound,outbound,people:crowd(v.id,v.before)}
  });
  const next=trip.legs[trip.index+1];
  const continuation=next?.sections?.[0]||next;
  const forward=allRails().filter(r=>r.ends[l.b]&&r.ends[l.b].letter!==end.port)
    .sort((a,b)=>builtOrder(a)-builtOrder(b));
  let beyond={...end,sense:1,leads:[],elevated:false,diverge:null,branch:false};
  if(forward.length){
    const use=continuation&&stationAccess(continuation,l.b).end.letter!==end.port?
      continuation:forward[0];
    const outbound=use.a===l.b?use:{...use,a:l.b,b:use.a};
    beyond=junction(outbound,l.b,true);
    beyond.center=total;beyond.platform=end.platform;beyond.parked=end.parked
  }
  const opposing=[];
  const count=max(1,Math.floor(l.len/15)+1);
  for(let i=0;i<count;i++){
    const speed=72+Math.random()*29;
    opposing.push({speed,initial:total*(.76+Math.random()*.18+1.78*i)/count,style:i%2})
  }
  const homes=[start,...via.flatMap(v=>[v.inbound,v.outbound]),end];
  return {start,end,total,opposing,via,homes,beyond}
}
function yardAt(m){
  const {start,end,total,via,beyond}=trip.traffic;
  let home=m<total*.5?start:end;
  if(m>total&&beyond)home=beyond;
  let distance=abs(m-home.center);
  for(const h of via||[]){
    if(abs(m-h.center)<distance){
      home=m<h.center?h.inbound:h.outbound;
      distance=abs(m-h.center)
    }
  }
  const f=home.large?1-smooth((distance-home.extent-12)/244):0;
  const swap=home.swap?1-smooth((distance-home.extent-14)/210):0;
  const shift=spacing*f,offset=home.swap?-shift-spacing*swap:shift;
  return {home,distance,shift,offset,swap}
}
function runningOffset(m){
  const bend=(home,distance)=>{
    const b=home.diverge;
    // The opposite main stays straight. Only the branch end bends away.
    // Cross the trunk on a sweeping S curve, with zero slope at both joins.
    if(home.elevated)return b.side*(31*smooth((distance-475)/510)-16*smooth((distance-175)/260)-15);
    return b?-b.side*b.offset*(1-smooth((distance-home.extent-20)/465)):0
  };
  const y=yardAt(m);
  return y.offset+(bend(y.home,y.distance)-bend(y.home,0))*(1-smooth((y.distance-1250)/650))
}
const platformPitch=10.8;
function outside(y,side){
  const {home,shift,offset}=y;
  const extra=max(0,home.count-2)*platformPitch*shift/spacing;
  if(side>0)return shift-offset+(home.swap?extra:0);
  return -spacing-shift-offset-(home.swap?0:extra)
}
// A circular transition starts tangent to the main. Beyond 75 degrees
// the branch leaves the forward projection and passes out of view.
function divergingOffset(d,angle,run){
  const h=clamp(angle??.83,.045,1.31),k=Math.sin(h)/max(65,run);
  const x=min(d,Math.sin(h)/k),a=x*k;
  return x*a/(1+Math.sqrt(max(0,1-a*a)))+(d-x)*Math.tan(h)
}
function leadAxis(lead,m,mate=false){
  const y=yardAt(m),d=y.distance;
  const f=smooth((d-lead.start)/lead.split);
  const near=outside(y,lead.entry);
  const crossed=lead.cross?smooth((d-480)/492):0;
  const sign=lead.entry*(1-2*crossed);
  const base=blend(near,outside(y,-lead.entry),crossed);
  // At a river or mountain throat turn away earlier, before the flat ground ends.
  const start=lead.cross?920:min(465,lead.ready+(lead.reach-lead.ready)*.13);
  const away=max(0,d-start),room=max(1,lead.reach-start);
  const turn=divergingOffset(away,lead.angle,min(room,lead.cross?385:310));
  const twin=mate?blend(outside(y,-lead.entry)-near,-lead.entry*spacing,f):0;
  return base+lead.offset*f*sign+lead.side*turn+twin
}
// Both tracks widen on the approach to independent bores.
function trackGap(m){
  if(typeof trip==='undefined'||!trip?.spans)return spacing;
  let gap=spacing;
  for(const s of trip.spans){
    if(m<s.a-460)break;
    if(m<=s.b+460)gap=max(gap,spacing+4.6*smooth(1-max(s.a-m,m-s.b,0)/460))
  }
  return gap
}
function turnout(m){
  const y=yardAt(m),{home,distance,shift,offset}=y;
  const offsets=[-trackGap(m)-offset];
  if(abs(offset)>.02)offsets.push(-offset);
  if(shift>.03){
    const outer=home.swap?shift-offset:-spacing-shift-offset;
    for(let i=0;i<home.count-1;i++)offsets.push(outer+(home.swap?1:-1)*i*platformPitch*shift/spacing)
  }
  for(const lead of home.leads)
    if(distance>lead.start&&distance<lead.start+lead.split+2)offsets.push(leadAxis(lead,m),leadAxis(lead,m,true));
  return offsets
}
function roadside(m,side){
  const y=yardAt(m),{distance,home}=y;
  let width=0;
  for(const lead of home.leads){
    if(lead.entry!==side)continue;
    width=max(width,(lead.offset+5)*smooth((distance-home.extent)/170)*(1-smooth((distance-650)/250)))
  }
  return outside(y,side)+side*width-(side<0?trackGap(m)-spacing:0)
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
function train(front,style,parked,point,position,lead=null,portal=null){
  const count=lead?3:parked?4:6,car=21;
  if(front>limitZ||front+car*count<2)return;
  const stripe=style?'#bd4836':'#1b7389';
  const at=z=>{
    const p=point(z),y=yardAt(position+z),{home,shift,offset}=y;
    if(lead){
      p.y-=(lead.over?1:lead.under?-1:0)*flyHeight(y.distance)*p.s;
      return projectSide(p,leadAxis(lead,position+z))
    }
    return projectSide(p,parked&&home.swap?shift-offset:-trackGap(position+z)-offset-(parked?shift:0))
  };
  ctx.save();
  for(let c=count-1;c>=0;c--){
    const near=front+c*car,far=near+car-.48;
    if(far<1||near>limitZ)continue;
    function panel(z1,z2,h1,h2,col){
      if(z2<1||z1>=limitZ)return;
      if(portal&&z1<portal.z&&z2>portal.z){
        panel(z1,portal.z,h1,h2,col);panel(portal.z,z2,h1,h2,col);return
      }
      const masked=portal&&z1>=portal.z;
      if(masked){ctx.save();ctx.clip(portal.path)}
      const p=at(max(1,z1)),q=at(min(limitZ,z2));
      const side=lead?.entry===1||parked&&yardAt(position+z1).home.swap?-1:1;
      const x=p.x+side*1.53*p.s,u=q.x+side*1.53*q.s;
      shape([x,p.y-h1*p.s,x,p.y-h2*p.s,u,q.y-h2*q.s,u,q.y-h1*q.s],col);
      if(masked)ctx.restore()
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
    ctx.save();
    if(portal&&near>=portal.z)ctx.clip(portal.path);
    ctx.translate(p.x,p.y);ctx.scale(p.s,p.s);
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
  for(const station of trip.traffic.via||[]){
    if(station.inbound.parked&&abs(position-station.center)<limitZ+180)
      arr.push({z:station.center-position-40,style:1,parked:true})
  }
  for(const home of trip.traffic.homes)for(const lead of home.leads){
    if(!lead.service)continue;
    const approach=home.sense<0;
    const gap=abs(home.center-position);
    if(gap>lead.ready+lead.room+limitZ+90)continue;
    // Approach services roll to a stop on their own lead, clear of the points.
    if(lead.entered==null)lead.entered=trip.life.time;
    const t=trip.life.time-lead.entered;
    const progress=lead.moving?smooth(t/max(5,lead.room/14)):.48;
    const distance=lead.ready+lead.room*(1-progress);
    const z=home.center+(approach?-distance-63:distance)-position;
    if(z<limitZ&&z>-64)arr.push({z,style:lead.rank,parked:!lead.moving||progress>=1,lead})
  }
  return arr.sort((a,b)=>b.z-a.z)
}
