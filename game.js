'use strict';
const symbols={
 sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5 M21 10l-5 5',
 help:'M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2.2 M12 17v.2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 settings:'M10 2h4l.6 2.6 2.3 1.3 2.6-.7 2 3.4-1.9 1.9v3l1.9 1.9-2 3.4-2.6-.7-2.3 1.3L14 22h-4l-.6-2.6-2.3-1.3-2.6.7-2-3.4 1.9-1.9v-3L2.5 8.6l2-3.4 2.6.7 2.3-1.3z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
 center:'M12 2v4 M12 18v4 M2 12h4 M18 12h4 M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0 M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 arrow:'M5 9l7 7 7-7'
};
const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[k]+'"/></svg>';
const navNames=['线路勘探','建造车站','铺设铁路','模拟驾驶'],arts=['survey','station','rail','drive'];
const nav=$('nav'),map=$('#map'),info=$('#info'),modal=$('dialog');
nav.innerHTML=navNames.map((n,i)=>'<button title="'+n+'"><canvas data-art="'+arts[i]+'"></canvas>'+['勘探','建站','铺轨','驾驶'][i]+'</button>').join('');
$$('[data-art]').forEach(c=>icon(c,c.dataset.art));
for(let id of ['help','settings','center'])$('#'+id).innerHTML=svg(id);
$('#region span').innerHTML=svg('arrow');
const saveKey='linesbuilder.web.16',unit=.1;
function fresh(kind,seed=crypto.getRandomValues(new Uint32Array(1))[0],count=20,difficulty=1){
  return {gen:7,alignment:13,kind,seed,count,difficulty,services:[],serial:1,rate:20,cash:4200,stations:[],lines:[],trips:0,income:0,sound:true,won:false}}
let state=null,persistent=true;
try{let data=JSON.parse(localStorage.getItem(saveKey)??localStorage.getItem('linesbuilder.web.15')??localStorage.getItem('linesbuilder.web.14')??localStorage.getItem('linesbuilder.web.13')??localStorage.getItem('linesbuilder.web.12')??localStorage.getItem('linesbuilder.web.6')??localStorage.getItem('linesbuilder.web.5')??localStorage.getItem('linesbuilder.web.3'));if(data&&maps[data.kind]&&Number.isInteger(data.seed)&&Array.isArray(data.lines))state=data}catch{persistent=false}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(state));persistent=true}catch{persistent=false}}
let timer;
function toast(s){
  clearTimeout(timer);$('#toast').textContent=s;$('#toast').className='show';
  timer=setTimeout(()=>$('#toast').className='',2450)
}
const fmt=n=>n.toLocaleString('zh-CN'), money=n=>fmt(n)+' 万',km=n=>n.toFixed(1)+' km';
const has=i=>state.stations.includes(i),stationCost=i=>80+Math.ceil(towns[i].pop*5);
const existing=(a,b)=>state.lines.find(l=>l.a===a&&l.b===b||l.b===a&&l.a===b);
const label=l=>endpoint(l.a).name+' → '+endpoint(l.b).name;
let mode=0,sel=[],route=null,tracks=[],driving=false,zoom=1,cx=420,cy=224,scale,mw,mh;
let offsetX,offsetY,drag=null,markTime=0;
let undo=[],fold=false;
let planning=false,optionsForMap=[],plannedLines=[];
function markStops(){
  $$('.town').forEach((el,i)=>{
    el.classList.toggle('available',planning&&optionsForMap.includes(i));
    el.classList.toggle('included',planning&&draft.includes(i));
    el.classList.toggle('currentStop',planning&&draft.at(-1)===i)
  })
}
function survey(a,b,nodes=[],legacyCurve=false){
  // Evaluate both travel directions on one sampling grid, including cell boundaries.
  if(a>b){
    const line=survey(b,a,nodes.slice().reverse(),legacyCurve);
    line.points.reverse();
    for(const p of line.points){
      p.segment=nodes.length-p.segment;
      p.len=line.len-p.len
    }
    return {...line,a,b,nodes}
  }
  const keys=[endpoint(a),...nodes,endpoint(b)];
  const ends={};
  if(a>=0)ends[a]=platformEnd(a,keys.slice(1));
  if(b>=0)ends[b]=platformEnd(b,keys.slice(0,-1).reverse());
  const {points,problem,tightest}=legacyCurve?oldCurve(keys,ends[a],ends[b]):railwayCurve(keys,ends[a],ends[b]);
  return {a,b,nodes,ends,points,problem,...measureWork([points],tightest,true)}
}
const trackRates=[13,19,62,47,31,27,39,36,15,76];
function measureWork(parts,tightest,annotate=false){
  const lengths=terrainNames.map(()=>0);
  let len=0,price=0,peak=0;
  for(const points of parts){
    let last=-1;
    for(let i=0;i<points.length;i++){
      const p=points[i],prev=points[i-1];
      if(prev){
        const s=distanceXY(p,prev)*unit,t=terrain((p.x+prev.x)/2,(p.y+prev.y)/2);
        lengths[t]+=s;len+=s;
        price+=s*trackRates[t]+(last!==t&&[2,3,9].includes(t)?25:0);
        last=t
      }
      if(annotate){p.len=len;p.t=terrain(p.x,p.y);p.h=altitude(p.x,p.y)}
      peak=max(peak,p.h)
    }
  }
  return {lengths,len,tightest,peak,price:Math.ceil(price-1e-8)}
}
// Count the common approach once, then add each built connecting curve.
// Keep the original survey samples intact for saved switch indices.
function construction(l){
  if(l.b>=0)return l;
  const plan=proposedSwitch(l),links=plan.links.filter(c=>c.open);
  if(!links.length)return l;
  const end=max(...links.map(c=>c.end));
  return plan.work??=measureWork([l.points.slice(0,end+1),...links.map(c=>c.points)],
    min(l.tightest,...links.map(c=>c.radius)))
}
function oldCurve(keys,start,finish){
  const points=[],dist=distanceXY;
  // Piecewise cubic Hermite interpolation. Limit each tangent by the adjoining spans.
  for(let j=0;j<keys.length-1;j++){
    const A=keys[j],B=keys[j+1],L=keys[j-1]||A,R=keys[j+2]||B,d=dist(A,B);
    const steps=max(2,Math.ceil(2.5*d)),p=d/max(.01,d+dist(L,A)),q=d/max(.01,d+dist(B,R));
    for(let i=j?1:0;i<=steps;i++){
      const u=i/steps,v=1-u;
      const coord=k=>A[k]+u*u*(3-2*u)*(B[k]-A[k])+u*v*(v*p*(B[k]-L[k])-u*q*(R[k]-A[k]));
      points.push({x:clamp(coord('x'),-PX+2,W+PX-2),y:clamp(coord('y'),-PY+2,H+PY-2),segment:j})
    }
  }
  alignThroat(points,start,true);alignThroat(points,finish,false);
  return {points,problem:''}
}
function oriented(a,b){
  if(spurs.length){
    const path=pathFor(a,b);
    if(path)return path.a===a?path:reverseJourney(path)
  }
  let l=existing(a,b);
  return survey(a,b,l?(a===l.a?l.nodes:l.nodes.slice().reverse()):[],l?.legacyCurve)
}
const editable=()=>!planning&&route&&!pathFor(route.a,route.b);
function nearest(x,y){
  let best=Infinity,segment=0,idx=-1;
  for(let [i,p] of route.nodes.entries())if(Math.hypot(x-p.x,y-p.y)*scale<13)return {idx:i,hit:true};
  for(let p of route.points){
    let d=(x-p.x)**2+(y-p.y)**2;
    if(d<best){best=d;segment=p.segment}
  }
  return {idx,segment,hit:best*scale*scale<225}
}
function revise(nodes,record=true){
  if(record){undo.push({nodes:route.nodes,anchor});soundscape.cue('survey')}
  route=survey(...sel,nodes);panel()
}
function removeNode(i){revise(route.nodes.filter((_,k)=>k!==i))}

