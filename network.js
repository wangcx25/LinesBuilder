'use strict';
// Positive and zero ids identify towns. Negative ids identify unstaffed junctions.
// The original survey samples never move when an existing track is divided.
let spurs=[],switches=[],journeys=[],anchor=null;
const allRails=()=>spurs.length?tracks.concat(spurs):tracks;
const rideList=()=>spurs.length?journeys:tracks;
const endpoint=id=>id<0?(switches[~id]||{...anchor,name:'新建道岔'}):towns[id];
const pairKey=(a,b)=>min(a,b)+'/'+max(a,b);
const pathFor=(a,b)=>rideList().find(l=>l.a===a&&l.b===b||l.a===b&&l.b===a);
function reverseJourney(l){
  return {...l,a:l.b,b:l.a,points:l.points.slice().reverse().map(p=>({...p,len:l.len-p.len})),
    pieces:l.pieces.slice().reverse().map(e=>({...e,start:l.len-e.start-e.len,from:e.to,to:e.from})),
    forks:l.forks.slice().reverse().map(f=>({...f,d:l.len-f.d,side:-f.side,turn:-f.turn,forward:!f.forward,
      move:f.move==='汇入'?'转线':f.move==='转线'?'汇入':f.move}))}
}
function rebuildNetwork(){
  switches=[];spurs=[];journeys=[];
  if(!state.spurs?.length)return;
  const rails=tracks.slice(),stops=tracks.map(()=>[]);
  for(const [n,s] of state.spurs.entries()){
    const id=~n,k=s.parent<0?tracks.length+(~s.parent):s.parent;
    const p=rails[k].points[s.at];
    switches.push({...p,id,name:'道岔 '+String(n+1).padStart(2,'0'),parent:k,at:s.at,town:s.a});
    stops[k].push({id,at:s.at});
    s.order??=tracks.length+n+1;
    const line=restoreRail(s,id);rememberEnds(line);
    rails.push(line);spurs.push(line);stops.push([])
  }
  const graph=new Map();
  function add(a,b,rail,from,to){
    if(!graph.has(a))graph.set(a,[]);
    const pts=rails[rail].points;
    graph.get(a).push({a,b,rail,from,to,len:abs(pts[from].len-pts[to].len)})
  }
  rails.forEach((l,k)=>{
    const list=[{id:l.a,at:0},...stops[k].sort((x,y)=>x.at-y.at),{id:l.b,at:l.points.length-1}];
    for(let j=1;j<list.length;j++){
      const a=list[j-1],b=list[j];
      add(a.id,b.id,k,a.at,b.at);add(b.id,a.id,k,b.at,a.at)
    }
  });
  // Only switches may be traversed without a stop. Use the shortest route
  // between two stations, preferring the original direct line if present.
  const paths=new Map();
  for(const start of state.stations){
    const queue=[{id:start,len:0,path:[]}],visited=new Set();
    while(queue.length){
      queue.sort((a,b)=>b.len-a.len);
      const {id,len,path}=queue.pop();
      if(visited.has(id))continue;
      visited.add(id);
      if(id>=0&&id!==start){
        if(start<id)paths.set(pairKey(start,id),path);
        continue
      }
      for(const e of graph.get(id)||[])if(!visited.has(e.b))
        queue.push({id:e.b,len:len+e.len,path:[...path,e]})
    }
  }
  for(let k=0;k<tracks.length;k++){
    const l=tracks[k],path=[];
    let a=l.a,from=0;
    while(a!==l.b){
      const e=graph.get(a).find(e=>e.rail===k&&e.from===from&&e.to>from);
      path.push(e);a=e.b;from=e.to
    }
    paths.set(pairKey(l.a,l.b),path)
  }
  for(const path of paths.values()){
    let len=0;
    const points=[],pieces=[],forks=[],lengths=terrainNames.map(()=>0);
    for(const [i,e] of path.entries()){
      const pts=rails[e.rail].points,step=Math.sign(e.to-e.from);
      if(i){
        const prev=path[i-1],unused=graph.get(e.a).find(o=>!(o.rail===prev.rail&&o.to===prev.from)&&!(o.rail===e.rail&&o.to===e.to));
        const vector=o=>{
          const ps=rails[o.rail].points,a=ps[o.from],b=ps[o.from+Math.sign(o.to-o.from)*min(8,abs(o.to-o.from))];
          return Math.atan2(b.y-a.y,b.x-a.x)
        };
        const before=vector({...prev,from:prev.to,to:prev.from}),after=vector(e),other=vector(unused);
        const forward=Math.cos(other-after)>=Math.cos(other-before);
        const side=Math.sin(other-(forward?after:before+Math.PI))>0?1:-1;
        const home=switches[~e.a],line=rails[unused.rail];
        const dest=unused.to>unused.from?line.b:line.a;
        const turn=prev.rail===e.rail?0:Math.sign(Math.sin(after-before-Math.PI));
        forks.push({id:e.a,d:len,side,turn,forward,name:home.name,dest:endpoint(dest).name,
          move:e.rail===prev.rail?'直行':e.rail===home.parent?'汇入':'转线'})
      }
      pieces.push({...e,start:len});
      for(let j=e.from+(i?step:0);;j+=step){
        const p=pts[j],d=len+abs(p.len-pts[e.from].len);
        if(points.length)lengths[p.t]+=d-points.at(-1).len;
        points.push({...p,len:d});
        if(j===e.to)break
      }
      len+=e.len
    }
    journeys.push({a:path[0].a,b:path.at(-1).b,len,lengths,points,pieces,forks,nodes:[]})
  }
}
function snapRail(x,y){
  let best=12/scale,result;
  for(const [i,l] of allRails().entries())for(const [at,p] of l.points.entries()){
    const d=Math.hypot(x-p.x,y-p.y);
    if(d>=best)continue;
    best=d;result={...p,at,line:l,parent:i<tracks.length?i:~(i-tracks.length)}
  }
  return result
}
function switchProblem(a){
  if(towns.some(t=>Math.hypot(t.x-a.x,t.y-a.y)<max(17,6+t.pop*.5)))return '请在城镇外选择接轨位置';
  if(switches.some(t=>Math.hypot(t.x-a.x,t.y-a.y)<9))return '距已有道岔太近，请至少留出 900 米';
  if(a.line.points.some(p=>abs(p.len-a.len)<.21&&[2,3,9].includes(p.t)))return '桥隧附近无法接轨，请选择开阔陆地';
  return ''
}
function pickRail(a){
  const reason=switchProblem(a);
  if(reason){toast(reason);return}
  if(sel.length===1&&sel[0]>=0&&(sel[0]===a.line.a||sel[0]===a.line.b)){toast('请选择通向其他城镇的线路');return}
  anchor=a;route=null;undo=[];fold=false;
  if(sel.length===1&&sel[0]>=0)connectSpur(sel[0]);
  else{sel=[~switches.length];panel()}
}
function connectSpur(town){
  const a=anchor;
  if(town===a.line.a||town===a.line.b){toast('请选择这段铁路两端以外的城镇');return}
  sel=[town,~switches.length];route=survey(...sel);panel()
}
function branchProblem(l){
  if(l.b>=0)return '';
  const problem=switchProblem(anchor);if(problem)return problem;
  if(l.len<1||l.points.some(p=>l.len-p.len<.21&&[2,3,9].includes(p.t)))return '道岔前请预留 210 米陆地，可拖动黄线调整';
  const end=atRoute(l,max(0,l.len-.35)),line=anchor.line;
  const u=atRoute(line,anchor.len-.35),v=atRoute(line,anchor.len+.35);
  const angle=Math.atan2(v.y-u.y,v.x-u.x)-Math.atan2(end.y-anchor.y,end.x-anchor.x);
  if(abs(Math.sin(angle))<.13)return '接轨角度过小，请拖动黄线让支线与原线分开';
  return ''
}
function buildSpur(l){
  if(!anchor||l.problem||branchProblem(l)||state.cash<cost(l))return;
  const amount=cost(l),id=l.b;
  state.cash-=amount;
  if(!has(l.a))state.stations.push(l.a);
  rememberEnds(l);
  (state.spurs??=[]).push({a:l.a,parent:anchor.parent,at:anchor.at,nodes:l.nodes,order:allRails().length+1});
  rebuildNetwork();renderTracks();save();stats();setMode(0);
  const won=connected()===towns.length&&!state.won;
  if(won){state.won=true;save()}
  const routes=journeys.filter(j=>(j.a===l.a||j.b===l.a)&&j.forks.some(f=>f.id===id));
  soundscape.cue('built');
  dialog(won?'全线贯通！':'支线已接入', '<p>'+endpoint(id).name+' · 无站通过，按班次自动选路。</p>'+
    row('新增双线里程',km(l.len))+row('工程支出',money(amount))+row('剩余资金',money(state.cash))+
    routes.map(j=>row(towns[l.a].name+' → '+towns[j.a===l.a?j.b:j.a].name,km(j.len))).join('')+
    actions(btn('继续建设','continue'),btn('选择驾驶线路','trips',true)),false)
}
function switchMarker(c,x,y,n,focus=false){
  c.save();c.translate(x,y);c.fillStyle=focus?'#ffda6a':'#094a50';c.strokeStyle=focus?'#0e3838':'#fff2c9';
  c.lineWidth=1.6;c.beginPath();c.arc(0,0,n,0,7);c.fill();c.stroke();
  c.lineWidth=n*.22;c.lineCap='round';c.beginPath();c.moveTo(0,n*.56);c.lineTo(0,0);
  c.lineTo(-n*.46,-n*.47);c.moveTo(0,0);c.lineTo(n*.46,-n*.47);c.stroke();c.restore()
}

