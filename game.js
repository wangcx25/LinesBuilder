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
const saveKey='linesbuilder.web.2',unit=.1;
function fresh(kind,seed=crypto.getRandomValues(new Uint32Array(1))[0]){
  return {kind,seed,cash:4200,stations:[],lines:[],trips:0,income:0,sound:true,won:false}}
let state=fresh(0),persistent=true;
try{let data=JSON.parse(localStorage.getItem(saveKey));if(data&&maps[data.kind]&&Number.isInteger(data.seed)&&Array.isArray(data.lines))state=data}catch{persistent=false}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(state));persistent=true}catch{persistent=false}}
let audioCtx;
function tone(hz=530,duration=.08,type='sine',delay=0,vol=.06){
  if(!state.sound)return;
  try{
    audioCtx??=new AudioContext();
    if(audioCtx.state==='suspended')audioCtx.resume();
    let o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime+delay;
    o.type=type;o.frequency.value=hz;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(vol,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+duration+.02)
  }catch{}
}
document.addEventListener('click',e=>{if(e.target.closest('button'))tone()},true);
function chime(){[523,659,784,1046].forEach((h,i)=>tone(h,.32,'triangle',i*.1,.15))}
let timer;
function toast(s){
  clearTimeout(timer);$('#toast').textContent=s;$('#toast').className='show';
  timer=setTimeout(()=>$('#toast').className='',2450)
}
const fmt=n=>n.toLocaleString('zh-CN'), money=n=>fmt(n)+' 万',km=n=>n.toFixed(1)+' km';
const has=i=>state.stations.includes(i),stationCost=i=>80+Math.ceil(towns[i].pop*5);
const existing=(a,b)=>state.lines.find(l=>l.a===a&&l.b===b||l.b===a&&l.a===b);
const label=l=>towns[l.a].name+' → '+towns[l.b].name;
let mode=0,sel=[],route=null,via=false,tracks=[],driving=false,zoom=1,cx=420,cy=224,scale,mw,mh;
let offsetX,offsetY,drag=null,markTime=0;
function survey(a,b,mid=null){
  // Sampling in a fixed direction keeps terrain boundaries and prices identical both ways.
  if(a>b){
    const l=survey(b,a,mid);
    return {...l,a,b,points:l.points.reverse().map(p=>({...p,len:l.len-p.len}))}
  }
  const A=towns[a],B=towns[b],points=[],lengths=terrainNames.map(()=>0);
  const M=mid||{x:(A.x+B.x)/2,y:(A.y+B.y)/2};
  let n=Math.ceil(2*(Math.hypot(M.x-A.x,M.y-A.y)+Math.hypot(M.x-B.x,M.y-B.y)));
  let len=0,price=0,last=-1;
  for(let i=0;i<=n;i++){
    let u=i/n,v=1-u;
    const coord=k=>A[k]*v*(1-2*u)+M[k]*4*u*v+B[k]*u*(2*u-1);
    let x=coord('x'),y=coord('y'),t=terrain(x,y);
    if(i){
      const p=points[i-1],d=Math.hypot(x-p.x,y-p.y)*unit;
      lengths[t]+=d;len+=d;price+=d*[13,19,62,47,31][t]+(last!==t&&(t===2||t===3)?25:0)
    }
    points.push({x,y,t,len,h:altitude(x,y)});last=t
  }
  return {a,b,mid,points,lengths,len,price:Math.ceil(price)}
}
function atRoute(l,d){
  let a=0,b=l.points.length-1;
  while(b>a){let k=(a+b)>>1;if(l.points[k].len<d)a=k+1;else b=k}
  return l.points[a]
}
function connected(){
  let best=0;
  for(let i of state.stations){
    let group=new Set([i]);
    for(let t of group)for(let {a,b} of tracks){if(t===a)group.add(b);if(t===b)group.add(a)}
    best=max(best,group.size)
  }
  return best
}
function stats(){
  $('#funds').innerHTML=fmt(state.cash)+' <small>万</small>';
  $('#distance').innerHTML=tracks.reduce((v,l)=>v+l.len,0).toFixed(1)+' <small>km</small>';
  $('#stations').innerHTML=state.stations.length+' <small>/ '+towns.length+' 座</small>';
  $('#region b').textContent=regionName;
  $('#sound').innerHTML=svg(state.sound?'sound':'mute');$('#sound').title=state.sound?'关闭音效':'开启音效';
  $('#towns').innerHTML=towns.map(t=>'<button class="town" data-id="'+t.id+'"><span>'+(has(t.id)?'<i>站</i>':'')+t.name+'<small><canvas></canvas>'+t.pop.toFixed(1)+'万</small></span></button>').join('');
  $$('.town').forEach((el,i)=>{icon(el.querySelector('canvas'),'person');el.onclick=()=>choose(i)});
  position()
}
function position(){
  scale=max(mw/MW,mh/MH,min(mw/W,(mh-68)/417))*zoom;
  cx=clamp(cx,mw/scale/2-PX,W+PX-mw/scale/2);
  cy=clamp(cy,mh/scale/2-PY,H+PY-mh/scale/2);
  offsetX=mw/2-cx*scale;offsetY=mh/2-cy*scale;
  $$('.town').forEach((el,i)=>{
    let t=towns[i],lift=(t.pop>7?17:14)*scale;
    el.style.cssText='left:'+round(t.x*scale+offsetX)+'px;top:'+round(t.y*scale+offsetY+10*scale)+'px;--lift:'+round(lift+10*scale)+'px';
    el.classList.toggle('selected',sel.includes(i));
    el.classList.toggle('compact',scale<1.25);
    el.title=t.name+' · '+t.pop.toFixed(1)+' 万人 · 海拔 '+altitude(t.x,t.y)+' 米'
  });
  let k=scale>3?2:5;
  $('#scale span').textContent=k+' km';$('#scale b').style.width=k/unit*scale+'px';
  $('#plus').disabled=zoom>=3;$('#minus').disabled=zoom<=1;
}
function resize(){
  mw=map.width=map.clientWidth;mh=map.height=map.clientHeight;position()
}
function resetCamera(){zoom=1;cx=420;cy=224;resize()}
function magnify(f,x=mw/2,y=mh/2){
  let old=scale;zoom=clamp(zoom*f,1,3);position();
  cx+=(x-mw/2)*(1/old-1/scale);cy+=(y-mh/2)*(1/old-1/scale);
  if(zoom===1)resetCamera();else position()
}
$('#plus').onclick=()=>magnify(1.35);$('#minus').onclick=()=>magnify(1/1.35);$('#center').onclick=resetCamera;
map.onwheel=e=>{e.preventDefault();magnify(e.deltaY>0?1/1.15:1.15,e.offsetX,e.offsetY)};
map.onpointerdown=e=>{drag={x:e.offsetX,y:e.offsetY,cx,cy};map.setPointerCapture(e.pointerId)};
const probe=document.createElement('div');
probe.id='probe';probe.hidden=true;map.parentElement.append(probe);
map.onpointerleave=()=>probe.hidden=true;
map.onpointermove=e=>{
  if(drag){cx=drag.cx+(drag.x-e.offsetX)/scale;cy=drag.cy+(drag.y-e.offsetY)/scale;position()}
  probe.hidden=!!drag||e.pointerType!=='mouse'||mode!==0||mw<940;
  if(!probe.hidden){
    let x=(e.offsetX-offsetX)/scale,y=(e.offsetY-offsetY)/scale,t=terrain(x,y);
    probe.textContent=['平原','林地','山地','水域','丘陵'][t]+' · 海拔 '+altitude(x,y)+' 米'
  }
};
map.onpointercancel=()=>drag=null;
map.onpointerup=e=>{
  if(drag&&Math.hypot(drag.x-e.offsetX,drag.y-e.offsetY)<5){
    let x=(e.offsetX-offsetX)/scale,y=(e.offsetY-offsetY)/scale;
    if(via){
      let [a,b]=sel,A=towns[a],B=towns[b],p=((x-A.x)*(B.x-A.x)+(y-A.y)*(B.y-A.y))/((B.x-A.x)**2+(B.y-A.y)**2);
      if(p<.26||p>.74||Math.hypot(x-(A.x+B.x)/2,y-(A.y+B.y)/2)>Math.hypot(A.x-B.x,A.y-B.y)*.58)toast('请在两城之间靠近中点的位置选择途经点');
      else {route=survey(a,b,{x,y});via=false;panel()}
    }else{
      let t=towns.find(t=>Math.hypot(t.x-x,t.y-y)<21);
      if(t)choose(t.id);else if(sel.length)setMode(mode)
    }
  }
  drag=null
};
function drawTrack(l,preview){
  let {points:pts}=l;
  let path=(color,width,dash=[])=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
    for(let i=0;i<pts.length;i+=3)ctx.lineTo(pts[i].x,pts[i].y);
    ctx.stroke()
  };
  if(preview){
    path('#402d28',5);path('#ffcb37',3,[6,3]);ctx.setLineDash([]);
    if(l.mid){oval(l.mid.x,l.mid.y,5,5,ink);oval(l.mid.x,l.mid.y,3,3,gold)}
  }else{
    // Draw wider decks over each river crossing before laying sleepers.
    for(let p of pts)if(p.t===3)oval(p.x,p.y,7,7,'#653c36');
    for(let p of pts)if(p.t===3)oval(p.x,p.y,6,6,'#e28a50');
    path('#9c815b',7);path('#503932',9,[1.6,2.4]);path('#26323d',5);path('#c6c8b7',3.6);path('#4b4542',2);
    for(let p of pts)if(p.t===2)oval(p.x,p.y,4,4,'#48434a');
    for(let i=1;i<pts.length;i++)if(pts[i].t!==pts[i-1].t&&[pts[i].t,pts[i-1].t].includes(2)){
      oval(pts[i].x,pts[i].y,6,6,'#928b75');oval(pts[i].x,pts[i].y,4,5,ink)
    }
  }
}
let trackLayer;
function renderTracks(){
  if(!tracks.length){trackLayer=null;return}
  trackLayer=surface(MW*2,MH*2);
  let old=ctx;
  use(trackLayer);ctx.scale(2,2);ctx.translate(PX,PY);
  for(let l of tracks)drawTrack(l,false);
  ctx=old
}
function mapFrame(time){
  requestAnimationFrame(mapFrame);
  if(driving||time-markTime<(tracks.length?33:80)&&!drag)return;
  markTime=time;
  use(map);ctx.setTransform(scale,0,0,scale,offsetX,offsetY);
  ctx.imageSmoothingEnabled=true;ctx.drawImage(world,-PX,-PY,MW,MH);
  for(let [x,y,k] of glints)if(Math.sin(time*.003+k)>.9)box(x,y,2,1,'#c7f7f0a6');
  if(trackLayer)ctx.drawImage(trackLayer,-PX,-PY,MW,MH);
  if(route&&!existing(route.a,route.b))drawTrack(route,true);
  for(let t of towns)if(has(t.id)){
    let x=t.x,y=t.y+14;
    frame(x-19,y-5,38,10,'#eab67a');box(x-18,y-4,36,4,'#27697c');
    for(let i=-15;i<=15;i+=6)box(x+i,y+1,3,3,'#466174')
  }
  for(let [i,l] of tracks.entries()){
    let f=(time*.000038+i*.2)%2;
    for(let j=2;j>=0;j--){
      let p=atRoute(l,clamp((1-abs(1-f))*l.len+(f>1?1:-1)*j,0,l.len));
      frame(p.x-4,p.y-4,9,7,j?'#ffd161':'#e04429');box(p.x-3,p.y-3,7,2,white)
    }
  }
  if(via){let p=atRoute(route,route.len/2);oval(p.x,p.y,5,5,white);oval(p.x,p.y,3,3,'#d0802f')}
}
window.addEventListener('resize',resize);
const row=(a,b,c='')=>'<div class="row '+c+'"><span>'+a+'</span><b>'+b+'</b></div>';
const btn=(text,id,primary=false,disabled=false)=>'<button class="action '+(primary?'primary':'')+'" data-action="'+id+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
const actions=(...a)=>'<div class="actions">'+a.join('')+'</div>';
const closeButton='<button class="close" data-action="close" aria-label="关闭">×</button>';
function guide(title,body){
  info.className='paper guide';
  info.innerHTML='<canvas id="avatar"></canvas><div><h3>'+title+'</h3><p>'+body+'</p></div>';
  portrait($('#avatar'))
}
function setMode(i){
  probe.hidden=true;mode=i;sel=[];route=null;via=false;panel()
}
function choose(i){
  if(via){toast('请在两座城镇之间的空地上选点');return}
  if(mode===3){
    if(!tracks.some(l=>l.a===i||l.b===i)){toast('该城镇还未通车');return}
    return trips(i)
  }
  if(mode===1){sel=[i];route=null}
  else if(sel.length!==1){sel=[i];route=null}
  else if(sel[0]===i){sel=[]}
  else{
    sel.push(i);let built=existing(...sel);
    route=survey(...sel,built?.mid)
  }
  panel()
}
function cost(l){return l.price+[l.a,l.b].reduce((s,i)=>s+(has(i)?0:stationCost(i)),0)}
function panel(){
  position();$$('nav button').forEach((b,i)=>b.classList.toggle('active',i===mode));
  info.className='paper';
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
    return guide(...hints[mode])
  }
  let [a,b]=sel,t=towns[a];
  if(via)return guide('调整线路','点击两城中间的空地设置途经点，按 Esc 取消。');
  if(!route){
    info.innerHTML=closeButton+'<h3>'+t.name+'</h3><p>人口 '+t.pop.toFixed(1)+' 万人 · 海拔 '+altitude(t.x,t.y)+' 米 · '+(has(a)?'已建车站':'尚无车站')+'</p>'+
    (mode===1?(has(a)?actions(btn('从此处勘探','from',true)):row('车站造价',money(stationCost(a)))+actions(btn('建造车站','station',true,stationCost(a)>state.cash))+(stationCost(a)>state.cash?'<p>资金不足</p>':'')):'<p class="note">已选起点，请点击另一座城镇作为终点。</p>');
    return
  }
  if(existing(a,b)){
    info.innerHTML=closeButton+'<h3>'+label(route)+'</h3><p>已通车 · 全程 '+km(route.len)+'</p>'+actions(btn('模拟驾驶','go',true));return
  }
  let l=route,n=cost(l)-l.price,total=cost(l),peak=l.points.reduce((z,p)=>max(z,p.h),0);
  let types=l.lengths.map((d,i)=>d>.001?terrainNames[i]+' '+d.toFixed(1):'').filter(Boolean).join('　');
  info.innerHTML=closeButton+'<h3>'+label(l)+'</h3><p>全程 '+km(l.len)+' · 最高海拔 '+peak+' 米</p><canvas id="profile"></canvas><p>'+types+' km</p>'+
    row('铺轨及桥隧',money(l.price))+row('新建车站 × '+[a,b].filter(i=>!has(i)).length,money(n))+
    row('工程总价',money(total),'total')+(l.mid?'<p class="note">直线方案总价 '+money(cost(survey(a,b)))+'</p>':'')+
    (total>state.cash?'<p>资金不足，还差 '+money(total-state.cash)+'</p>':'')+
    actions(btn(l.mid?'恢复直线':'调整走向',l.mid?'straight':'via'),btn(n?'建站并铺轨':'确认铺轨','build',true,total>state.cash));
  let old=ctx,c=$('#profile');c.width=300;c.height=48;use(c);
  for(let x=0;x<300;x++){
    let p=atRoute(l,x/300*l.len),h=4+round(42*p.h/max(peak,100));
    box(x,48-h,1,h,['#accf57','#448947','#847668','#489dcc','#c99741'][p.t]);box(x,48-h,1,2,'#526047')
  }
  ctx=old
}
function initialize(){
  createWorld(state.seed,state.kind);
  tracks=state.lines.map(l=>survey(l.a,l.b,l.mid));
  $('#towns').replaceChildren();
  renderTracks();resetCamera();stats();setMode(0);save()
}
$$('nav button').forEach((b,i)=>b.onclick=()=>{
  if(i===2&&sel.length&&!via){mode=2;panel()}
  else {setMode(i);if(i===3&&tracks.length)trips()}
});
initialize();requestAnimationFrame(mapFrame);
function dialog(title,html,canClose=true){
  $('#dialogBody').innerHTML=(canClose?closeButton:'')+'<h2>'+title+'</h2>'+html;
  if(!modal.open)modal.showModal()
}
function trips(i){
  let options=tracks.map((l,k)=>{
    if(i!=null&&l.a!==i&&l.b!==i)return '';
    let rev=l.b===i;
    return '<div class="row"><span>'+label(rev?{a:l.b,b:l.a}:l)+'<br>'+km(l.len)+' · 预计收入 '+money(fare(l))+'</span>'+btn('出发','run-'+k+'-'+Number(rev),true)+'</div>'
  });
  dialog('选择驾驶线路',options.join('')+'<p class="note">按住 ↑ 牵引，按住 ↓ 制动。到站前会有停车提示，也可以选择自动驾驶。</p>')
}
const fare=l=>Math.round(65+l.len*3.3+Math.sqrt(towns[l.a].pop*towns[l.b].pop)*7);
function construct(){
  let l=route;
  if(!l||existing(l.a,l.b)||state.cash<cost(l))return;
  let amount=cost(l);
  state.cash-=amount;
  for(let i of sel)if(!has(i))state.stations.push(i);
  state.lines.push({a:l.a,b:l.b,mid:l.mid});tracks.push(l);
  renderTracks();
  let won=connected()===towns.length&&!state.won;if(won)state.won=true;
  save();stats();chime();panel();
  dialog(won?'全线贯通！':'线路已通车', '<p>'+label(l)+(won?' 开通了，全部城镇已连为一体！你可以继续运营和扩建。':'')+'</p>'+
    row('线路长度',km(l.len))+row('工程支出',money(amount))+row('剩余资金',money(state.cash))+row('预计单程收入',money(fare(l)))+
    actions(btn('继续建设','continue'),btn('模拟驾驶','go',true)),false)
}
function buildStation(){
  let i=sel[0],price=stationCost(i);
  if(has(i)||price>state.cash)return;
  state.cash-=price;state.stations.push(i);save();stats();panel();chime();toast(towns[i].name+'站已建成，花费 '+money(price))
}
function overview(){
  dialog(regionName,'<p>建设目标 · 将全部 '+towns.length+' 座城镇连成一个铁路网。</p>'+
    row('地形类型',maps[state.kind])+row('地图种子',state.seed)+row('最大连通城镇数',connected()+' / '+towns.length)+row('通车线路',tracks.length+' 条')+row('完成客运',state.trips+' 趟')+row('累计票款',money(state.income))+
    actions(btn('创建新关卡','new'),btn('返回地图','close',true)))
}
function newGame(){
  dialog('创建新关卡','<p>每次都会重新生成地形和 18～22 座城镇。初始资金 4,200 万。确认开局后将替换本局进度。</p>'+
    maps.map((n,i)=>'<div class="row"><span>'+n+' · '+['平衡','多山','多河'][i]+'</span>'+btn('选择','seed-'+i)+'</div>').join(''))
}
function settings(){
  dialog('游戏设置',row('本地存档',persistent?'自动保存':'浏览器限制，仅本次有效')+
    '<div class="row">游戏音效'+btn(state.sound?'已开启':'已关闭','audio')+'</div>'+
    '<p class="note">进度保存在当前浏览器中，请使用同一文件路径和浏览器继续游戏。</p>'+
    actions(btn('新关卡','new'),btn('返回游戏','close',true)))
}
function toggleSound(){
  state.sound=!state.sound;save();$('#sound').innerHTML=svg(state.sound?'sound':'mute');
  $('#sound').title=state.sound?'关闭音效':'开启音效';if(state.sound)tone(780)
}
$('#sound').onclick=toggleSound;$('#settings').onclick=settings;$('#region').onclick=overview;
$('#help').onclick=()=>dialog('站长手册',
  '<p><b>目标</b>　用有限经费连通全部 '+towns.length+' 座城镇。点击左上角地图名可查看进度。拖动地图平移，滚轮缩放。</p>'+
  '<p><b>勘探</b>　依次点选两座城镇，免费查看地形和报价。通过「调整走向」指定途经点，可以避开昂贵的山地和河流。</p>'+
  '<p><b>建设</b>　可先建站，再铺轨，也可在勘探后一起施工。已有车站可复用。每公里平原 13 万，林地 19 万，丘陵 31 万，隧道 62 万，桥梁 47 万。每段桥隧另收 25 万。</p>'+
  '<p><b>驾驶</b>　选一条通车线路，按住 ↑ 加速、↓ 减速。到站停车可收取票款，人口和里程影响收益。也可开启自动驾驶。资金不足时可重复运营。</p>'+
  actions(btn('知道了','close',true)));
