'use strict';
const BRAKE=12,pressed=new Set(),rates=[10,20,35,50,1];
let driveFrameId,trip,lastTrip;
function beginDrive(plan,name='区间客运'){
  const legs=Array.isArray(plan)?plan:[plan];
  lastTrip={legs,name};driving=true;
  $('#drive').hidden=false;$('#toast').className='';
  trip={legs,name,index:0,total:lengthOf(legs),completed:0,paid:0,auto:false,late:0,clock:0};
  loadLeg()
}
function loadLeg(){
  cancelAnimationFrame(driveFrameId);pressed.clear();
  Object.assign(trip,{l:trip.legs[trip.index],d:0,v:0,paused:false,waiting:0});
  $('#trip').innerHTML='<b></b><span></span><small></small><div><i></i></div>';
  $('#trip b').textContent=trip.name+'　'+(trip.index+1)+' / '+trip.legs.length+'　'+label(trip.l);
  $('#pace').textContent=state.rate+'×';
  automatic(trip.auto);prepareScene();
  $('#trip small').textContent=trip.weather+' · 始发候车 '+trip.crowdA.length+' 人';
  trip.stamp=performance.now();driveFrameId=requestAnimationFrame(tick)
}
function pauseDrive(){
  if(!driving||trip.paused)return;
  trip.paused=true;pressed.clear();cancelAnimationFrame(driveFrameId);
  dialog('驾驶暂停','<p>'+esc(trip.name)+' · '+label(trip.l)+' · 剩余 '+km(trip.l.len-trip.d)+'</p><p>途中退出会保留已到站区间的票款，未完成的区间不结算。</p>'+actions(btn('退出驾驶','leave'),btn('继续驾驶','close',true)))
}
function resumeDrive(){
  if(!driving||!trip.paused)return;
  trip.paused=false;trip.stamp=performance.now();driveFrameId=requestAnimationFrame(tick)
}
function endDrive(){
  $('#dwell').hidden=true;
  cancelAnimationFrame(driveFrameId);driving=false;$('#drive').hidden=true;pressed.clear();stats();setMode(0)
}
function arrival(){
  const l=trip.l,fast=trip.v>24,reward=Math.round(fare(l)*(fast?.8:1));
  trip.d=l.len;trip.v=0;trip.paid+=reward;trip.completed+=l.len;trip.late+=Number(fast);
  const line=existing(l.a,l.b);
  if(line)line.runs=(line.runs||0)+1;
  state.cash+=reward;state.income+=reward;pressed.clear();chime();
  if(trip.index<trip.legs.length-1){
    trip.waiting=5;save();
    $('#dwell').hidden=false;
    $('#dwell strong').textContent='停靠 '+towns[l.b].name+'站 · +'+money(reward);
    $('#dwell span').textContent=(fast?'紧急制动，票款扣减 20% · ':'')+'下一站 '+towns[trip.legs[trip.index+1].b].name;
    return
  }
  state.trips++;save();endDrive();
  dialog('抵达'+towns[l.b].name+'站','<p>'+esc(trip.name)+' · '+(trip.legs.length+1)+' 站。'+(trip.late?trip.late+' 个区间进站过快，各扣减 20% 票款。':'全程平稳进站。')+'</p>'+row('运行里程',km(trip.total))+row('全程票款','+ '+money(trip.paid))+row('可用资金',money(state.cash))+
    actions(btn('返回地图','continue'),btn('再开一趟','again',true)),false)
}
function depart(){
  if(!driving||!trip.waiting||trip.paused)return;
  trip.index++;$('#dwell').hidden=true;loadLeg()
}
function gauge(){
  let c=use($('#dial'));c.clearRect(0,0,300,236);c.save();c.translate(150,134);
  let g=c.createRadialGradient(0,0,92,0,0,124);
  for(let [v,color] of [[0,'#14222c'],[.46,'#040d13'],[.54,'#98a7ac'],[.62,'#42535f'],[.84,'#152028'],[1,'#0000']])g.addColorStop(v,color);
  c.fillStyle=g;c.fillRect(-136,-135,272,272);
  c.textAlign='center';c.textBaseline='middle';
  const angle=n=>Math.PI*(.79+n*1.42/120);
  for(let n=0;n<=120;n+=2){
    let x=Math.cos(angle(n)),y=Math.sin(angle(n)),major=n%10===0;
    shape([x*101,y*101,x*(major?84:94),y*(major?84:94)],n>104?'#ff9a61':'#def0eb',true,major?3:1.4);
    if(n%20===0){c.fillStyle='#def0eb';c.font='bold 18px Arial';c.fillText(n,x*68,y*68)}
  }
  let a=angle(trip.v),x=Math.cos(a),y=Math.sin(a);
  shape([x*93,y*93,-x*12+y*5,-y*12-x*5,-x*12-y*5,-y*12+x*5],'#ff7050');
  c.beginPath();c.arc(0,0,9,0,7);c.fillStyle='#98a7a7';c.fill();
  c.font='bold 15px Arial';c.fillStyle='#b6c6cd';c.fillText('km/h',0,35);
  c.restore()
}
function tick(now){
  if(!driving||trip.paused)return;
  let dt=clamp((now-trip.stamp)/1000,0,.15);trip.stamp=now;trip.clock+=dt;
  let {l,d,v,auto}=trip,remain=l.len-d,ratio=state.rate/3600;
  let target=min(106,Math.sqrt(max(0,remain)*2*8.8/ratio)+1);
  let brake=auto?v>target:pressed.has('down'),power=auto?v<target-1:pressed.has('up')&&!brake;
  if(trip.waiting){
    power=brake=false;trip.waiting=max(.001,trip.waiting-dt);
    $('#dwell button').textContent=auto?'自动发车 · '+Math.ceil(trip.waiting)+' 秒':'继续发车';
    if(trip.waiting<=.001&&auto){depart();return}
  }else{
    v=trip.v=clamp(v+dt*(brake?-BRAKE:power?7.4:-.45),0,120);
    trip.d+=v*dt*ratio;
    if(trip.d>=l.len-.003||remain<.09&&v<3){
      arrival();if(!driving)return;
      v=remain=0;power=brake=false
    }
  }
  remain=max(0,l.len-trip.d);
  let stopDist=v*v*ratio/(2*BRAKE),t=l.points[sceneIndex(l,trip.d)];
  let text=trip.waiting?'停站上下客':auto?'自动驾驶':v<1?'按住 ↑ 牵引起步':remain<=stopDist+.19&&v>16?'请制动，准备停车':remain<.38?'低速进站':brake?'正在制动':power?'正在牵引':'惰行中';
  $('#signals').innerHTML='<b>'+terrainNames[t.t]+' · '+text+'</b><br>地面海拔 '+t.h+' m　制动距离 '+km(stopDist);
  $('#speed').textContent=round(v);$('#trip span').textContent='距下一站 '+km(remain);
  $('#trip i').style.width=(trip.completed+(trip.waiting?0:trip.d))/trip.total*100+'%';
  $$('[data-key]').forEach(b=>b.classList.toggle('on',b.dataset.key==='up'?power:brake));
  drawDrive();gauge();driveFrameId=requestAnimationFrame(tick)
}
function automatic(value){
  trip.auto=value;pressed.clear();$('#auto').classList.toggle('on',value);$('#auto').textContent=value?'切换手动':'自动驾驶'
}
function control(k){
  if(!driving||trip.paused)return;
  if(trip.waiting){if(k==='up')depart();return}
  if(trip.auto)automatic(false);pressed.add(k)
}
const dwell=document.createElement('section');dwell.id='dwell';dwell.hidden=true;
dwell.innerHTML='<strong></strong><span></span><button>继续发车</button>';
$('#drive').append(dwell);bounds.observe(dwell);$('#dwell button').onclick=depart;
$('#pace').onclick=()=>{state.rate=rates[(rates.indexOf(state.rate)+1)%rates.length];save();$('#pace').textContent=state.rate+'×'};
for(let b of $$('[data-key]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);control(b.dataset.key)};
  b.onlostpointercapture=()=>pressed.delete(b.dataset.key)
}
const keys={ArrowUp:'up',ArrowDown:'down',w:'up',s:'down'};
window.addEventListener('keydown',e=>{if(driving&&!trip.paused&&keys[e.key]){e.preventDefault();control(keys[e.key])}});
window.addEventListener('keyup',e=>pressed.delete(keys[e.key]));
window.addEventListener('blur',()=>{if(driving)pauseDrive()});
$('#auto').onclick=()=>automatic(!trip.auto);
$('#horn').onclick=()=>{tone(349,.8,'triangle',0,.16);tone(466,.85,'triangle',0,.12)};
$('#exit').onclick=pauseDrive;