// A pending switch can move on its own physical rail only. Keep the survey
// sample index as the saved reference, even where another rail crosses it.
function overAnchor(x,y){
  return anchor&&!planning&&Math.hypot(x-anchor.x,y-anchor.y)*scale<=19
}
function slideAnchor(x,y){
  const {line,parent}=drag.pin;
  let distance=Infinity,at=anchor.at;
  for(let i=0;i<line.points.length;i++){
    const p=line.points[i],d=(x-p.x)**2+(y-p.y)**2;
    if(d<distance){at=i;distance=d}
  }
  if(at===anchor.at)return;
  anchor={...line.points[at],at,line,parent};
  drag.reason=switchProblem(anchor);
  if(!drag.reason)drag.lastValid=anchor;
  if(route)revise(route.nodes,false);else panel()
}
function finishSlide(d,cancel=false){
  if(cancel)anchor=d.pin;
  else{
    if(d.reason){anchor=d.lastValid;toast(d.reason+'，已回到可接轨位置')}
    if(anchor.at!==d.pin.at){
      undo.push({anchor:d.pin,nodes:route?.nodes||[]});soundscape.cue('survey')
    }
  }
  if(route)revise(route.nodes,false);else panel()
}
function anchorReadout(){
  return '<div class="anchorReadout">'+label(anchor.line)+'　'+anchor.len.toFixed(2)+' km 处</div>'
}
function anchorOverlay(){
  const x=anchor.x*scale+offsetX,y=anchor.y*scale+offsetY;
  const invalid=drag?.reason;
  ctx.save();ctx.lineCap='round';
  ctx.beginPath();
  for(let i=max(0,anchor.at-55);i<=min(anchor.line.points.length-1,anchor.at+55);i++){
    const p=anchor.line.points[i];ctx.lineTo(p.x*scale+offsetX,p.y*scale+offsetY)
  }
  ctx.strokeStyle=invalid?'#eb694c':'#85f0db';ctx.lineWidth=3.3;ctx.stroke();
  switchMarker(ctx,x,y,13,true);
  ctx.font='bold 12px "Microsoft YaHei",sans-serif';
  const text=invalid||('↔  '+anchor.len.toFixed(2)+' km · '+(drag?.pin&&route?money(cost(route)):'拖动选址'));
  const w=ctx.measureText(text).width+22,u=clamp(x-w/2,4,mw-w-4),v=y>62?y-49:y+20;
  ctx.fillStyle=invalid?'#9b3528':'#123a40';ctx.beginPath();ctx.roundRect(u,v,w,25,6);ctx.fill();
  ctx.strokeStyle=invalid?'#ffbb86':'#abeadb';ctx.lineWidth=1;ctx.stroke();
  ctx.fillStyle='#fff7dd';ctx.textAlign='center';ctx.fillText(text,u+w/2,v+17);
  ctx.restore()
}
