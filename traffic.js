'use strict';
const spacing=4.6;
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
  const large=home.pop>=9||branches.length>=2;
  // Each direction has an outer platform loop at a large station.
  const parked=large&&(home.pop>=12||branches.length>0||Math.random()<.45);
  let platform=large&&l.a<l.b?2:1;
  if(!back&&trip.index&&trip.traffic?.end.id===id)platform=trip.traffic.end.platform;
  return {id,large,parked,platform,diverge,branches:branches.sort((a,b)=>a.angle-b.angle)}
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
  const distance=home===start?m:abs(total-m);
  return {home,distance,shift:home.large?spacing*(1-smooth((distance-120)/238)):0}
}
function runningOffset(m){
  const branch=trip.traffic.start.diverge;
  const bend=branch?branch.side*branch.offset*smooth((m-200)/385):0;
  return yardAt(m).shift+bend
}
function turnout(m){
  const {home,distance,shift}=yardAt(m);
  const offsets=[-spacing-shift];
  if(shift>.03)offsets.push(-shift,-spacing-2*shift);
  if(distance>143&&distance<570){
    const n=[0,0];
    for(const branch of home.branches){
      const side=branch.side,i=side>0?1:0;
      if(n[i]>=2)continue;
      const factor=smooth((distance-143-35*n[i])/410);
      if(home.diverge?.main===branch){
        const lead=distance>200?smooth((distance-200)/385):0;
        const outside=side<0?-spacing-2*shift:0;
        if(lead>.004)offsets.push(outside+side*lead*home.diverge.offset);
        n[i]++;continue
      }
      const extra=(32+branch.angle*21+24*n[i]++)*factor;
      if(extra>.1)offsets.push((side<0?-spacing-2*shift:0)+side*extra)
    }
  }
  return offsets
}
// Keep streets, poles and fences clear of approach tracks.
function roadside(m,side){
  const {distance,home,shift}=yardAt(m);
  let offset=side<0?-spacing-2*shift:0;
  if(distance<=143||distance>=750||!home.branches.length)return offset;
  const tracks=turnout(min(distance,569)*(home===trip.traffic.start?1:-1)+(home===trip.traffic.start?0:trip.traffic.total));
  const outer=side<0?min(offset,...tracks):max(offset,...tracks);
  return blend(outer,offset,smooth((distance-565)/185))
}
function projectSide(p,offset){
  return {...p,x:p.x+offset*p.s}
}
function secondPlatform(p,q,j,home){
  const off=-3*spacing;
  const a=projectSide(p,off),b=projectSide(q,off);
  const strip=(x1,x2,h1,h2,col)=>shape([a.x-x1*a.s,a.y-h1*a.s,a.x-x2*a.s,a.y-h2*a.s,
    b.x-x2*b.s,b.y-h2*b.s,b.x-x1*b.s,b.y-h1*b.s],col);
  strip(1.8,1.8,0,.87,'#575654');strip(1.8,8,.87,.87,'#c5bdaf');strip(2,2.17,.88,.88,'#ffcd50');
  strip(1.9,8,4.7,4.74,'#344552');strip(1.9,1.9,4.66,5.03,'#e6e9e0');strip(1.89,1.89,4.7,4.82,'#146f73');
  if(j%4===0)box(a.x-4.5*a.s,a.y-4.77*a.s,.21*a.s,4*a.s,'#566b76');
  if(j%10===4){
    box(a.x-5.6*a.s,a.y-4.48*a.s,3.46*a.s,.93*a.s,'#154664');
    ctx.font='bold '+max(2,a.s*.41)+'px sans-serif';ctx.fillStyle=white;
    ctx.fillText(towns[home.id].name+' · '+(3-home.platform)+'台',a.x-5.42*a.s,a.y-3.87*a.s)
  }
}
// Draw the sides as perspective quads so a passing train remains visible after its nose passes.
function train(front,style,parked,point,position){
  const count=parked?4:6,car=21;
  if(front>limitZ||front+car*count<2)return;
  const stripe=style?'#bd4836':'#1b7389';
  const at=z=>{
    const p=point(z),shift=yardAt(position+z).shift;
    return projectSide(p,parked?-spacing-2*shift:-spacing-shift)
  };
  ctx.save();
  for(let c=count-1;c>=0;c--){
    const near=front+c*car,far=near+car-.48;
    if(far<1||near>limitZ)continue;
    function panel(z1,z2,h1,h2,col){
      if(z2<1||z1>=limitZ)return;
      const p=at(max(1,z1)),q=at(min(limitZ,z2));
      const x=p.x+1.53*p.s,u=q.x+1.53*q.s;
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
      ctx.fillText(parked?'停 靠':'城 际',0,-3.54);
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
  if(start.parked&&position<120)arr.push({z:30-position,style:1,parked:true});
  if(end.parked&&total-position<limitZ+80)arr.push({z:total-position-40,style:1,parked:true});
  return arr.sort((a,b)=>b.z-a.z)
}