function atRoute(l,d){
  let a=0,b=l.points.length-1;
  while(b>a){let k=(a+b)>>1;if(l.points[k].len<d)a=k+1;else b=k}
  return l.points[a]
}
function connected(){
  let best=0;
  for(let i of state.stations){
    let group=new Set([i]);
    for(let t of group)for(let {a,b} of rideList()){if(t===a)group.add(b);if(t===b)group.add(a)}
    best=max(best,group.size)
  }
  return best
}
function stats(){
  $('#funds').innerHTML=fmt(state.cash)+' <small>万</small>';
  $('#distance').innerHTML=allRails().reduce((v,l)=>v+construction(l).len,0).toFixed(1)+' <small>km</small>';
  $('#stations').innerHTML=state.stations.length+' <small>/ '+towns.length+' 座</small>';
  $('#region b').textContent=regionName;
  $('#sound').innerHTML=svg(state.sound?'sound':'mute');$('#sound').title=state.sound?'关闭音效':'开启音效';
  $('#towns').innerHTML=towns.map(t=>'<button class="town" data-id="'+t.id+'"><span>'+(has(t.id)?'<i>站</i>':'')+t.name+'<small><canvas></canvas>'+t.pop.toFixed(1)+'万</small></span></button>').join('');
  $$('.town').forEach((el,i)=>{icon(el.querySelector('canvas'),'person');el.onclick=()=>choose(i)});
  position()
}
function position(){
  scale=max(mw/MW,mh/MH,min(mw/W,(mh-68)/(417*extent)))*zoom;
  cx=clamp(cx,mw/scale/2-PX,W+PX-mw/scale/2);
  cy=clamp(cy,mh/scale/2-PY,H+PY-mh/scale/2);
  offsetX=mw/2-cx*scale;offsetY=mh/2-cy*scale;
  const labels=[];
  $$('.town').forEach((el,i)=>{
    let t=towns[i],lift=(t.pop>7?17:14)*scale;
    if(sel.includes(i)&&!planning)lift=max(lift,34);
    const nearLine=editable()&&route.points.some((p,j)=>j%3===0&&abs(p.x-t.x)*scale<80&&
      (p.y-t.y)*scale<lift*.5&&(t.y-p.y)*scale<lift+48);
    el.classList.toggle('obstructing',!!nearLine&&!sel.includes(i));
    el.style.cssText='left:'+round(t.x*scale+offsetX)+'px;top:'+round(t.y*scale+offsetY+10*scale)+'px;--lift:'+round(lift+10*scale)+'px';
    el.style.pointerEvents=editable()||anchor&&!planning?'none':'auto';
    el.querySelector('span').style.pointerEvents=anchor&&!planning&&!route?'auto':'';
    el.classList.toggle('selected',sel.includes(i));
    el.classList.toggle('compact',scale<1.25);
    el.classList.remove('tight');
    const x=t.x*scale,y=t.y*scale-lift;
    for(const other of labels){
      if(abs(other.x-x)<(scale<1.25?100:131)&&abs(other.y-y)<33){
        el.classList.add('tight');other.el.classList.add('tight')
      }
    }
    labels.push({el,x,y});
    el.title=t.name+' · '+t.pop.toFixed(1)+' 万人 · 海拔 '+altitude(t.x,t.y)+' 米'
  });
  let k=scale>3?2:5;
  $('#scale span').textContent=k+' km';$('#scale b').style.width=k/unit*scale+'px';
  $('#plus').disabled=zoom>=3;$('#minus').disabled=zoom<=1;
}
function resize(){
  if(!world)return;
  mw=map.width=map.clientWidth;mh=map.height=map.clientHeight;position()
}
function resetCamera(){zoom=1;cx=W/2;cy=224*extent;resize()}
function magnify(f,x=mw/2,y=mh/2){
  let old=scale;zoom=clamp(zoom*f,1,3);position();
  cx+=(x-mw/2)*(1/old-1/scale);cy+=(y-mh/2)*(1/old-1/scale);
  if(zoom===1)resetCamera();else position()
}
$('#plus').onclick=()=>magnify(1.35);$('#minus').onclick=()=>magnify(1/1.35);$('#center').onclick=resetCamera;
map.onwheel=e=>{e.preventDefault();magnify(e.deltaY>0?1/1.15:1.15,e.offsetX,e.offsetY)};
const probe=document.createElement('div');
probe.id='probe';probe.hidden=true;map.parentElement.append(probe);
const loc=e=>({x:clamp((e.offsetX-offsetX)/scale,-PX+3,W+PX-3),y:clamp((e.offsetY-offsetY)/scale,-PY+3,H+PY-3)});
map.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  const {x,y}=loc(e),n=editable()&&nearest(x,y);
  drag={x:e.offsetX,y:e.offsetY,cx,cy};
  if(overAnchor(x,y)){drag.pin=drag.lastValid=anchor}
  else if(n?.hit){drag.node=n.idx<0?n.segment:n.idx;drag.add=n.idx<0;drag.before=route.nodes}
  map.setPointerCapture(e.pointerId)
};
map.oncontextmenu=e=>{
  if(!editable())return;
  e.preventDefault();let {x,y}=loc(e),n=nearest(x,y);if(n.idx>=0)removeNode(n.idx)
};
map.onpointerleave=()=>probe.hidden=true;
map.onpointermove=e=>{
  if(!e.isPrimary)return;
  const {x,y}=loc(e);
  if(drag){
    drag.moved ||= Math.hypot(drag.x-e.offsetX,drag.y-e.offsetY)>3;
    if(drag.moved&&drag.pin)slideAnchor(x,y);
    else if(drag.moved&&drag.before){
      let nodes=drag.before.slice();nodes.splice(drag.node,drag.add?0:1,{x,y});revise(nodes,false)
    }else if(drag.moved){
      cx=drag.cx+(drag.x-e.offsetX)/scale;cy=drag.cy+(drag.y-e.offsetY)/scale;position()
    }
  }
  const junction=!drag&&!planning&&!editable()&&hitSwitch(x,y);
  const rail=!drag&&!planning&&!editable()&&(mode===0||mode===2)&&snapRail(x,y);
  map.style.cursor=drag?'grabbing':junction?'pointer':overAnchor(x,y)?'grab':editable()&&nearest(x,y).hit?'move':rail?'crosshair':'grab';
  probe.hidden=!!drag||!!overAnchor(x,y)||e.pointerType!=='mouse'||mode!==0||mw<940;
  if(!probe.hidden)probe.textContent=junction?junction.name+' · 点击查看互通方向':rail?(switchProblem(rail)||'点击设置无站三叉点'):isIce(x,y)?'冰封水域 · 需架桥':['平原','林地','山地','水域','丘陵','沙漠','冻土','湿地','草原','海洋'][terrain(x,y)]+' · 海拔 '+altitude(x,y)+' 米'
};
map.onpointercancel=()=>{const d=drag;drag=null;if(d?.pin)finishSlide(d,true);else if(d?.before)revise(d.before,false)};
map.onpointerup=e=>{
  if(!drag||!e.isPrimary)return;
  const d=drag;drag=null;
  if(d.pin){if(d.moved)finishSlide(d);return}
  if(d.moved){
    if(d.before){undo.push({nodes:d.before,anchor});soundscape.cue('survey');panel()}
    return
  }
  let {x,y}=loc(e);
  if(editable()){
    if(d.before&&!d.add){removeNode(d.node);return}
    let nodes=route.nodes.slice();nodes.splice(nearest(x,y).segment,0,{x,y});revise(nodes)
  }else{
    const junction=!planning&&hitSwitch(x,y);
    if(junction){inspectSwitch(junction);return}
    const hit=!planning&&(mode===0||mode===2)&&snapRail(x,y);
    if(hit&&!towns.some(t=>Math.hypot(t.x-x,t.y-y)<16)){pickRail(hit);return}
    let t=towns.find(t=>Math.hypot(t.x-x,t.y-y)<21);
    if(t)choose(t.id);else if(!planning&&sel.length)setMode(mode)
  }
};

