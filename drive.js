'use strict';
// The timetable runs at 50x real time. Speed is shown in km/h throughout.
const TIME_SCALE=50/3600,BRAKE=16;
let trip=null,lastTrip=null,sky,assets={},driveFrameId,pressed=new Set();
const view=$('#view');
function gradient(y1,y2,stops){
  let g=ctx.createLinearGradient(0,y1,0,y2);
  stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));
  return g
}
function cloudBank(){
  sky=surface(1860,360);use(sky);
  box(0,0,1860,360,gradient(0,360,['#3b81ba','#86c3e4','#c7e4ef','#ffecca']));
  let glow=ctx.createRadialGradient(1130,102,11,1130,102,160);
  glow.addColorStop(0,'#fffde7');glow.addColorStop(.12,'#fffbd6');glow.addColorStop(.16,'#fff5bd8c');glow.addColorStop(1,'#fff9ec00');
  box(0,0,1860,360,glow);
  const clouds=ctx.getImageData(0,0,1860,360);
  for(let y=0;y<260;y++)for(let x=0;x<1860;x++){
    let layer=.51*noise(x,y*2.6,120)+.28*noise(x,y*2.6,55)+.14*noise(x,y*2.6,23)+.07*noise(x,y*3.5,9);
    let f=sat((layer-.49)*5)*.82*sat(y/32);
    for(let j=0;j<3;j++){
      let i=(y*1860+x)*4+j;
      clouds.data[i]+=(255-clouds.data[i])*f
    }
  }
  ctx.putImageData(clouds,0,0);
  let local=trip.l.points.reduce((m,p)=>max(m,p.h),0);
  for(let j=0;j<4;j++){
    let amp=[160,119,77,39][j]*(.81+sat(local/1700)*.58);
    let colors=[['#7696b2','#acc3d5'],['#5d7e96','#9ab8c6'],['#3c6b70','#789793'],['#315341','#71906c']][j];
    for(let x=0;x<1860;x++){
      let y0=455+j*451;
      let a=1-abs(noise(x,y0,210)*2-1);
      let h=round(amp*(.13+.55*a+.25*noise(x,y0,55)+.14*noise(x,y0,18)+.06*noise(x,y0,5))+rng()*3);
      box(x,360-h,1,h,gradient(360-h,360,colors));
      if(j<2){
        let top=360-h;
        for(let y=top;y<360;y+=2){
          let stria=noise(x-y*.52+14*noise(x,y,25),y0+y*.24,8);
          let snow=j===0&&h-(y-top)>amp*.68+24*stria;
          ctx.globalAlpha=snow?.48+stria*.4:.22*abs(stria-.5)*2;
          box(x,y,1,2,snow?'#f4f7f2':stria>.5?'#cbdced':'#143751')
        }
        ctx.globalAlpha=1
      }
    }
  }
  for(let x=0;x<1860;x+=2){
    let h=6+noise(x,939,45)*24+rand(0,10);
    ctx.fillStyle=pick(['#315940','#355e48','#436a48','#486e41']);
    ctx.beginPath();ctx.moveTo(x-6,360);ctx.lineTo(x,360-h);ctx.lineTo(x+6,360);ctx.fill()
  }
}
function foliage(type){
  let c=surface(192,240);use(c);
  let fir=type==='fir';
  box(92,50,9,178,'#453b2c');box(93,80,2,146,'#856d50');
  for(let j=0;j<(fir?150:62);j++){
    let p=rng(),v=fir?17+p*181:98+(p-.5)*133;
    let spread=fir?9+p*65:Math.sqrt(max(0,1-((v-98)/78)**2))*65;
    let u=96+(rng()-.5)*spread*2;
    ctx.strokeStyle='#493f2d';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(96,v+(fir?-20:39));ctx.lineTo(u,v);ctx.stroke();
    for(let k=0;k<68;k++){
      let q=rng()*Math.PI*2,r=Math.sqrt(rng())*(fir?11:25);
      let x=u+Math.cos(q)*r,y=v+Math.sin(q)*r;
      let sun=sat((x-60)/177+(v-y)*.016+rng()*.4);
      ctx.fillStyle=fir?'rgb('+round(18+sun*56)+' '+round(47+sun*69)+' '+round(36+sun*24)+')':
        'rgb('+round(39+sun*112)+' '+round(68+sun*99)+' '+round(34+sun*34)+')';
      ctx.beginPath();ctx.ellipse(x,y,rand(2,6),rand(2,6),0,0,7);ctx.fill()
    }
  }
  return c
}
function groundTexture(grass=false){
  let c=surface(640,256);use(c);
  const img=ctx.createImageData(c.width,c.height);
  for(let y=0,i=0;y<c.height;y++)for(let x=0;x<c.width;x++,i+=4){
    let n=rand(-26,28)+noise(x,y,4)*33;
    if(grass){
      n+=noise(x,y,36)*55+noise(x,y,14)*48;
      img.data[i]=50+n;img.data[i+1]=79+n;img.data[i+2]=32+n*.57
    }else{
      img.data[i]=110+n;img.data[i+1]=105+n;img.data[i+2]=94+n
    }
    img.data[i+3]=255
  }
  ctx.putImageData(img,0,0);return c
}
function backdrop(){
  cloudBank();assets.gravel=groundTexture();assets.grass=groundTexture(true);
  for(let type of ['fir','oak','house','signal','depot']){
    if(type==='oak'||type==='fir'){assets[type]=foliage(type);continue}
    let c=assets[type]=surface(64,80);use(c);
    if(type==='house')house(32,76,38,26,0);
    if(type==='depot'){house(32,76,58,38,1);house(32,76,21,53,0,true)}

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
  rng=random(state.seed+l.a*333+l.b);backdrop();trip.stamp=performance.now();driveFrameId=requestAnimationFrame(tick)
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
  let w=clamp(round(ratio*640),416,1450),h=round(w/ratio);
  if(view.width!==w||view.height!==h){view.width=w;view.height=h}
  use(view);ctx.imageSmoothingEnabled=true;
  let horizon=round(h*(ratio<1?.39:.46)),half=w/2,depth=h-horizon;
  let bend=h*(.052*Math.sin(d*.34+dir)+(l.mid ? .044*Math.cos(d*.2) : 0));
  let center=p=>round(half+bend*(1-p)**2);
  ctx.drawImage(sky,round(half-930-bend*1.8),0,1860,horizon);
  let types=[],zs=[];
  for(let i=0;i<=depth;i++){
    let p=i/depth,z=.171/(p+.047)-.163;
    zs.push(z);types.push(atRoute(l,d+z).t)
  }
  const ground=[['#aabb74','#69863e'],['#718e43','#465a30'],['#4c4b49','#242124'],['#83bcc4','#286d88'],['#aea663','#707641']].map(a=>gradient(horizon,h,a));
  for(let i=0;i<=depth;i++){
    let p=i/depth,y=horizon+i,z=zs[i],cx=center(p),a=6+p*depth*.85,t=types[i],k=(d*.24+z)*25;
    box(0,y,w,1,ground[t]);
    if(t===3){
      ctx.globalAlpha=.04+noise(k*7,t,2)*.11;
      box(0,y,w,1,Math.floor(k*4)%2?'#efdc97':'#27502f');
      ctx.globalAlpha=1
    }else if(t!==2){
      let span=round(640/(1+1.8*p));
      ctx.globalAlpha=.46+min(.28,p);
      ctx.drawImage(assets.grass,round((640-span)*.5),Math.floor(k*13)%256,span,1,0,y,w,1);
      ctx.globalAlpha=1
    }
    if(t===3){
      box(cx-a*1.7,y,a*3.4,1,'#595669');box(cx-a*1.6,y,a*3.2,1,'#ae8c65')
    }
    box(cx-a*1.32,y,a*2.64,1,'#6c6056');ctx.drawImage(assets.gravel,0,Math.floor(k*64)%256,640,1,round(cx-a*1.25),y,round(a*2.5),1);
    if(k%1<.44)box(cx-a*1.13,y,a*2.26,1,k%1<.14?'#42392e':'#776754');
    for(let sign of [-1,1]){
      let rx=cx+sign*a*.79;
      box(rx-a*.08,y,a*.16,1,ink);box(rx-a*.05,y,a*.10,1,'#a8b9bd');box(rx-a*.046,y,a*.044+1,1,'#fff9de')
    }
  }
  function sprite(kind,x,y,s){
    let a=assets[kind];
    ctx.fillStyle='rgba(26,35,25,.27)';ctx.beginPath();ctx.ellipse(x-18*s,y,25*s,4*s,-.09,0,7);ctx.fill();
    ctx.globalAlpha=.52+.48*sat(s*.9);ctx.drawImage(a,round(x-32*s),round(y-76*s),round(64*s),round(80*s));ctx.globalAlpha=1
  }
  let prevL,prevR;
  const poles=[null,null];
  function pole(side,x,y,s){
    let pt=poles[side];
    if(pt){
      ctx.lineWidth=clamp(.55*s,.6,3);
      ctx.strokeStyle='#3a4041';ctx.beginPath();
      ctx.moveTo(pt.x,pt.y);ctx.quadraticCurveTo((x+pt.x)/2,(y-70*s+pt.y)/2+6*s,x,y-70*s);ctx.stroke()
    }
    poles[side]={x,y:y-70*s};
    let width=max(1,s*2);
    box(x-width,y-73*s,width*2,s*73,gradient(y-73*s,y,['#474640','#74523a','#433727']));
    box(x-12*s,y-70*s,24*s,width,'#5a4a3b');
    for(let sign of [-1,1])box(x+sign*10*s,y-72*s,width,width,'#9daab2')
  }
  const motion=d*.25;
  for(let id=Math.floor((motion+3.4)/.075);id>=Math.ceil(motion/.075);id--){
    let z=id*.075-motion,p=.171/(z+.163)-.047,cx=center(p),y=horizon+p*depth,s=(p+.042)*depth/43,a=6+p*depth*.85;
    let t=types[clamp(round(y-horizon),0,depth)],station=l.len-d-z<.46;
    if(t===3||station){
      poles.fill(null);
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
        poles.fill(null);
        for(let side of [-1,1])frame(cx+side*a*1.46-4*s,y-32*s,8*s,33*s,'#736666');
        continue
      }
      for(let side of [-1,1]){
        let v=Math.sin(id*137.5+side*31.2+dir)*.5+.5;
        if(t===1||t===4)for(let j=0;j<3;j++){
          let sideOffset=4+Math.abs(Math.sin(dir+id+j*32))*5+j*1.15;
          sprite(j===0?'oak':'fir',cx+side*a*sideOffset,y,s*(.68+j*.13))
        }
        if(v<.66||t===1){
          let x=cx+side*a*(2.3+v*4);
          sprite(id%9===0?'house':v<.24?'oak':'fir',x,y,s*(.56+v*.7))
        }
      }
      if(id%6===0)pole(0,cx-a*1.91,y,s);if(id%18===5)sprite('signal',cx-a*1.65,y,s*.66);
      if(id%10===0)pole(1,cx+a*1.9,y,s)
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
  $('#signals').innerHTML='<b>'+terrainNames[t]+' · '+text+'</b><br>地面海拔 '+atRoute(l,d).h+' m　制动距离 '+km(stopping);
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
function house(x,y,w,h,color=0,tower=false){
  let [roof,tile,lit]=[['#773732','#cd5032','#ff9351'],['#424454','#53738b','#91b7c4'],['#80392b','#e97133','#ffb152'],['#364751','#39858c','#68bbbb']][color];
  let d='#493634',k=Math.floor(w*.36),u=x-w/2,v=y-h;
  oval(x+2,y,round(w*.66),2,'#947030');
  frame(u,v,w,h,'#ffedbc',d);box(u+w-k,v+1,k-1,h-2,'#c8895b');box(u+1,v+2,w-k-1,2,'#e89b5b');
  for(let j=y-5;j>v+1;j-=5)for(let i=2;i<w-2;i+=4){
    box(u+i,j,2,3,'#4d4c53');box(u+i,j,1,1,'#94c4cf');box(u+i,j+3,2,1,'#b7714b')
  }
  box(u+round(w*.36),y-5,3,5,'#753f2c');
  if(!tower&&w>11)frame(u+w-5,v-8,4,8,'#d89467',d);
  let g=tower?11:round(w*.33);
  for(let i=0;i<=g;i++){
    let l=tower?round((g-i)*w/(g*2)):round((g-i)*.72);
    box(u+l-2,v-g+i,w+4-2*l,1,d);
    if(i>0&&i<g){box(u+l-1,v-g+i,w+2-2*l,1,i===1?lit:tile);box(u+w-k+l*.45,v-g+i,max(1,k-l*1.5),1,roof);box(u+l,v-g+i,2,1,lit)}
  }
  box(u-1,v+1,w+2,1,roof);
  if(tower){
    oval(x,v+6,4,4,d);oval(x,v+6,3,3,white);box(x,v+4,1,3,d);box(x,v+6,2,1,d);
    box(x,v-g-5,1,6,d);box(x+1,v-g-5,5,3,'#e94727')
  }
}
