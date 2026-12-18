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
  PX:100,PY:100,W:100,H:100,unit:.1,state:{axes:{}},towns:[{x:0,y:0},{x:84,y:33}]
});
for(const file of ['stations','alignment','landview','traffic','junctions','overhead']){
  vm.runInContext(readFileSync(join(__dirname,file+'.js'),'utf8'),scope,{filename:file+'.js'})
}
const {towns,state,platformEnd,railwayCurve,loopAxis,forkAxis}=scope;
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
const [length,spacing]=vm.runInContext('[switchLength,spacing]',scope);
for(const side of [-1,1]){
  for(const d of [-length,length])near(loopAxis({side},d),side>0?0:-spacing);
  near(loopAxis({side},0),forkAxis({side},0));
  for(let d=-length;d<=length;d++)near(loopAxis({side},d)+loopAxis({side:-side},-d),-spacing)
}
// Record the projected wire origins without needing a canvas.
const axes=[];
scope.contactSpan=(p,q)=>axes.push([p.x,q.x]);
scope.yardAt=()=>({offset:0});
scope.contactGrid({x:42,s:2},{x:49,s:1},3,6,scope.yardAt(),null,false);
assert.deepEqual(axes,[[42,49],[42-2*spacing,49-spacing]]);
console.log('Station tangents, curve radii, turnout symmetry and overhead wire offsets passed.');