function dismiss(){
  modal.close();
  if(driving)resumeDrive()
}
modal.oncancel=e=>{e.preventDefault();dismiss()};
modal.onclick=e=>{if(e.target===modal&&!driving)dismiss()};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!modal.open){if(driving){e.preventDefault();pauseDrive()}else if(via){via=false;panel()}else setMode(mode)}
});
document.addEventListener('click',e=>{
  let action=e.target.closest('[data-action]')?.dataset.action;
  if(!action)return;
  if(action==='close'){if(modal.open)dismiss();else setMode(mode);return}
  let [op,k,r]=action.split('-');
  switch(op){
    case 'station':buildStation();break;
    case 'from':mode=0;panel();break;
    case 'via':via=true;panel();break;
    case 'straight':route=survey(...sel);panel();break;
    case 'build':construct();break;
    case 'continue':modal.close();setMode(0);break;
    case 'go':modal.close();beginDrive(route);break;
    case 'trips':trips();break;
    case 'run':{
      modal.close();let l=tracks[k];beginDrive(+r?survey(l.b,l.a,l.mid):l);break
    }
    case 'audio':toggleSound();settings();break;
    case 'new':newGame();break;
    case 'seed':dialog('开始新关卡','<p>确定替换当前进度，随机生成新的「'+maps[k]+'」地图？</p>'+actions(btn('取消','close'),btn('确认开始','reset-'+k,true)));break;
    case 'reset':{
      modal.close();let sound=state.sound,lastSeed=state.seed;
      do{state=fresh(+k)}while(state.seed===lastSeed);
      state.sound=sound;initialize();break
    }
    case 'leave':modal.close();endDrive();break;
    case 'again':modal.close();beginDrive(lastTrip);break;
  }
});
