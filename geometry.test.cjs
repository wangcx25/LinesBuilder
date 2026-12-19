// Standalone geometry regression checks. No browser or npm packages required.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const scope=vm.createContext({
  ...Object.fromEntries(['abs','min','max','round'].map(k=>[k,Math[k]])),
  clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),sat:x=>Math.max(0,Math.min(1,x)),
  sceneIndex:(l,d)=>Math.max(0,l.points.findLastIndex(p=>p.len<=d)),
  surface:()=>({getContext:()=>({createImageData:()=>({})})}),
  terrain:()=>0,altitude:()=>30,OPTICAL:3680,terrainNames:Array(10),
  PX:100,PY:100,W:100,H:100,unit:.1,state:{axes:{}},towns:[{x:0,y:0},{x:84,y:33}]
});
for(const file of ['stations','alignment','landview','traffic','junctions','overhead','network','interchange','slopes','tunnels','infrastructure']){
  vm.runInContext(readFileSync(join(__dirname,file+'.js'),'utf8'),scope,{filename:file+'.js'})
}
const {towns,state,platformEnd,railwayCurve}=scope;
const distanceXY=vm.runInContext("distanceXY",scope);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' differs from '+b);
const [a,b]=towns;
for(let i=0;i<12;i++)for(let j=0;j<12;j++){
  state.axes={0:i*Math.PI/12,1:j*Math.PI/12};
  const start=platformEnd(0,[b]),end=platformEnd(1,[a]);
  const {points,problem}=railwayCurve([a,b],start,end);
  assert.equal(problem,'');
  let len=0;
  points.forEach((p,k)=>{
    if(k)len+=distanceXY(points[k-1],p)*.1;
    p.len=len
  });
  for(const d of [0,.6,.8,len-.8,len-.6,len]){
    const e=d<1?start:end;
    const h=scope.direction({points,len},d);
    near(Math.cos(h)*e.dx+Math.sin(h)*e.dy,d<1?1:-1)
  }
  for(const [origin,e,pts] of [[a,start,points],[b,end,points.slice().reverse()]]){
    let straight=0;
    for(const p of pts){
      if(distanceXY(origin,p)>8.000001)break;
      const x=p.x-origin.x,y=p.y-origin.y;
      near(x*e.dy-y*e.dx,0);
      straight=x*e.dx+y*e.dy
    }
    near(straight,8)
  }
  // Circumcircle through every consecutive triple, including arc transitions.
  for(let k=2;k<points.length;k++){
    const p=points[k-2],q=points[k-1],r=points[k];
    const area2=Math.abs((q.x-p.x)*(r.y-q.y)-(q.y-p.y)*(r.x-q.x));
    if(area2<1e-10)continue;
    const radius=distanceXY(p,q)*distanceXY(q,r)*distanceXY(r,p)/(2*area2);
    assert.ok(radius>=4-1e-6)
  }
}
state.axes={0:0,1:0};
const invalid=nodes=>railwayCurve([a,...nodes,b],platformEnd(0,nodes),platformEnd(1,nodes.slice().reverse())).problem;
assert.match(invalid([{x:5,y:2}]),/800/);
assert.match(invalid([{x:9,y:1},{x:9.05,y:.7}]),/400/);
const spacing=vm.runInContext('spacing',scope);
for(const fly of [true,false])for(const side of [-1,1]){
  const f={side,fly};
  const axis=scope.forkAxis;
  near(Math.abs(axis(f,0,0)-axis(f,0,1)),spacing);
  for(let d=0;d<1700;d+=10)for(const lane of [0,1])
    near(axis(f,d,lane)+axis({...f,side:-side},d,lane),-spacing)
}
// Record the projected wire origins without needing a canvas.
const axes=[];
scope.contactSpan=(p,q)=>axes.push([p.x,q.x]);
scope.yardAt=()=>({offset:0,home:{leads:[]}});
scope.contactGrid({x:42,s:2},{x:49,s:1},3,6,scope.yardAt(),null,false);
assert.deepEqual(axes,[[42,49],[42-2*spacing,49-spacing]]);
// A rotating spur must never create a route between two arms with
// insufficient angle. The driving events must lie on the map tangencies.
towns.push({name:'丙'});
const straight=(a,b,n,point)=>({a,b,len:n*.04,points:Array.from({length:n+1},
  (_,i)=>({...point(i),len:i*.04,t:0,h:30}))});
