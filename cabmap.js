'use strict';
// North-up view of the original world texture and the surveyed route.
// This context is deliberately independent of the shared scene painter.
const locator=$('#locator'),locCanvas=$('#locMap'),locCtx=locCanvas.getContext('2d');
let locMode=1,lastLoc=-10,lastMapDistance=null;
function setLocator(mode){
  locMode=mode;
  locator.classList.toggle('overview',mode===2);
  locator.hidden=!mode;
  $('#showMap').hidden=!!mode;
  $('#locMode').textContent=mode===1?'全程 ↗':'跟随 ↙';
  $('#locTitle').textContent=mode===1?'实时位置':'全程线路';
  lastLoc=-10;
  if(mode&&driving){fitWindow(locator);drawLocator()}
}
$('#locMode').onclick=locCanvas.onclick=()=>setLocator(locMode===1?2:1);
$('#hideMap').onclick=()=>setLocator(0);
$('#showMap').onclick=()=>{resetWindow(locator);setLocator(1)};
bounds.observe(locator);
new ResizeObserver(()=>{lastLoc=-10;if(driving&&locMode)drawLocator()}).observe(locCanvas);
window.addEventListener('keydown',e=>{
  if(!driving||trip.paused||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key.toLowerCase()==='l')setLocator((locMode+1)%3)
});
// The cab looks away from the arrival throat during a reversal. Keep the
// same fixed schematic visible on approach, while stopped and after the swap.
function drawTurnPlan(){
  const c=$('#turnPlan'),{l,legs,index,d,traffic}=trip;
  const leg=traffic.end.link?.reverse&&(l.len-d)*OPTICAL<1750?index:
    traffic.start.swap&&d*OPTICAL<1750?index-1:-1;
  if(leg<0){c.hidden=true;return}
  if(!c.hidden&&c.arrival===legs[leg])return;
  c.hidden=false;c.arrival=legs[leg];
  const {entry,exit,id}=transferAt(legs[leg],legs[leg+1]);
  const lines=entry.lines.slice().sort((a,b)=>
    signedAngle(a.ends[id].heading-entry.end.heading)-signedAngle(b.ends[id].heading-entry.end.heading));
  const count=lines.length,h=40+count*20;
  c.width=520;c.height=h*2;
  const g=c.getContext('2d');g.scale(2,2);
  const name=towns[id].name+'站 · '+entry.end.letter+'端折返';
  const inColor='#74efd1',outColor='#ffd16c';
  g.font='bold 12px "Microsoft YaHei",sans-serif';g.fillStyle='#f4fcff';
  g.fillText(name,10,19,148);g.fillStyle=inColor;g.fillText('← 进站',164,19);
  g.fillStyle=outColor;g.fillText('出站 →',211,19);
  const y=32+count*10;
  g.fillStyle='#cbd9d7';g.fillRect(11,y-10,39,5);g.fillRect(11,y+5,39,5);
  g.lineCap='round';
  for(const [i,r] of lines.entries()){
    const v=43+i*20,arr=r===entry.rail,dep=r===exit.rail;
    const col=dep?outColor:arr?inColor:'#afc1ca';
    g.strokeStyle=col;g.lineWidth=arr||dep?3:1.6;
    g.beginPath();g.moveTo(11,y);g.lineTo(56,y);g.bezierCurveTo(85,y,87,v,119,v);g.lineTo(139,v);g.stroke();
    g.fillStyle=col;const label=endpoint(r.a===id?r.b:r.a).name;
    g.fillText((r===entry.main?'主线':'支线')+' · '+label,148,v+4,105)
  }
  fitWindow(locator)
}
function drawLocator(){
  if(!locMode)return;
  if(lastLoc>=0&&(trip.d===lastMapDistance||trip.clock-lastLoc<.054&&trip.d!==trip.l.len))return;
  lastLoc=trip.clock;lastMapDistance=trip.d;
  drawTurnPlan();
  const w=locCanvas.clientWidth,h=locCanvas.clientHeight,ratio=min(2,window.devicePixelRatio||1);
  if(!w||!h)return;
  if(locCanvas.width!==round(w*ratio)||locCanvas.height!==round(h*ratio)){
    locCanvas.width=round(w*ratio);locCanvas.height=round(h*ratio)
  }
  const {l,legs,index,d}=trip,pos=along(l,d),angle=direction(l,d),wide=locMode===2;
  const k=wide?min((w-22)/W,(h-20)/H):w/145;
  const mx=wide?W/2:pos.x+Math.cos(angle)*14,my=wide?H/2:pos.y+Math.sin(angle)*9;
  const X=x=>(x-mx)*k+w/2,Y=y=>(y-my)*k+h/2,c=locCtx;
  c.setTransform(ratio,0,0,ratio,0,0);
  c.fillStyle='#294450';c.fillRect(0,0,w,h);
  c.drawImage(world,2*(mx+PX-w/(2*k)),2*(my+PY-h/(2*k)),2*w/k,2*h/k,0,0,w,h);
  c.fillStyle='#102e3955';c.fillRect(0,0,w,h);
  c.lineJoin=c.lineCap='round';
  function trace(line,color,width,end=Infinity){
    c.beginPath();
    for(const p of line.points){if(p.len>end)break;c.lineTo(X(p.x),Y(p.y))}
    if(Number.isFinite(end)){
      const endPoint=line===l&&end===d?pos:along(line,end);
      c.lineTo(X(endPoint.x),Y(endPoint.y))
    }
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  for(const t of allRails()){trace(t,'#081c2bcc',3.2,t.drawUntil);trace(t,'#dedbc9',1.35,t.drawUntil)}
  for(const a of switches)traceJunction(c,a,X,Y,true);
  for(const t of legs)trace(t,'#132834',5.8);
  for(let i=0;i<legs.length;i++)trace(legs[i],i<index?'#65ecd5':'#ffca54',3.25);
  trace(l,'#ffca54',3.25);trace(l,'#65ecd5',3.25,d);

  const u=X(pos.x),v=Y(pos.y);
  const stops=new Set(legs.flatMap(a=>[a.a,a.b])),via=new Set(legs.flatMap(a=>(a.via||[]).map(v=>v.id))),used=[[u-12,v-12,u+12,v+12]];
  const priority=t=>t.id===l.b?3:t.id===l.a?2:stops.has(t.id)?1:0;
  c.font='bold 12px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
  for(const t of towns.slice().sort((a,b)=>priority(b)-priority(a))){
    const x=X(t.x),y=Y(t.y),stop=stops.has(t.id);
    if(x<0||x>w||y<0||y>h)continue;
    if(has(t.id))stationMark(c,x,y,max(4.8,stationHalf*k),axisFor(t.id),stop,0,true);
    else{
      c.beginPath();c.arc(x,y,2.4,0,7);c.fillStyle='#cddcd6';c.fill();
      c.lineWidth=1.6;c.strokeStyle='#173648';c.stroke()
    }
    if(!stop&&!wide&&!via.has(t.id))continue;
    const text=t.name+(via.has(t.id)&&!stops.has(t.id)?' · 通过':'');
    const a=c.measureText(text).width*.5+5;
    for(const offset of [-16,17,-31,32]){
      const b=clamp(x,a+2,w-a-2),e=y+offset;
      if(e<10||e>h-10||used.some(([x0,y0,x1,y1])=>x0<b+a&&x1>b-a&&y0<e+9&&y1>e-9))continue;
      used.push([b-a,e-9,b+a,e+9]);
      c.fillStyle=stop?'#102832ed':'#112a33ad';c.beginPath();c.roundRect(b-a,e-9,a*2,18,4);c.fill();
      c.fillStyle=t.id===l.b?'#ffdc81':'#f5fcf7';c.fillText(text,b,e+.3);break
    }
  }
  c.save();c.translate(u,v);c.rotate(angle);
  c.beginPath();c.arc(0,0,12,0,7);c.fillStyle='#071c30b5';c.fill();
  c.beginPath();c.moveTo(11,0);c.lineTo(-7,-6.6);c.lineTo(-4,0);c.lineTo(-7,6.6);c.closePath();
  c.fillStyle='#ff6541';c.strokeStyle='white';c.lineWidth=1.7;c.fill();c.stroke();c.restore();
  const kmScale=wide?5:2,dist=kmScale*10*k;
  c.fillStyle='#0d2333c7';c.fillRect(5,h-20,dist+37,16);
  c.fillStyle='#fff';c.fillRect(10,h-12,dist,1.5);c.font='10px Arial';c.fillText(kmScale+' km',dist+24,h-11);
  c.font='bold 11px Arial';c.fillStyle='#102632cc';c.fillRect(w-23,5,18,20);c.fillStyle='#fff';c.fillText('N',w-14,16);
  $('#locReadout').textContent=['东','东南','南','西南','西','西北','北','东北'][(round(angle*4/Math.PI)+8)%8]+'行 · '+(trip.completed+(trip.waiting?0:d)).toFixed(2)+' / '+trip.total.toFixed(1)+' km'
}
