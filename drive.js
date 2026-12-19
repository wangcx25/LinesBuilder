'use strict';
const BRAKE=1.68,pressed=new Set(),rates=[10,20,35,50,1];
let driveFrameId,trip,lastTrip;
function beginDrive(plan,name='区间客运'){
  const legs=Array.isArray(plan)?plan:[plan];
  lastTrip={legs,name};driving=true;
  $('#drive').hidden=false;$('#toast').className='';
  trip={legs,name,index:0,total:lengthOf(legs),completed:0,paid:0,auto:false,late:0,fast:0,loss:0,clock:0,reports:[]};
  loadLeg()
}
function loadLeg(){
  cancelAnimationFrame(driveFrameId);pressed.clear();
  Object.assign(trip,{l:trip.legs[trip.index],d:0,v:0,paused:false,waiting:0,elapsed:0,started:false});
  $('#trip').innerHTML='<b></b><span></span><small></small><em></em><div><i></i></div>';
  $('#trip b').textContent=trip.name+'　'+(trip.index+1)+' / '+trip.legs.length+'　'+label(trip.l);
  $('#pace').textContent=state.rate+'×';
  automatic(trip.auto);prepareScene();
  trip.limit=scheduled(trip.l);
  setLocator(trip.index?locMode:(innerWidth<760||innerHeight<510?0:1));
  trip.stopCap=null;trip.power=trip.brake=false;soundscape.update();soundscape.cue('depart');
  updateWeather(0);
  trip.stamp=performance.now();driveFrameId=requestAnimationFrame(tick)
}
function pauseDrive(){
  if(!driving||trip.paused)return;
  trip.paused=true;soundscape.update();pressed.clear();cancelAnimationFrame(driveFrameId);
  dialog('驾驶暂停','<p>'+esc(trip.name)+' · '+label(trip.l)+' · 剩余 '+km(trip.l.len-trip.d)+'</p><p>途中退出会保留已到站区间的票款，未完成的区间不结算。</p><label class="row"><span>沿途观景 · V<br><small>遇到道口、会车等场景时自动降低倍率</small></span><input id="scenic" type="checkbox" '+(state.scenic?'checked':'')+'></label>'+mixers()+actions(btn('退出驾驶','leave'),btn('继续驾驶','close',true)));
  $('#scenic').onchange=e=>{state.scenic=e.target.checked;save()}
}
function resumeDrive(){
  if(!driving||!trip.paused)return;
  trip.paused=false;soundscape.update();trip.stamp=performance.now();driveFrameId=requestAnimationFrame(tick)
}
function endDrive(){
  $('#dwell').hidden=true;
  cancelAnimationFrame(driveFrameId);driving=false;soundscape.update();$('#drive').hidden=true;pressed.clear();stats();setMode(0)
}
function arrival(){
  const l=trip.l,fast=trip.v>24,delay=max(0,Math.ceil(trip.elapsed-trip.limit));
  const penalty=min(30,Math.ceil(delay/60)*5);
  const reward=round(fare(l)*(100-penalty-(fast?20:0))/100);
  const note=(delay?'晚点 '+clockText(delay)+' 扣 '+penalty+'%':'正点')+(fast?' · 进站超速扣 20%':'');
  trip.loss+=fare(l)-reward;trip.late+=Number(delay>0);trip.fast+=Number(fast);
  trip.reports.push(row(towns[l.b].name+' · '+note,'+'+money(reward)));
  trip.d=l.len;trip.v=0;trip.paid+=reward;trip.completed+=l.len;
  for(const section of l.sections||[l]){
    const line=existing(section.a,section.b);
    if(line)line.runs=(line.runs||0)+1;
    else if(section.forks?.length){
      const key=pairKey(section.a,section.b),runs=state.branchRuns??={};
      runs[key]=(runs[key]||0)+1
    }
  }
  state.cash+=reward;state.income+=reward;pressed.clear();soundscape.cue('arrive');
  if(trip.index<trip.legs.length-1){
    trip.waiting=5;save();
    $('#dwell').hidden=false;
    $('#dwell strong').textContent='停靠 '+towns[l.b].name+'站 · +'+money(reward);
    const next=trip.legs[trip.index+1],move=transferAt(l,next);
    $('#dwell span').textContent=note+' · '+move.entry.end.letter+'进 '+move.exit.end.letter+'出 · '+
      (move.reverse?'换端后站台在左侧':move.action)+' · 下一站 '+towns[next.b].name;
    return
  }
  state.trips++;save();endDrive();
  dialog('抵达'+towns[l.b].name+'站','<p>'+esc(trip.name)+' · '+(trip.legs.length+1)+' 个停靠站。'+(trip.loss?'晚点 '+trip.late+' 段，超速 '+trip.fast+' 段。':'全程准时，平稳进站。')+'</p>'+trip.reports.join('')+row('扣款合计',money(trip.loss))+row('运行里程',km(trip.total))+row('全程票款','+ '+money(trip.paid))+row('可用资金',money(state.cash))+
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
// Work backwards over the last 1.5 km. Each 10 m segment limits entry
// speed using its own slope and a margin for the discrete brake controller.
function stopProfile(l,grade){
  const cap=[4];
  for(let j=1;j<=150;j++){
    const slope=grade(max(0,l.len-(j-.5)*.01));
    const decel=min(1.2,(BRAKE+.035316*slope)*.81);
    cap.push(Math.sqrt(cap[j-1]**2+72*decel))
  }
  return remaining=>{
    const f=clamp(remaining*100,0,150),i=Math.floor(f);
    return min(106,blend(cap[i],cap[min(150,i+1)],f-i))
  }
}
function advance(seconds){
  const {l,auto}=trip;
  let power=false,brake=false;
  // Fixed maximum simulation step makes braking and deadlines independent of frame rate.
  while(seconds>0){
    const dt=min(.2,seconds);seconds-=dt;
    const remaining=l.len-trip.d,grade=trip.grade(trip.d);
    if(auto&&!trip.stopCap)trip.stopCap=stopProfile(l,trip.grade);
    const target=auto?trip.stopCap(remaining):0;
    brake=auto?trip.v>target:pressed.has('down');
    power=auto?trip.v<target-1:pressed.has('up')&&!brake;
    trip.started||=power||trip.v>0;
    if(!trip.started)break;
    trip.elapsed+=dt;
    // Gravity along the rail in km/h per second, slope expressed in per mille.
    const acceleration=(brake?-BRAKE:power?1.18:-.054)-grade*.035316;
    const old=trip.v;
    trip.v=clamp(old+dt*acceleration,0,120);
    trip.d+=(trip.v+old)*.5*dt/3600;
    if(trip.d>=l.len-.003||remaining<.06&&trip.v<3)break
  }
  return {power,brake}
}
function tick(now){
  if(!driving||trip.paused)return;
  const dt=clamp((now-trip.stamp)/1000,0,.24);trip.stamp=now;trip.clock+=dt;
  const {l,auto}=trip;
  const rate=viewingRate();
  $('#pace').textContent=state.scenic?'观景 '+round(rate)+'×':state.rate+'×';
  let power=false,brake=false;
  if(trip.waiting){
    trip.waiting=max(.001,trip.waiting-dt);
    $('#dwell button').textContent=auto?'自动发车 · '+Math.ceil(trip.waiting)+' 秒':'继续发车';
    if(trip.waiting<=.001&&auto){depart();return}
  }else{
    ({power,brake}=advance(dt*rate));
    if(trip.d>=l.len-.003||l.len-trip.d<.06&&trip.v<3){
      arrival();if(!driving)return;
      power=brake=false
    }
  }
  updateLife(dt,rate);updateWeather(dt);
  trip.power=power;trip.brake=brake;
  const {v,elapsed,limit}=trip,remain=max(0,l.len-trip.d),grade=trip.grade(trip.d);
  const stopDist=v*v/(7200*(BRAKE+.035316*grade)),t=l.points[sceneIndex(l,trip.d)];
  const yard=yardAt(trip.d*OPTICAL),platformNo=yard.home.platform;
  let text=trip.waiting?'停站上下客':v<1&&!auto?'按住 ↑ 牵引起步':auto?'自动驾驶':remain<=stopDist+.1&&v>16?'请制动，准备停车':remain<.38?'低速进站':brake?'正在制动':power?'正在牵引':'惰行中';
  const slope=abs(grade)<.1?'平坡':(grade>0?'上坡 ↑ ':'下坡 ↓ ')+abs(grade).toFixed(1)+'‰';
  const gate=trip.life.gates.find(g=>g.m>=trip.d*OPTICAL&&g.m-trip.d*OPTICAL<305);
  const connecting=yard.home.branch&&yard.distance>yard.home.extent&&yard.distance<yard.home.extent+500;
  const fly=yard.home.elevated&&yard.distance>350&&yard.distance<1403;
  const passing=trip.forks.find(f=>f.m-trip.d*OPTICAL<480&&f.m-trip.d*OPTICAL> -125);
  const between=trip.forks.find(f=>!f.forward&&f.gap>0&&trip.d*OPTICAL>f.m-f.gap&&trip.d*OPTICAL<f.m);
  const crossingRoad=trip.corridor.crossings.find(b=>b.m-trip.d*OPTICAL<295&&b.m-trip.d*OPTICAL>-20);
  const via=trip.traffic.via.find(h=>h.center-trip.d*OPTICAL> -210&&h.center-trip.d*OPTICAL<1550);
  const status=via?'通过 '+towns[via.id].name+' · 不停车':passing?passing.name+' '+switchStage(passing,trip.d*OPTICAL):between?'距汇合 '+round((between.d-trip.d)*1000)+' m':crossingRoad?crossingRoad.code+' 高速跨线':isIce(t.x,t.y)?'冰封水域':fly?(yard.distance<740||yard.distance>1010?(grade>0?'联络线上桥':'联络线下桥'):'跨越正线'):yard.home.swap&&yard.distance<=yard.home.extent?'换端 · 左侧站台':connecting?yard.home.port+'端支线联络线':trip.works.stage(trip.d*OPTICAL)||(gate?'前方道口':yard.distance<yard.home.extent+244?yard.home.port+'端'+(yard.home.branch?'支线':'主线')+' · '+platformNo+'台':terrainNames[t.t]);
  $('#signals').innerHTML='<b>'+status+' · '+text+'</b><br>'+slope+'　制动 '+km(stopDist);
  const time=$('#trip em');
  time.textContent=(elapsed>limit?'晚点 ':'余时 ')+clockText(abs(limit-elapsed))+' · '+trip.traffic.end.port+'端进 '+trip.traffic.end.platform+' 台';
  time.classList.toggle('late',elapsed>limit);
  $('#speed').textContent=round(v);$('#trip span').textContent='距'+(l.via?'停靠站 '+towns[l.b].name:'下一站')+' '+km(remain);
  $('#trip i').style.width=(trip.completed+(trip.waiting?0:trip.d))/trip.total*100+'%';
  $$('[data-key]').forEach(b=>b.classList.toggle('on',b.dataset.key==='up'?power:brake));
  drawDrive();gauge();drawLocator();driveFrameId=requestAnimationFrame(tick)
}
function automatic(value){
  trip.auto=value;pressed.clear();$('#auto').classList.toggle('on',value);$('#auto').textContent=value?'切换手动':'自动驾驶'
}
function control(k){
  if(!driving||trip.paused)return;
  if(trip.waiting){if(k==='up')depart();return}
  if(!pressed.has(k))soundscape.cue(k);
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
window.addEventListener('keydown',e=>{
  if(driving&&!trip.paused&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='v'){
    state.scenic=!state.scenic;save();toast(state.scenic?'沿途观景已开启':'已恢复固定倍率')
  }
});
$('#auto').onclick=()=>automatic(!trip.auto);
$('#horn').onclick=()=>soundscape.cue('horn');
$('#exit').onclick=pauseDrive;