const parent=straight(0,1,200,i=>({x:(i-100)*.4,y:0}));
scope.tracks=[parent];
state.stations=[0,1,2];state.spurs=[{a:2,parent:0,at:100}];
scope.rememberEnds=()=>{};
const paths=vm.runInContext('rideList',scope);
for(let degrees=5;degrees<180;degrees++){
  const h=degrees*Math.PI/180;
  scope.restoreRail=()=>straight(2,-1,100,i=>({x:(100-i)*.4*Math.cos(h),y:(100-i)*.4*Math.sin(h)}));
  scope.rebuildNetwork();
  const layout=vm.runInContext('switches[0].layout',scope);
  for(const [i,link] of layout.links.entries()){
    if(link.angle<.72)assert.ok(!link.open);
    if(link.angle>.8)assert.ok(link.open);
    if(link.open)assert.ok(link.radius>=4);
    assert.equal(paths().some(l=>l.a===i&&l.b===2),link.open)
  }
  for(const route of paths()){
    for(let i=2;i<route.points.length;i++)
      assert.ok(scope.withinRadius(...route.points.slice(i-2,i+1)),degrees+'° below minimum radius');
    const forward=scope.turnoutEvents(route);
    const back=scope.turnoutEvents(scope.reverseJourney(route)).reverse();
    assert.equal(forward.length,paths().length-1);
    if(route.b===1&&forward.length===2)near(forward[1].d-forward[0].d,layout.spread);
    for(const [i,f] of forward.entries()){
      const p=scope.along(route,f.d);
      assert.ok(layout.links.some(l=>l.open&&[l.points[0],l.points.at(-1)].some(q=>distanceXY(p,q)<1e-6)));
      near(f.d+back[i].d,route.len);
      near(f.angle,back[i].angle);
      assert.equal(f.side,-back[i].side);assert.notEqual(f.forward,back[i].forward);
      assert.equal(f.fly,back[i].fly)
    }
  }
}
// The two bores have independent clearances and share a single survey span.
// Contact lines must track the moving centre of the opposite line.
const approach=straight(0,1,125,i=>({x:i*.4,y:0}));
for(const p of approach.points.slice(20,40))p.t=2;
const {tunnels}=scope.structures(approach,()=>0);
assert.equal(tunnels.length,1);
scope.trip={spans:tunnels};
const {a:start,b:end}=tunnels[0];
near(scope.trackGap(start-460),spacing);
assert.ok(scope.trackGap(start)>2*vm.runInContext('boreRadius+.74',scope));
for(let z=0;z<=460;z+=2){
  const gap=scope.trackGap(start-z);
  near(gap,scope.trackGap(end+z));
  assert.ok(gap>=scope.trackGap(start-z-1));
  axes.length=0;
  scope.contactGrid({x:0,s:1},{x:0,s:1},start-z,start-z+3,scope.yardAt(),null,false);
  near(axes[1][0],-gap);near(axes[1][1],-scope.trackGap(start-z+3))
}
// Interpolate independently across a model forest / tundra city boundary.
const size=220*220;
scope.cell=(x,y)=>Math.round(x)+100+220*(Math.round(y)+100);
scope.habitat=new Uint8Array(size);scope.land=new Uint8Array(size);
scope.coldField=new Uint8Array(size);scope.elevation=new Float32Array(size);
for(let y=-100;y<120;y++)for(let x=-100;x<120;x++){
  const k=scope.cell(x,y),frozen=x+y>=25;
  scope.elevation[k]=x<10?90:530;
  scope.habitat[k]=scope.land[k]=frozen?6:1;
  scope.coldField[k]=+frozen
}
for(const p of approach.points)p.h=scope.elevation[scope.cell(p.x,p.y)];
scope.trip={spans:[],neighborhoods:approach.points.map(()=>({id:0,level:.8})),styles:[{style:'fir'}]};
vm.runInContext(readFileSync(join(__dirname,'townscape.js'),'utf8'),scope);
const profile=scope.planRelief(approach);
assert.equal(profile[0][0].snow,0);
assert.equal(profile.at(-1)[1].snow,1);
assert.ok(profile.at(-1)[1].hill>.75&&profile[0][0].hill<.05);
assert.ok(profile.some(pair=>pair[1].snow-pair[0].snow>.3));
assert.ok(new Set(profile.map(pair=>pair[1].district.sun)).size>10);
for(let j=1;j<profile.length;j++)for(const side of [0,1])
  assert.ok(Math.abs(profile[j][side].snow-profile[j-1][side].snow)<.2);
// Selection affects graph traversal, not the feasibility of either curve.
scope.restoreRail=()=>straight(2,-1,100,i=>({x:0,y:(100-i)*.4}));
for(const mask of [1,2,3]){
  state.spurs[0].mask=mask;scope.rebuildNetwork();
  const layout=vm.runInContext('switches[0].layout',scope);
  assert.ok(paths().some(l=>l.a===0&&l.b===1));
  for(const [i,link] of layout.links.entries()){
    assert.ok(link.feasible);
    assert.equal(link.open,!!(mask&(1<<i)));
    assert.equal(paths().some(l=>l.a===i&&l.b===2),link.open)
  }
}
const {accumulateSnow,divergingOffset}=scope;
assert.ok(accumulateSnow(0,1,.1)<.01);
near(accumulateSnow(accumulateSnow(0,1,6),1,13),1-Math.exp(-1));
assert.ok(accumulateSnow(1,0,19)>.6);
for(const angle of [.15,.4,.7,1.1]){
  near(divergingOffset(0,angle,270),0);
  near(divergingOffset(281,angle,270)-divergingOffset(280,angle,270),Math.tan(angle));
  assert.ok(divergingOffset(180,angle,270)<divergingOffset(180,angle+.1,270))
}
scope.transferAt=(a,b)=>({reverse:b.reverse});
const segments=[0,1,2].map(i=>({...straight(i,i+1,50,j=>({x:i*20+j*.4,y:0})),lengths:[2],forks:[]}));
segments[2].forks.push({d:1,entry:.6,exit:1.4});
const [run]=scope.serviceRuns(segments,[1,2]);
near(run.len,6);near(run.via[1].d,4);near(run.forks[0].entry,4.6);
assert.equal(run.points.length,151);
segments[2].reverse=true;
assert.equal(scope.serviceRuns(segments,[1,2]).length,2);
console.log('Directional switches, through services, curve tangents and snow transitions passed.');
console.log('Twin bores, wire separation, climate gradients and hill relief passed.');
console.log('144 station orientations, 175 junction angles, paired rails and overhead wire offsets passed.');
