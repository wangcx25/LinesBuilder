'use strict';
// The timetable runs at 50x real time. Speed is shown in km/h throughout.
const TIME_SCALE=50/3600,BRAKE=16;
let trip=null,lastTrip=null,sky,assets={},driveFrameId,pressed=new Set();
const view=$('#view');
function backdrop(){
  sky=surface(1100,180);use(sky);
  for(let [y,c] of [[0,'#4dabe3'],[26,'#60bae9'],[54,'#7ccff2'],[78,'#96d9f3'],[101,'#b6e8ef'],[124,'#e0f4e5']])box(0,y,1100,180-y,c);
  oval(656,51,25,25,'#ffe895');oval(656,51,22,22,'#fff9cc');
  for(let i=0;i<24;i++){
    let x=rand(0,1100),y=rand(11,119);
    for(let [dx,h] of [[0,6],[11,12],[23,8],[32,4]]){
      oval(x+dx,y-h*.5,h*2,h,'#cce8ee');oval(x+dx,y-h*.5-3,h*2,h,'#fffdf1')
    }
  }
  for(let j=0;j<3;j++)for(let x=0;x<1100;x++){
    let h=round((100-j*26)*(.23+.77*noise(x,65*j+18,74))+(noise(x,90+j,12)-.4)*14+rng()*2);
    let c=[['#7399bd','#90b8cb'],['#478692','#649fa1'],['#3e805e','#69aa61']][j];
    box(x,180-h,1,h,c[Number(noise(x,20*j,31)>.53)]);
    if(h>68&&j===0)box(x,180-h,1,(h-66)*.72+rng()*4,'#e8f5f3')
  }
  for(let i=0;i<330;i++)tree(rand(0,1100),181,rand(8,24));
  for(let type of ['fir','oak','house','post','signal','depot']){
    let c=assets[type]=surface(64,80);use(c);
    if(type==='house')house(32,76,38,26,0);
    if(type==='depot'){house(32,76,58,38,1);house(32,76,21,53,0,true)}
    if(type==='oak'||type==='fir')tree(32,76,54,type==='fir');
    if(type==='post'){
      frame(30,4,5,74,'#986842');frame(12,9,40,4,'#94644d');frame(17,19,30,4,'#825636');
      for(let x of [14,22,39,47])frame(x,5,4,5,'#89abad')
    }
    if(type==='signal'){
      frame(29,17,6,59,'#738699');frame(24,11,16,30,ink);oval(32,19,5,5,'#43e06d');oval(32,32,5,5,'#74352a');
      for(let y=44;y<75;y+=10)box(30,y,4,4,white)
    }
  }
}
function beginDrive(l){
  cancelAnimationFrame(driveFrameId);
  $('#toast').className='';lastTrip=l;driving=true;pressed.clear();
  trip={l,d:0,v:0,auto:false,paused:false,stamp:performance.now(),dir:l.a*2.33+l.b};
  $('#drive').hidden=false;$('#auto').classList.remove('on');$('#auto').textContent='自动驾驶';
  $('#trip').innerHTML='<b>'+label(l)+'</b><span></span><div><i></i></div>';
  rng=random(l.a*333+l.b);backdrop();driveFrameId=requestAnimationFrame(tick)
}
function pauseDrive(){
  if(!driving||trip.paused)return;
  trip.paused=true;pressed.clear();cancelAnimationFrame(driveFrameId);
  dialog('驾驶暂停','<p>'+label(trip.l)+' · 剩余 '+km(trip.l.len-trip.d)+'</p><p>离开本趟列车将无法获得本次票款。</p>'+actions(btn('退出驾驶','leave'),btn('继续驾驶','close',true)))
}
function resumeDrive(){
  if(!driving||!trip.paused)return;
  trip.paused=false;trip.stamp=performance.now();driveFrameId=requestAnimationFrame(tick)
}
function endDrive(){
  cancelAnimationFrame(driveFrameId);driving=false;$('#drive').hidden=true;pressed.clear();stats();setMode(0)
}
function arrival(){
  let l=trip.l,fast=trip.v>24,reward=Math.round(fare(l)*(fast?.8:1));
  state.cash+=reward;state.income+=reward;state.trips++;save();endDrive();chime();
  dialog('抵达'+towns[l.b].name+'站','<p>'+(fast?'进站速度偏高，触发紧急制动，票款扣减 20%。':'平稳进站，本趟客运顺利完成！')+'</p>'+row('运行里程',km(l.len))+row('本次票款','+ '+money(reward))+row('可用资金',money(state.cash))+
    actions(btn('返回地图','continue'),btn('再开一趟','again',true)),false)
}
function drawDrive(){
  let {d,l,dir}=trip,ratio=view.clientWidth/view.clientHeight;
  let w=clamp(round(ratio*324),276,880),h=round(w/ratio);
  if(view.width!==w||view.height!==h){view.width=w;view.height=h}
  use(view);
  let horizon=round(h*(ratio<1?.39:.46)),half=w/2,depth=h-horizon;
  let bend=30*Math.sin(d*.52+dir)+(l.mid?16*Math.cos(d*.4):0);
  let center=p=>round(half+bend*(1-p)**2);
  ctx.drawImage(sky,round(half-550-bend*1.8),0,1100,horizon);
  let types=[],zs=[];
  for(let i=0;i<=depth;i++){
    let p=i/depth,z=.171/(p+.047)-.163;
    zs.push(z);types.push(atRoute(l,d+z).t)
  }
  const ground=[['#9cca55','#add85b'],['#6eb248','#76bd4d'],['#34313a','#433d42'],['#44afda','#60c9dc']];
  for(let i=0;i<=depth;i++){
    let p=i/depth,y=horizon+i,z=zs[i],cx=center(p),a=6+p*depth*.85,t=types[i],k=(d*.24+z)*25;
    box(0,y,w,1,ground[t][Math.floor(k*.45)&1]);
    if(t===3){
      box(cx-a*1.7,y,a*3.4,1,'#595669');box(cx-a*1.6,y,a*3.2,1,'#ae8c65')
    }
    box(cx-a*1.32,y,a*2.64,1,'#6c6056');box(cx-a*1.25,y,a*2.5,1,Math.floor(k*4)%2?'#9b907e':'#8b8376');
    if(k%1<.44)box(cx-a*1.13,y,a*2.26,1,k%1<.14?'#533c35':'#80583c');
    for(let sign of [-1,1]){
      let rx=cx+sign*a*.79;
      box(rx-a*.08,y,a*.16,1,ink);box(rx-a*.05,y,a*.10,1,'#a8b9bd');box(rx-a*.046,y,a*.044+1,1,'#fff9de')
    }
  }
  function sprite(kind,x,y,s){
    let a=assets[kind];ctx.drawImage(a,round(x-32*s),round(y-76*s),round(64*s),round(80*s))
  }
  let prevL,prevR;
  const motion=d*.25;
  for(let id=Math.floor((motion+3.4)/.075);id>=Math.ceil(motion/.075);id--){
    let z=id*.075-motion,p=.171/(z+.163)-.047,cx=center(p),y=horizon+p*depth,s=(p+.042)*depth/43,a=6+p*depth*.85;
    let t=types[clamp(round(y-horizon),0,depth)],station=l.len-d-z<.46;
    if(t===3||station){
      for(let side of [-1,1]){
        let x=cx+side*a*1.46;
        if(station)box(x-(side===-1?180*s:0),y-3*s,180*s,9*s,'#d7c7ab');
        frame(x-1.8*s,y-13*s,max(2,3.6*s),14*s,'#b0412e');
        if(prevL)line(x,y-12*s,side===-1?prevL:prevR[0],prevR[1],'#f7ca6b',max(1,round(s*1.8)))
      }
      prevL=cx-a*1.46;prevR=[cx+a*1.46,y-12*s];
      if(station&&id%5===0)sprite('depot',cx+a*2.75,y,s*1.25);
    }else{
      prevL=null;
      if(t===2){
        for(let side of [-1,1])frame(cx+side*a*1.46-4*s,y-32*s,8*s,33*s,'#736666');
        continue
      }
      for(let side of [-1,1]){
        let v=Math.sin(id*137.5+side*31.2+dir)*.5+.5;
        if(v<.66||t===1){
          let x=cx+side*a*(2.3+v*4);
          sprite(id%9===0?'house':v<.24?'oak':'fir',x,y,s*(.56+v*.7))
        }
      }
      if(id%6===0)sprite(id%18===0?'signal':'post',cx-a*1.84,y,s);
      if(id%10===0)sprite('post',cx+a*1.9,y,s)
    }
  }
  // A sequence of masonry portals follows the surveyed tunnel sections.
  for(let i=0;i<=depth;i++){
    if(types[i]!==2||i>0&&types[i-1]===2&&i<depth)continue;
    let p=i/depth,cx=center(p),a=6+p*depth*.85,y=horizon+i;
    let tunnel=types[depth]===2&&i===depth;
    if(tunnel){
      let j=i;while(j>0&&types[j]===2)j--;
      a=7+j*.72;y=horizon+j;cx=center(j/depth)
    }
    for(let j=0;j<y;j++){
      let v=(y-j)/(a*1.75),r=round(a*1.45*Math.sqrt(max(0,1-v*v)));
      let outer=tunnel?w:a*1.95;
      if(!tunnel&&v>1.28)continue;
      let c=tunnel?'#262537':Math.floor(j/5)%2?'#736d6a':'#8c8273';
      box(cx-outer,j,outer-r,1,c);box(cx+r,j,outer-r+1,1,c);
      if(!tunnel&&r>0)box(cx-r,j,2*r,1,'#1e2030')
    }
    if(tunnel)for(let j=1;j<=6;j++){
      let p=((j+d*6)%6)/6;box(half-18*p,horizon*(1-p),36*p,5*p,'#ffe6a7')
    }
  }
}
function tick(now){
  if(!driving||trip.paused)return;
  let dt=min(.11,(now-trip.stamp)/1000);trip.stamp=now;
  let {l,d,v,auto}=trip,remain=l.len-d;
  let target=min(105,Math.sqrt(max(0,remain)*2*12/TIME_SCALE)+3);
  let brake=auto?v>target:pressed.has('down'),power=auto?v<target-1:pressed.has('up')&&!brake;
  v=trip.v=clamp(v+dt*(brake?-BRAKE:power?11:-.65),0,120);
  trip.d+=dt*v*TIME_SCALE;
  if(trip.d>=l.len-.015||remain<.18&&v<4){arrival();return}
  let stopping=v*v*TIME_SCALE/(2*BRAKE),t=atRoute(l,d).t;
  let text=auto?'自动驾驶中':v<1?'按住 ↑ 或牵引按钮起步':remain<=stopping+.32&&v>16?'请制动，准备停车':remain<.6?'低速进站':brake?'正在制动':power?'正在牵引':'惰行中';
  $('#signals').innerHTML='<b>'+['平原','林地','隧道','桥梁'][t]+' · '+text+'</b><br>制动距离 '+km(stopping);
  $('#speed').textContent=round(v);$('#trip span').textContent='剩余 '+km(remain);
  $('#trip i').style.width=d/l.len*100+'%';
  $$('[data-key]').forEach(b=>b.classList.toggle('on',b.dataset.key==='up'?power:brake));
  drawDrive();driveFrameId=requestAnimationFrame(tick)
}
function automatic(value){
  trip.auto=value;pressed.clear();$('#auto').classList.toggle('on',value);$('#auto').textContent=value?'切换手动':'自动驾驶'
}
function control(k){if(trip.auto)automatic(false);pressed.add(k)}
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
