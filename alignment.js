'use strict';
// Lengths here are map cells (100 m). Use a small margin on the design radius
// so that even a sampled chord at a tangent point meets the advertised limit.
const minimumRadius=4,straightReach=stationHalf+2;
const distanceXY=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const signedAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
function projectAlong(p,h,d){
  return {x:p.x+d*Math.cos(h),y:p.y+d*Math.sin(h)}
}
// Connect two oriented points by circular arcs and a common tangent.
// Try both sides at each end. Reject loops, never shrink the radius to fit.
function tangentPath(a,b,start,finish){
  const preferred=clamp(distanceXY(a,b)*.16,minimumRadius+.05,14);
  return fitRadius(a,b,start,finish,preferred)??fitRadius(a,b,start,finish,minimumRadius+.05)
}
function fitRadius(a,b,start,finish,radius){
  const normal=(p,h,d)=>({x:p.x-d*Math.sin(h),y:p.y+d*Math.cos(h)});
  let best=null;
  for(const u of [-1,1])for(const v of [-1,1]){
    const c=normal(a,start,u*radius),e=normal(b,finish,v*radius);
    const span=distanceXY(c,e),cross=(v-u)*radius;
    if(span<1e-7||span<abs(cross))continue;
    const h=azimuth(c,e)-Math.asin(cross/span);
    const alpha=signedAngle(h-start),beta=signedAngle(finish-h);
    if(alpha*u< -1e-8||beta*v< -1e-8||max(abs(alpha),abs(beta))>Math.PI*.88)continue;
    const length=Math.sqrt(span*span-cross*cross)+radius*(abs(alpha)+abs(beta));
    if(!best||length<best.length)best={length,c,e,u,v,h,alpha,beta,radius}
  }
  return best
}
function railwayCurve(keys,start,finish,tangents=null){
  const last=keys.length-1,marks=keys.slice(),points=[];
  const axis=end=>Math.atan2(end.dy,end.dx);
  if(start)marks[0]=projectAlong(keys[0],axis(start),straightReach);
  if(finish)marks[last]=projectAlong(keys[last],axis(finish),straightReach);
  const headings=tangents||marks.map((p,i)=>{
    if(!i)return start?axis(start):azimuth(p,marks[1]);
    if(i===last)return finish?axis(finish)+Math.PI:azimuth(marks[i-1],p);
    const before=azimuth(marks[i-1],p);
    return before+signedAngle(azimuth(p,marks[i+1])-before)*.5
  });
  let problem='',segment=0,tightest=Infinity;
  const add=p=>points.push({x:p.x,y:p.y,segment});
  const line=p=>{
    const a=points.at(-1),length=distanceXY(a,p);
    if(length<1e-8)return;
    const n=Math.ceil(length/.4);
    for(let j=1;j<n;j++)add({x:a.x+(p.x-a.x)*j/n,y:a.y+(p.y-a.y)*j/n});
    add(p)
  };
  add(keys[0]);
  if(start){line(start);line(marks[0])}
  for(;segment<last;segment++){
    const a=marks[segment],b=marks[segment+1],h0=headings[segment];
    const path=tangentPath(a,b,h0,headings[segment+1]);
    if(!path){
      problem='弯道空间不足，最小半径 400 米。请拉开途经点或调整站场方向';
      line(b);continue
    }
    const {c,e,u,v,h,alpha,beta,radius}=path;
    if(abs(alpha)+abs(beta)>1e-7)tightest=min(tightest,radius);
    const onArc=(center,sign,angle)=>({
      x:center.x+sign*radius*Math.sin(angle),y:center.y-sign*radius*Math.cos(angle)
    });
    function arc(center,sign,angle,delta,end){
      const n=Math.ceil(radius*abs(delta)/.23);
      for(let j=1;j<n;j++)add(onArc(center,sign,angle+delta*j/n));
      if(n&&abs(delta)>1e-8)add(end)
    }
    arc(c,u,h0,alpha,onArc(c,u,h));
    line(abs(beta)>1e-8?onArc(e,v,h):b);
    arc(e,v,h,beta,b)
  }
  segment=last-1;
  if(finish){line(finish);line(keys[last])}
  for(const i of [0,last]){
    const end=i?finish:start;
    if(!end)continue;
    const t=keys[i];
    if(keys.slice(1,last).some(p=>distanceXY(t,p)<=straightReach+.001))
      problem='站台两端各留 200 米直轨，请把途经点移到距站中心 800 米以外';
    else if(points.some(p=>distanceXY(t,p)<stationHalf+.01&&
        abs((p.x-t.x)*end.dy-(p.y-t.y)*end.dx)>1e-5))
      problem='线路折回站场，请调整途经点或旋转车站'
  }
  if(points.some(p=>p.x< -PX+1||p.y< -PY+1||p.x>W+PX-2||p.y>H+PY-2))
    problem='弯道超出地图，请把途经点往内移';
  return {points,problem,tightest}
}

// Read the old sample grid only for imported railways. Retain the physical
// locations of existing switches as fixed points before changing the grid.
function restoreRail(s,id){
  const b=id<0?id:s.b;
  if(state.alignment===13)return survey(s.a,b,s.nodes,s.legacyCurve);
  const old=survey(s.a,b,s.nodes,true);
  rememberEnds(old);
  const pins=(state.spurs||[]).filter(q=>q.parent===id).sort((a,b)=>a.at-b.at);
  const nodes=(s.nodes||[]).slice();
  for(const pin of pins.slice().reverse()){
    const {x,y,segment}=old.points[pin.at];
    if(!nodes.some(p=>distanceXY(p,{x,y})<.00001))nodes.splice(segment,0,{x,y})
  }
  const next=survey(s.a,b,nodes);
  const indices=pins.map(pin=>next.points.findIndex(p=>distanceXY(p,old.points[pin.at])<.00001));
  if(next.problem||indices.some((k,i)=>k<1||k<=indices[i-1])){
    s.legacyCurve=true;
    return old
  }
  s.nodes=nodes;
  pins.forEach((q,i)=>q.at=indices[i]);
  return next
}