function drawTrack(l,preview){
  let {points:pts}=l;
  const cut=preview&&l.b<0?l.len-proposedSwitch(l).cut:l.drawUntil;
  if(cut!=null&&cut>0)pts=pts.filter(p=>p.len<=cut+1e-7);
  let path=(color,width,dash=[])=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
    for(const p of pts)ctx.lineTo(p.x,p.y);
    ctx.stroke()
  };
  if(preview){
    const weight=min(1,2/scale);
    path('#402d28',5*weight);path(l.problem?'#ff7557':'#ffcb37',3*weight,[6*weight,3*weight]);ctx.setLineDash([]);
    for(let p of l.nodes){
      ctx.beginPath();ctx.arc(p.x,p.y,7/scale,0,Math.PI*2);ctx.fillStyle=white;ctx.fill();ctx.lineWidth=2/scale;ctx.strokeStyle=ink;ctx.stroke()
    }
  }else{
    // Draw wider decks over each river crossing before laying sleepers.
    for(let p of pts)if(p.t===3||p.t===9)oval(p.x,p.y,7,7,'#653c36');
    for(let p of pts)if(p.t===3||p.t===9)oval(p.x,p.y,6,6,'#e28a50');
    path('#9c815b',7);path('#503932',9,[1.6,2.4]);path('#26323d',5);path('#c6c8b7',3.6);path('#4b4542',2);
    // Exaggerate separation at map scale, retaining the surveyed centreline.
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    for(let i=0;i<pts.length;){
      if(pts[i].t!==2){i++;continue}
      const first=i;
      while(i<pts.length&&pts[i].t===2)i++;
      const end=min(i,pts.length-1);
      for(let side of [-1,1]){
        const mouths=[];
        ctx.beginPath();
        for(let k=first;k<=end;k++){
          const p=pts[k],h=azimuth(pts[max(0,k-1)],pts[min(pts.length-1,k+1)]);
          const x=p.x-side*2.15*Math.sin(h),y=p.y+side*2.15*Math.cos(h);
          ctx.lineTo(x,y);
          if(k===first||k===end)mouths.push({x,y})
        }
        ctx.lineWidth=3.7;ctx.strokeStyle='#303237';ctx.stroke();
        ctx.lineWidth=1;ctx.strokeStyle='#959ea0';ctx.setLineDash([2,2]);ctx.stroke();ctx.setLineDash([]);
        for(const {x,y} of mouths){
          ctx.beginPath();ctx.arc(x,y,1.88,0,Math.PI*2);
          ctx.fillStyle='#181d22';ctx.fill();ctx.lineWidth=.82;ctx.strokeStyle='#e0d5bc';ctx.stroke()
        }
      }
    }
    ctx.restore()
  }
}
let trackLayer;
function renderTracks(){
  if(!tracks.length){trackLayer=null;return}
  trackLayer=surface(MW*2,MH*2);
  let old=ctx;
  use(trackLayer);ctx.scale(2,2);ctx.translate(PX,PY);
  for(let l of allRails())drawTrack(l,false);
  ctx=old
}
function mapFrame(time){
  requestAnimationFrame(mapFrame);
  if(!world||driving||time-markTime<(tracks.length?33:80)&&!drag)return;
  markTime=time;
  use(map);ctx.setTransform(scale,0,0,scale,offsetX,offsetY);
  ctx.imageSmoothingEnabled=true;ctx.drawImage(world,-PX,-PY,MW,MH);
  for(let [x,y,k] of glints)if(Math.sin(time*.003+k)>.9)box(x,y,2,1,'#c7f7f0a6');
  if(trackLayer)ctx.drawImage(trackLayer,-PX,-PY,MW,MH);
  if(planning){
    for(const l of plannedLines){
      ctx.beginPath();for(const p of l.points)ctx.lineTo(p.x,p.y);
      ctx.strokeStyle='#123d40';ctx.lineWidth=7/scale;ctx.stroke();
      ctx.strokeStyle='#ffcb40';ctx.lineWidth=4/scale;ctx.stroke()
    }
  }else if(route&&!pathFor(route.a,route.b))drawTrack(route,true);
  for(let [i,l] of allRails().entries()){
    let f=(time*.000038+i*.2)%2;
    for(let j=2;j>=0;j--){
      let p=atRoute(l,clamp((1-abs(1-f))*(l.drawUntil??l.len)+(f>1?1:-1)*j,0,(l.drawUntil??l.len)));
      if(switches.some(s=>distanceXY(p,s)<max(20/scale,12)))continue;
      frame(p.x-4,p.y-4,9,7,j?'#ffd161':'#e04429');box(p.x-3,p.y-3,7,2,white)
    }
  }
  ctx.setTransform(1,0,0,1,0,0);
  for(const t of towns){
    const focus=!planning&&sel.includes(t.id);
    if(!has(t.id)&&!focus)continue;
    stationMark(ctx,t.x*scale+offsetX,t.y*scale+offsetY,max(focus?12:10,stationHalf*scale),axisFor(t.id),focus,route?.ends?.[t.id]?.sign)
  }
  const X=x=>x*scale+offsetX,Y=y=>y*scale+offsetY;
  for(const a of switches)traceJunction(ctx,a,X,Y);
  if(anchor&&!planning)anchorOverlay()
}
window.addEventListener('resize',resize);
const row=(a,b,c='')=>'<div class="row '+c+'"><span>'+a+'</span><b>'+b+'</b></div>';
const btn=(text,id,primary=false,disabled=false)=>'<button class="action '+(primary?'primary':'')+'" data-action="'+id+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
const actions=(...a)=>'<div class="actions">'+a.join('')+'</div>';
const closeButton='<button class="close" data-action="close" aria-label="关闭">×</button>';
function guide(title,body){
  info.classList.add('guide');
  info.innerHTML='<canvas id="avatar"></canvas><div><h3>'+title+'</h3><p>'+body+'</p></div>';
  portrait($('#avatar'))
}
function setMode(i){
  probe.hidden=true;anchor=null;pendingAxes={};mode=i;sel=[];route=null;undo=[];fold=false;drag=null;panel()
}
function choose(i){
  if(planning){
    if(optionsForMap.includes(i)){draft.push(i);editor()}
    else toast(draft.length?'请选择与上站直接通车的车站':'请选择已通车的车站');
    return
  }
  if(!anchor)undo=[];
  fold=false;
  if(mode===3){
    if(!rideList().some(l=>l.a===i||l.b===i)){toast('该城镇还未通车');return}
    return trips(i)
  }
  if(anchor&&sel.length===1){connectSpur(i);return}
  anchor=null;
  if(mode===1){pendingAxes={};sel=[i];route=null}
  else if(sel.length!==1){pendingAxes={};sel=[i];route=null}
  else if(sel[0]===i){sel=[]}
  else{
    sel.push(i);route=oriented(...sel)
  }
  panel()
}
function cost(l){return construction(l).price+[l.a,l.b].reduce((s,i)=>s+(i<0?25:has(i)?0:stationCost(i)),0)}
function panel(){
  position();$$('nav button').forEach((b,i)=>b.classList.toggle('active',i===mode));
  info.classList.remove('guide');
  if(!sel.length){
    let hints=[
      ['线路勘探',mw<600?'拖动地图，点击城镇选择起点。':'点击地图上的城镇，选择铁路起点。'],
      ['建造车站','点击城镇查看人口、建站费用和车站状态。'],
      ['铺设铁路','依次选择起点和终点，查看工程报价。'],
      ['模拟驾驶','先建成一条线路，就能驾驶列车赚取票款。']
    ];
    if(mode===3&&tracks.length){
      info.innerHTML='<h3>模拟驾驶</h3><p>选择已通车的城镇，或查看全部线路。</p>'+actions(btn('选择驾驶线路','trips',true));return
    }
    if(tracks.length&&(mode===0||mode===2))return guide('勘探与接轨','选城镇建设新线，或点郊外已有铁轨接出无站支线。');
    return guide(...hints[mode])
  }
  let [a,b]=sel,t=endpoint(a);
  if(a<0){
    info.innerHTML=closeButton+'<h3>设置三叉点</h3>'+anchorReadout()+row('道岔工程 · 不设站','25 万')+'<p class="note">拖动黄色 Y 沿原线调整，点另一座城镇接出支线。</p>'+(undo.length?actions(btn('撤销移动','undo')):'');return
  }

  if(!route){
    info.innerHTML=closeButton+'<h3>'+t.name+'</h3><p>人口 '+t.pop.toFixed(1)+' 万人 · 海拔 '+altitude(t.x,t.y)+' 米 · '+(has(a)?(stationSize(a).degree+' 条接入线 · '+stationSize(a).count+' 个站台'):'尚无车站')+'</p>'+
    (has(a)?endsInfo(a):mode===1?axisEditor(a)+'<p class="note">默认朝向最近城镇，每次旋转 15°，建站后固定。</p>':'')+
    (mode===1?(has(a)?actions(btn('从此处勘探','from',true)):row('车站造价',money(stationCost(a)))+actions(btn('建造车站','station',true,stationCost(a)>state.cash))+(stationCost(a)>state.cash?'<p>资金不足</p>':'')):'<p class="note">已选起点，请点击另一座城镇'+(tracks.length?'，或点郊外铁轨设置三叉点':'')+'。</p>');
    return
  }
  if(pathFor(a,b)){
    info.innerHTML=closeButton+'<h3>'+label(route)+'</h3><p>双线通车 · '+km(route.len)+' · 限时 '+clockText(scheduled(route))+'</p>'+accessSummary(route)+actions(btn('模拟驾驶','go',true));return
  }
  let l=route,problem=l.problem||branchProblem(l),work=construction(l),total=cost(l),n=total-work.price-(b<0?25:0),peak=work.peak;
  let types=work.lengths.map((d,i)=>d>.001?'<span>'+(i===2?'双洞隧道':terrainNames[i])+' '+d.toFixed(1)+'</span>':'').join('');
  if(fold){
    info.innerHTML=closeButton+'<h3>'+label(l)+'</h3><p>'+km(work.len)+' · '+money(total)+'</p>'+actions(btn('展开报价','fold',true));return
  }
  info.innerHTML=closeButton+'<h3>'+label(l)+'</h3><p>'+(b<0?'新增双线 ':'全程 ')+km(work.len)+' · 最高海拔 '+peak+' 米</p><canvas id="profile"></canvas><div class="parts">'+types+'<span>单位 km</span></div>'+
    axisEditor(a)+(b>=0?axisEditor(b):anchorReadout()+junctionText(proposedSwitch(l),true))+
    row('铺轨及桥隧',money(work.price))+(b<0?row('无站三叉点','25 万'):'')+row('新建车站 × '+[a,b].filter(i=>i>=0&&!has(i)).length,money(n))+
    row('工程总价',money(total),'total')+
    '<p class="note">'+(l.problem?'':(isFinite(work.tightest)?'最小曲线半径 '+Math.floor(work.tightest*100)+' 米':'全线直行')+' · 站端直轨 200 米<br>')+'拖黄线加点。'+(b<0?'拖动黄圈选址，点击已建道岔查看互通方向。':!has(a)||!has(b)?'箭头旋转站场，每次 15°。':'')+'</p>'+
    (problem?'<p class="note">'+problem+'</p>':'')+(total>state.cash?'<p>资金不足，还差 '+money(total-state.cash)+'</p>':'')+
    actions(btn('撤销','undo',false,!undo.length&&!drag?.before),btn('恢复直线','straight',false,!l.nodes.length),btn('收起','fold'))+
    actions(btn(b<0?'建设支线':n?'建站并铺轨':'确认铺轨','build',true,total>state.cash||problem));
  let old=ctx,c=$('#profile');c.width=300;c.height=48;use(c);
  for(let x=0;x<300;x++){
    let p=atRoute(l,x/300*l.len),h=4+round(42*p.h/max(peak,100));
    box(x,48-h,1,h,['#accf57','#448947','#847668','#489dcc','#c99741','#e0a050','#99c1da','#318781','#9fbe45','#1a708f'][p.t]);box(x,48-h,1,2,'#526047')
  }
  ctx=old
}
function initialize(){
  createWorld(state.seed,state.kind,state.count,state.difficulty,state.gen??4);
  pendingAxes={};anchor=null;refreshRails();
  $('#towns').replaceChildren();
  renderTracks();resetCamera();stats();setMode(0);save()
}
$$('nav button').forEach((b,i)=>b.onclick=()=>{
  if(i===2&&sel.length){mode=2;panel()}
  else {setMode(i);if(i===3&&tracks.length)trips()}
});
requestAnimationFrame(mapFrame);
function stopPlanning(){
  if(!planning)return;
  planning=false;plannedLines=[];optionsForMap=[];
  document.body.classList.remove('planning');markStops();position()
}
function dialog(title,html,canClose=true,plan=false){
  modal.classList.toggle('timetable',title==='班次与驾驶');
  const keep=modal.open&&planning===plan&&modal.querySelector('h2')?.textContent===title;
  if(!keep){resetWindow(modal);modal.scrollTop=0}
  if(plan!==planning){
    modal.close();
    if(plan){planning=true;document.body.classList.add('planning');position()}
    else stopPlanning()
  }
  $('#dialogBody').innerHTML=(canClose?closeButton:'')+'<h2 title="拖动窗口 · 双击复位">'+title+'</h2>'+html;
  if(!modal.open){if(plan)modal.show();else modal.showModal()}
  if(keep)fitWindow(modal)
}
modal.addEventListener('close',()=>{if(!modal.open)stopPlanning()});
let draft=[],draftPass=[],editing=-1,draftName='';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const itinerary=(ids,pass=[])=>ids.map((i,k)=>towns[i].name+(pass.includes(k)?'（通过）':'')).join(' → ');
const validStops=ids=>ids.slice(1).every((n,i)=>pathFor(ids[i],n));
function legsOf(ids){return validStops(ids)?ids.slice(1).map((n,i)=>oriented(ids[i],n)):[]}
const lengthOf=legs=>legs.reduce((s,l)=>s+l.len,0);
// Time budget is in simulated seconds, regardless of the selected playback rate.
const scheduled=l=>Math.ceil(l.len*45+105);
function clockText(seconds){
  const t=Math.ceil(seconds);
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
function trips(i){
  const list=state.services.map(({ids,name,pass=[]},k)=>
    '<section class="service"><b>'+esc(name)+' · 停 '+(ids.length-pass.length)+' 站</b><p>'+itinerary(ids,pass)+'</p>'+
      (validStops(ids)?'':'<p>道岔方向不通，请编辑停站顺序</p>')+
      actions(btn('编辑','change-'+k),btn('反向','service-'+k+'-1',false,!validStops(ids)),btn('出发','service-'+k,true,!validStops(ids)))+'</section>').join('');
  let options=rideList().map((l,k)=>{
    if(i!=null&&l.a!==i&&l.b!==i)return '';
    let rev=l.b===i;
    return '<div class="row"><span>'+label(rev?{a:l.b,b:l.a}:l)+(l.forks?.length?' · 经 '+l.forks.length+' 处道岔':'')+'<br>'+km(l.len)+' · '+money(fare(l))+'<br><small>限时 '+clockText(scheduled(l))+' · 热度 '+popularity(l)+'% · 候车 '+passengers(rev?l.b:l.a,l)+' 人</small></span>'+btn('出发','run-'+k+'-'+Number(rev),true)+'</div>'
  });
  dialog('班次与驾驶',actions(btn('＋ 设计多站班次','design',true,!tracks.length))+
    (tracks.length?list+'<h3>单段驾驶</h3>'+options.join(''):'<p>请先建成铁路。至少有两段铁路共用车站时，就能开行跨越三座城镇的班次。</p>'));
}
function design(k=-1){
  draftPass=state.services[k]?.pass?.slice()||[];
  editing=k;draft=state.services[k]?.ids.slice()||[];draftName=state.services[k]?.name||'客运 '+String(state.serial).padStart(3,'0');
  editor()
}
function editor(){
  const last=draft.at(-1),segments=legsOf(draft);
  draftPass=draftPass.filter(k=>k>0&&k<segments.length&&!transferAt(segments[k-1],segments[k]).reverse);
  const legs=serviceRuns(segments,draftPass);
  const available=state.stations.filter(i=>last==null?rideList().some(l=>l.a===i||l.b===i):pathFor(i,last));
  const chips=available.map(i=>btn(towns[i].name,'append-'+i)).join('');
  dialog('设计班次','<input id="serviceName" aria-label="班次名称" maxlength="20" value="'+esc(draftName)+'">'+
    '<section class="service">'+(draft.length?itinerary(draft,draftPass):'请选择始发站')+
    '<p>停车 '+(draft.length-draftPass.length)+' 站 · '+km(lengthOf(legs))+' · 预计票款 '+money(legs.reduce((s,l)=>s+fare(l),0))+'</p>'+(legs.length?'<small>各段限时　'+legs.map(l=>clockText(scheduled(l))).join(' / ')+'</small>':'')+'</section>'+
    (validStops(draft)?transferList(segments,draftPass):'<p>存在不通的道岔方向，请撤销末站并重新选站。</p>')+'<p>'+(draft.length?'点击地图或下方站名添加下一站，可折返':'可直接点地图上的绿色站名，或从下方选择')+'</p><div class="chips">'+chips+'</div>'+
    actions(btn('撤销末站','popstop',false,!draft.length),btn('反转站序','reverse',false,draft.length<2),btn('清空','clearStops'))+
    actions(btn('返回','trips'),btn('保存','store',false,draft.length<2||!validStops(draft)),btn('保存并发车','dispatch',true,draft.length<2||!validStops(draft)))+
    (editing>=0?'<p><button class="danger" data-action="deleteService">删除本班次</button></p>':''),true,true);
  optionsForMap=available;plannedLines=legs;markStops();
  $('#serviceName').oninput=e=>draftName=e.target.value
}
function storeService(start){
  if(draft.length<2||!draft.slice(1).every((n,i)=>pathFor(draft[i],n)))return;
  const name=draftName.trim()||'客运 '+state.serial;
  const entry={name,ids:draft.slice(),pass:draftPass.slice()};
  if(editing>=0)state.services[editing]=entry;else {state.services.push(entry);state.serial++}
  save();soundscape.cue('store');if(start){modal.close();stopPlanning();beginDrive(serviceRuns(legsOf(entry.ids),entry.pass),name)}else trips()
}
$('#schedule').onclick=()=>trips();

const popularity=l=>min(100,12+round(1.55*Math.sqrt(towns[l.a].pop*towns[l.b].pop))+8*(existing(l.a,l.b)?.runs||state.branchRuns?.[pairKey(l.a,l.b)]||0));
const passengers=(id,l)=>round(3+towns[id].pop*1.6+popularity(l)*.31);
const fare=l=>Math.round(65+l.len*3.3+Math.sqrt(towns[l.a].pop*towns[l.b].pop)*7);
function construct(){
  let l=route;
  if(!l||pathFor(l.a,l.b)||l.problem||state.cash<cost(l))return;
  if(l.b<0){buildSpur(l);return}
  let amount=cost(l);
  state.cash-=amount;
  for(let i of sel)if(!has(i))state.stations.push(i);
  rememberEnds(l);state.lines.push({a:l.a,b:l.b,nodes:l.nodes,order:allRails().length+1});tracks.push(l);
  rebuildNetwork();renderTracks();
  let won=connected()===towns.length&&!state.won;if(won)state.won=true;
  save();stats();soundscape.cue('built');panel();
  dialog(won?'全线贯通！':'线路已通车', '<p>'+label(l)+(won?' 开通了，全部城镇已连为一体！你可以继续运营和扩建。':'')+'</p>'+
    row('双线里程',km(l.len))+row('区间限时',clockText(scheduled(l)))+row('工程支出',money(amount))+row('剩余资金',money(state.cash))+row('预计单程收入',money(fare(l)))+
    actions(btn('继续建设','continue'),btn('模拟驾驶','go',true)),false)
}
function buildStation(){
  let i=sel[0],price=stationCost(i);
  if(has(i)||price>state.cash)return;
  state.axes[i]=axisFor(i);state.cash-=price;state.stations.push(i);save();stats();panel();soundscape.cue("station");toast(towns[i].name+'站已建成，花费 '+money(price))
}
function overview(){
  dialog(regionName,'<p>建设目标 · 将全部 '+towns.length+' 座城镇连成一个铁路网。</p>'+
    row('地形类型',maps[state.kind]+' · '+difficulties[state.difficulty])+row('地图范围',km(W*unit)+' × '+km(H*unit))+row('地图种子',state.seed)+row('最大连通城镇数',connected()+' / '+towns.length)+row('通车线路',allRails().length+' 条')+row('无站三叉点',switches.length+' 处')+row('完成客运',state.trips+' 趟')+row('累计票款',money(state.income))+
    actions(btn('创建新关卡','new'),btn('返回地图','close',true)))
}
let creating=false,starting=!state;
const difficulties=['舒缓','标准','险峻'];
function newGame(){
  modal.classList.add('setup');
  dialog('创建新关卡','<div id="landmark"><span>山河铁道</span><small>LINES BUILDER　/　05</small></div>'+
    '<label class="field">地貌<select id="kind">'+maps.map((n,i)=>'<option value="'+i+'" '+(i===state?.kind?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
    '<label class="field">城镇数量 <output id="amount"></output><input type="range" id="count" min="8" max="30" value="'+(state?.count||20)+'"></label>'+
    '<label class="field">地形难度<select id="difficulty">'+difficulties.map((n,i)=>'<option value="'+i+'" '+(i===(state?.difficulty??1)?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
    '<p id="mapSize"></p><p class="note" id="levelHint"></p><p>初始资金 4,200 万。每次开局都会随机生成新地图。'+(starting?'':'确认后将替换本局存档。')+'</p>'+
    actions(...(starting?[]:[btn('取消','close')]),btn(starting?'生成地图':'替换存档并开始','generate',true)),!starting);
  let update=()=>{
    $('#amount').textContent=$('#count').value+' 座';
    const {width,height}=mapSize(+$('#count').value);
    $('#mapSize').textContent='地图范围　'+km(width*unit)+' × '+km(height*unit);
    $('#levelHint').textContent=['地势较低，河面较窄，适合熟悉建造。','山地与河谷交错，需要比较不同走向。','山岭更高、河面更宽，长隧道与大桥较多。'][+$('#difficulty').value]
  };
  $('#count').oninput=$('#difficulty').onchange=update;update()
}
function generate(){
  if(creating)return;
  creating=true;
  const next=fresh(+$('#kind').value,undefined,+$('#count').value,+$('#difficulty').value);
  next.scenic=state?.scenic??false;next.music=state?.music??55;next.effects=state?.effects??75;
  next.sound=state?.sound??true;next.rate=state?.rate||20;
  if(state?.seed===next.seed)next.seed=(next.seed+1)>>>0;
  $('#dialogBody').innerHTML='<h2>正在生成地图…</h2><p>计算海拔、河道和城镇位置</p>';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    state=next;initialize();modal.close();starting=creating=false;
    modal.classList.remove('setup');document.body.classList.remove('welcome')
  }))
}

function mixers(){
  return [['music','地图音乐',55],['effects','行车与操作音效',75]].map(([key,title,value])=>
    '<label class="row mixer">'+title+'<input type="range" min="0" max="100" data-volume="'+key+'" value="'+(state[key]??value)+'"><output>'+(state[key]??value)+'%</output></label>').join('')
}
modal.addEventListener('input',e=>{
  const key=e.target.dataset.volume;
  if(!key)return;
  state[key]=+e.target.value;e.target.nextElementSibling.value=state[key]+'%';
  soundscape.update();save()
});
function settings(){
  dialog('游戏设置',row('本地存档',persistent?'自动保存':'浏览器限制，仅本次有效')+
    '<div class="row">声音总开关'+btn(state.sound?'已开启':'已关闭','audio')+'</div>'+mixers()+
    '<p class="note">进度保存在当前浏览器中，请使用同一文件路径和浏览器继续游戏。</p>'+
    actions(btn('新关卡','new'),btn('返回游戏','close',true)))
}
function toggleSound(){
  state.sound=!state.sound;save();$('#sound').innerHTML=svg(state.sound?'sound':'mute');
  $('#sound').title=state.sound?'关闭音效':'开启音效';soundscape.update();if(state.sound)soundscape.cue('town')
}
$('#sound').onclick=toggleSound;$('#settings').onclick=settings;$('#region').onclick=overview;
$('#help').onclick=()=>dialog('站长手册',
  '<p><b>目标</b>　用有限经费连通全部 '+towns.length+' 座城镇。点击左上角地图名可查看进度。拖动地图平移，滚轮缩放。</p>'+
  '<p><b>勘探</b>　依次点选两座城镇，免费查看地形和报价。拖动黄线添加任意多个途经点，拖动圆点修改走向，点击圆点删除。收起报价并拖动空白地图可调整视野，可以避开昂贵的山地和河流。</p>'+
  '<p><b>无站三叉点</b>　勘探或铺轨时，点击郊外已有铁路，再选另一座城镇。拖动黄圈沿线选址，点击方向按钮选择要修建的联络线，至少选一侧，既有主线始终直通。灰叉表示未选建，夹角过小或净空不足的方向无法选建。每侧最多预留 1.05 公里，转弯半径至少 400 米。接轨另需 25 万，避开城镇、桥梁和隧道。点击已建道岔查看互通方向，青线可通，红叉禁止直接转线。按 V 观景，留意双线分岔和汇合。</p>'+
  '<p><b>建设</b>　可先建站，再铺轨，也可在勘探后一起施工。已有车站可复用。每公里平原 13 万，草原 15 万，林地 19 万，丘陵 31 万，沙漠 27 万，冻土 39 万，湿地 36 万，双洞隧道合计 62 万，桥梁 47 万，跨海桥 76 万。每段桥隧另收 25 万，双洞按一段计算。</p>'+
  '<p><b>班次</b>　拖动标题可移动窗口，双击标题复位。点击「班次」设计行程，可直接点地图上的绿色站名，点击中途站的「停靠」可切换为「通过不停」，换端站必须停车。保存后可正向或反向驾驶。运行中可切换时间倍率。</p>'+
  '<p><b>驾驶</b>　选一条通车线路，按住 ↑ 加速、↓ 减速。到站停车可收取票款，人口和里程影响收益。天气根据沿途地形逐渐变化，换区间时延续。多次运营提高线路热度，站台客流随人口与热度变化。也可开启自动驾驶。资金不足时可重复运营。</p>'+
  '<p><b>声音</b>　设置里可以分开调节地图音乐和行车音效。点击喇叭或按 M 可切换静音。</p>'+
  '<p><b>车站与联络线</b>　建站前用 ↶ ↷ 调整站场方向，建成后固定。站台两端各预留 200 米共线直轨，最小转弯半径 400 米。红色预览表示空间不足，请移动途经点。线路沿 A 或 B 端接入，每端先接入的为主线，其余为支线。同端进出需停车换端，不同端主线间直通，进出支线会经过联络线。站台数量由接入线路数量决定。</p>'+
  '<p><b>实时地图</b>　驾驶中按 L 切换跟随、全程和收起。地图朝北，箭头指向列车前进方向。拖动标题移动地图，双击标题复位。</p>'+
  '<p><b>沿途观景</b>　驾驶中按 V 或在暂停菜单开启观景。经过道口、桥梁、船只、飞鸟、支线和会车时自动调低行车倍率，随后恢复。进站前仍需按制动距离减速。</p>'+
  '<p><b>运行图</b>　每区间首次牵引开始计时，停站和暂停不计时。晚点每开始一分钟扣 5%，最多 30%。进站超过 24 km/h 另扣 20%。上坡需增加牵引，下坡应提前制动。大站自动转入站台股道。</p>'+
  actions(btn('知道了','close',true)));
function dismiss(){
  if(starting||creating)return;
  modal.classList.remove('setup');
  stopPlanning();modal.close();
  if(driving)resumeDrive()
}
modal.oncancel=e=>{e.preventDefault();dismiss()};
modal.onclick=e=>{if(e.target===modal&&!driving)dismiss()};
document.addEventListener('keydown',e=>{
  if(state&&!e.repeat&&e.key.toLowerCase()==='m'&&!modal.open&&!e.ctrlKey&&!e.metaKey&&!e.altKey){toggleSound();toast(state.sound?'声音已开启':'已静音');return}
  if(e.key==='Escape'&&planning){e.preventDefault();dismiss();return}
  if(e.key==='Escape'&&!modal.open){if(driving){e.preventDefault();pauseDrive()}else setMode(mode)}
});
document.addEventListener('click',e=>{
  let action=e.target.closest('[data-action]')?.dataset.action;
  if(!action)return;
  if(action==='close'){if(modal.open)dismiss();else setMode(mode);return}
  let [op,k,r]=action.split('-');
  switch(op){
    case 'direction':selectDirection(+k);break;
    case 'leftAxis':changeAxis(+k,-1);break;
    case 'rightAxis':changeAxis(+k,1);break;
    case 'autoAxis':changeAxis(+k,0);break;
    case 'station':buildStation();break;
    case 'from':mode=0;panel();break;
    case 'fold':fold=!fold;panel();break;
    case 'undo':if(undo.length){
      const snapshot=undo.pop();anchor=snapshot.anchor;
      if(route)revise(snapshot.nodes,false);else panel()
    }break;
    case 'straight':revise([]);break;
    case 'build':construct();break;
    case 'continue':modal.close();setMode(0);break;
    case 'go':modal.close();beginDrive(route);break;
    case 'trips':trips();break;
    case 'run':{
      modal.close();let l=rideList()[k];beginDrive(+r?oriented(l.b,l.a):l);break
    }
    case 'audio':toggleSound();settings();break;
    case 'new':newGame();break;
    case 'generate':generate();break;
    case 'design':design();break;
    case 'change':design(+k);break;
    case 'append':draft.push(+k);editor();break;
    case 'popstop':draft.pop();editor();break;
    case 'clearStops':draft=[];editor();break;
    case 'through':{
      const i=+k;
      draftPass=draftPass.includes(i)?draftPass.filter(n=>n!==i):[...draftPass,i];
      editor();break
    }
    case 'reverse':draftPass=draftPass.map(i=>draft.length-1-i);draft.reverse();editor();break;
    case 'store':storeService(false);break;
    case 'dispatch':storeService(true);break;
    case 'deleteService':dialog('删除班次','<p>保留车站和铁路，仅删除此班次。</p>'+actions(btn('取消','trips'),btn('删除','confirmDelete',true)));break;
    case 'confirmDelete':state.services.splice(editing,1);save();trips();break;
    case 'service':{
      const {ids,name,pass=[]}=state.services[k];if(!validStops(ids))return;
      const segments=legsOf(+r?ids.slice().reverse():ids);
      modal.close();beginDrive(serviceRuns(segments,+r?pass.map(i=>ids.length-1-i):pass),name);break
    }
    case 'leave':modal.close();endDrive();break;
    case 'again':modal.close();beginDrive(lastTrip.legs,lastTrip.name);break;
  }
});

// Moving a window uses pointer capture, so mouse and touch share the same bounds.
function resetWindow(el){
  el.classList.remove('moved');el.style.removeProperty('left');el.style.removeProperty('top')
}
function moveWindow(el,x,y){
  const top=el===info?map.getBoundingClientRect().top:0;
  el.classList.add('moved');
  el.style.left=clamp(x,0,max(0,innerWidth-el.offsetWidth))+'px';
  el.style.top=clamp(y,top,max(top,innerHeight-el.offsetHeight))+'px'
}
function fitWindow(el){
  if(!el.classList.contains('moved')||!el.offsetWidth)return;
  let r=el.getBoundingClientRect();moveWindow(el,r.left,r.top)
}
let moving;
const handles='dialog h2,#info h3,#avatar,#trip,#dwell strong,#locTitle';
document.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||!e.target.closest(handles))return;
  const el=e.target.closest('dialog,#info,#trip,#dwell,#locator'),r=el.getBoundingClientRect();
  moving={el,id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};
  e.target.setPointerCapture(e.pointerId)
});
document.addEventListener('pointermove',e=>{
  if(moving?.id===e.pointerId)moveWindow(moving.el,e.clientX-moving.x,e.clientY-moving.y)
});
document.addEventListener('lostpointercapture',e=>{if(moving?.id===e.pointerId)moving=null});
document.addEventListener('dblclick',e=>{
  if(e.target.closest(handles))resetWindow(e.target.closest('dialog,#info,#trip,#dwell,#locator'))
});
const bounds=new ResizeObserver(entries=>entries.forEach(({target})=>fitWindow(target)));
for(let el of [modal,info,$('#trip')])bounds.observe(el);
window.addEventListener('resize',()=>$$('.moved').forEach(fitWindow));
if(state)initialize();else {document.body.classList.add('welcome');newGame()}
