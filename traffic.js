'use strict';
const spacing=4.6;
// Station capacity follows the number of distinct destinations, even at a small town.
function stationSize(id){
  const degree=new Set(tracks.filter(t=>t.a===id||t.b===id).map(t=>t.a===id?t.b:t.a)).size;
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
  for(const line of tracks){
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
  // Continuing straight through a junction is the main route. At the first
  // station use the busiest connection, then destination population as a tie-break.
  let diverge=null;
  if(!back&&branches.length){
    const prev=trip.legs[trip.index-1];
    const priority=id=>(existing(home.id,id)?.runs||0)*.7+towns[id].pop;
    const score=(id,angle)=>prev?Math.cos(angle-direction(prev,prev.len)):priority(id);
    const main=branches.reduce((a,b)=>score(a.id,a.heading)>score(b.id,b.heading)?a:b);
    if(score(main.id,main.heading)>score(l.b,incoming)+.001&&main.angle>.08){
      diverge={side:-main.side,offset:clamp(main.angle*25,14,39),main}
    }
  }
  const size=stationSize(id),large=size.count>1;
  const link=large?connection(l,back):null;
  const parked=large&&Math.random()<.48+.09*size.count;
  let platform=1+(l.a*3+l.b)%size.count;
  if(!back&&trip.index&&trip.traffic?.end.id===id)platform=trip.traffic.end.platform;
  // Use a pair of approach tracks on each side at most. Other routes share the lead.
  const n=[0,0],leads=[];
  const ordered=branches.sort((a,b)=>a.angle-b.angle);
  let reach=min(660,l.len*OPTICAL*.41);
  for(const p of l.points)if([2,3,9].includes(p.t))
    reach=min(reach,(back?l.len-p.len:p.len)*OPTICAL-(back?180:30));
  const portal=3*Math.floor(reach/3);
  if(portal>size.extent+260)for(const b of ordered){
    const i=b.side>0?1:0;
    if(n[i]===2)continue;
    const rank=n[i]++,offset=7.8+rank*6.4+min(b.angle,2)*.94;
    const start=size.extent+48-rank*30;
    const split=min(224,(portal-start)*.62);
    const ready=start+split*.82,room=portal-ready-90;
    const roll=Math.random(),service=room>8&&roll<.69;
    const moving=service&&room>50&&roll<.4;
    leads.push({...b,rank,start,split,offset,ready,room,service,moving,portal})
  }
  return {id,...size,large,parked,platform,link,diverge,branches,leads}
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
  return {home,distance,shift:spacing*f}
}
function runningOffset(m){
  const {start,end,total}=trip.traffic;
  const bend=(home,distance)=>{
    const b=home.link||home.diverge;
    return b?-b.side*b.offset*(1-smooth((distance-home.extent-20)/465)):0
  };
  return yardAt(m).shift+bend(start,m)+bend(end,total-m)
}
const platformPitch=10.8;
function outerLoop(home,shift){
  return -spacing-2*shift-max(0,home.count-2)*platformPitch*shift/spacing
}
function leadAxis(lead,m){
  const {home,shift,distance}=yardAt(m);
  const f=smooth((distance-lead.start)/lead.split);
  const lateral=lead.offset*f+7*smooth((distance-lead.portal+167)/167);
  return (lead.side<0?outerLoop(home,shift):0)+lead.side*lateral
}
function turnout(m){
  const {home,distance,shift}=yardAt(m);
  const offsets=[-spacing-shift];
  if(shift>.03){
    offsets.push(-shift);
    for(let i=0;i<home.count-1;i++)offsets.push(-spacing-2*shift-i*platformPitch*shift/spacing)
  }
  if(home.link&&distance>home.extent+32&&distance<home.extent+252){
    const f=smooth((distance-home.extent-32)/220);
    offsets.push((-spacing-shift)*f)
  }
  for(const lead of home.leads)
    if(distance>lead.start&&distance<lead.portal+3)offsets.push(leadAxis(lead,m));
  return offsets
}
// Reserve a continuous right of way including the full width of each platform.
// The street stays outside this envelope even beside a reversing crossover.
function roadside(m,side){
  const {distance,home,shift}=yardAt(m);
  const base=side<0?outerLoop(home,shift):0;
  let width=0;
  for(const lead of home.leads){
    if(lead.side!==side)continue;
    width=max(width,(lead.offset+7)*smooth((distance-home.extent)/185)*(1-smooth((distance-lead.portal-22)/212)))
  }
  return base+side*width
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
    ctx.fillText(towns[home.id].name+' · '+(1+(home.platform+i)%home.count)+'台',a.x-5.42*a.s,a.y-3.87*a.s)
  }
}
// Draw the sides as perspective quads so a passing train remains visible after its nose passes.
function train(front,style,parked,point,position,lead=null){
  const count=lead?3:parked?4:6,car=21;
  if(front>limitZ||front+car*count<2)return;
  const stripe=style?'#bd4836':'#1b7389';
  const at=z=>{
    const p=point(z),shift=yardAt(position+z).shift;
    if(lead)return projectSide(p,leadAxis(lead,position+z));
    return projectSide(p,parked?-spacing-2*shift:-spacing-shift)
  };
  ctx.save();
  for(let c=count-1;c>=0;c--){
    const near=front+c*car,far=near+car-.48;
    if(far<1||near>limitZ)continue;
    function panel(z1,z2,h1,h2,col){
      if(z2<1||z1>=limitZ)return;
      const p=at(max(1,z1)),q=at(min(limitZ,z2));
      const side=lead?.side===1?-1:1;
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
    if(gap>lead.portal+limitZ)continue;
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

// Short covered leads carry branch traffic out of the station corridor.
// The name board and aspect belong to the same track as the service.
function branchFeatures(p,{home,distance}){
  for(const lead of home.leads){
    const mouth=abs(distance-lead.portal)<1.5;
    const signal=abs(distance-lead.ready+21)<1.5;
    if(!mouth&&!signal)continue;
    const m=home===trip.traffic.start?distance:trip.traffic.total-distance;
    ctx.save();ctx.translate(p.x+leadAxis(lead,m)*p.s,p.y);ctx.scale(p.s,p.s);
    const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
    if(mouth){
      rect(-3.04,-7.7,6.08,7.7,'#989994');rect(-3.18,-7.92,6.36,.36,'#dedaca');
      for(const sign of [-1,1]){
        const a=sign*3.04,b=sign*4.24;
        shape([a,-6.3,b,-1.65,b,0,a,0],'#888b83');
      }
      rect(-2.42,-6,4.84,6.05,'#17232c');rect(-2.1,-5.5,4.2,5.04,'#0b151a');
      for(let j=0;j<4;j++){
        const h=-5.58+j*.29;
        rect(-1.86+j*.2,h,.48,.094,'#ffe2b0');
        rect(1.38-j*.2,h,.48,.094,'#ffe2b0')
      }
      for(const a of [-.76,.76])shape([a,0,a*.32,-.55],'#899aa5',true,.13);
      rect(-2.53,-7.54,5.06,1.34,'#175069');
      ctx.fillStyle='#fff9db';ctx.textAlign='center';ctx.font='bold .79px "Microsoft YaHei",sans-serif';
      ctx.fillText(lead.name+'方向',0,-6.55,4.74);
      for(const sign of [-1,1])for(let i=0;i<5;i++)rect(sign*2.72-.23,-.4-i*.59,.46,.28,'#fcd565')
    }else{
      const x=lead.side*2.44;
      rect(x-.084,-3.7,.168,3.8,'#41474b');rect(x-.37,-4.54,.74,1.46,'#1c292e');
      disk(x,-4.16,.22,lead.service?'#ff4835':'#385347');
      disk(x,-3.54,.22,lead.service?'#263b3e':'#67ef9f')
    }
    ctx.restore()
  }
}
