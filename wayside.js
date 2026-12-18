'use strict';
// Static textures are generated once per map. Only the perspective changes each frame.
function cutting(){
  const w=1400,h=560,rock=surface(w,h),c=rock.getContext('2d'),im=c.createImageData(w,h);
  for(let x=0;x<w;x++){
    const dist=abs(x/w-.5)*2;
    const top=round(h*(.05+.66*dist**1.65+.13*noise(x,54,154)+.09*noise(x,22,46)+.04*noise(x,22,11)+rng()*.014));
    for(let y=top;y<h;y++){
      const i=(y*w+x)*4,dx=x+y*.29+noise(x,y,40)*17;
      const a=noise(dx,y,67),b=noise(dx,y,17),g=noise(dx,y,5);
      const forest=sat((a*.55+b*.28+g*.17-.43)*7+dist*.52+(y-top)/h*.3);
      const crag=abs(noise(dx,y,48)-.5)*2;
      const light=28*(b-.5)+41*(g-.5)+(rng()-.5)*29+24*(x/w-.5);
      const shade=light+(crag-.5)*68;
      const fog=1-(y-top)/h;
      im.data[i]=(126+shade)*(1-forest)+(45+light)*forest+20*fog;
      im.data[i+1]=(117+shade)*(1-forest)+(78+light)*forest+23*fog;
      im.data[i+2]=(101+shade)*(1-forest)+(39+light*.62)*forest+31*fog;
      im.data[i+3]=255
    }
  }
  c.putImageData(im,0,0);
  for(let k=0;k<950;k++){
    const x=rng()*w,y=h-rng()*h*.58,s=6+noise(x,y,64)*32;
    if(im.data[(Math.floor(y)*w+Math.floor(x))*4+3]&&abs(x-w*.5)>48)
      c.drawImage(scenery.fir,x-s*.34,y-s,s*.68,s)
  }
  return rock
}
function facade(i){
  const floors=2+i%8,w=224,h=floors*48,c=surface(w,h);
  use(c);
  const walls=['#e0c8a9','#c5caca','#cfb49d','#e8e1cb','#a6b5bc','#f2dfbf'];
  box(0,0,w,h,walls[i%walls.length]);
  for(let y=0;y<h;y+=48){
    box(0,y,w,2,'#fffae899');box(0,y+45,w,3,'#524f4d55');
    for(let x=9;x<w-12;x+=43){
      box(x-1,y+9,29,27,'#fffaec');box(x,y+10,27,24,pick(['#526675','#324450','#667e87','#928875']));
      box(x,y+10,27,4,'#1e252d64');box(x+13,y+10,1,24,'#e0e7df');
      if(rng()<.4)box(x+1,y+10,8,23,'#d1d7bf99');
      if(i%3===0){box(x-4,y+29,36,10,'#e9e4d4');box(x-4,y+39,36,4,'#56504d80')}
      if(rng()<.28)box(x+25,y+31,12,7,'#ede8da')
    }
  }
  box(0,h-43,w,43,'#5a625f');
  for(let k=0;k<4;k++){box(k*56+4,h-37,48,36,'#2b404a');box(k*56+6,h-34,44,20,'#85a0a9')}
  box(0,h-48,w,13,pick(['#85463a','#33676b','#5a5356']));
  box(0,0,w,5,'#6b7374');box(0,0,w,2,'#f8f5e6');
  return c
}
function cityBlock(p,q,side,id,j,width,floors){
  const high=noise(j*91,side*57+id,6);
  const pic=scenery.houses[min(7,floors-2)+(high<.5?0:8)],height=floors*3.2;
  const ax=p.x,bx=q.x;
  const corner=(p,x,y)=>[x,p.y-y*p.s];
  function strip(a,b,col){
    shape([...corner(p,ax,a),...corner(q,bx,a),...corner(q,bx,b),...corner(p,ax,b)],col)
  }
  strip(0,height,side>0?'#a9a397':'#868481');
  for(let i=0;i<floors;i++){
    strip(i*3.2+.81,i*3.2+2.44,'#425363');
    strip(i*3.2+.69,i*3.2+.9,'#c4bfb0')
  }
  for(let i=0;i<6;i++){
    let f=i/6,g=f+.065;
    const line=t=>[ax+(bx-ax)*t,p.y+(q.y-p.y)*t];
    const roof=t=>[line(t)[0],line(t)[1]-height*(p.s+(q.s-p.s)*t)];
    shape([...line(f),...line(g),...roof(g),...roof(f)],side>0?'#aea99e':'#87837c')
  }
  // Shop windows wrap around the street-facing wall.
  strip(.12,2.98,'#253846');
  strip(.53,2.44,high<.42?'#51707d':'#627676');
  strip(2.41,2.53,high<.38?'#f4c986':'#bed0c9');
  strip(2.72,3.28,['#356961','#903e2d','#594e44','#305878'][j%4]);
  for(let i=0;i<8;i++){
    const t=i/8,u=blend(ax,bx,t),v=blend(p.y,q.y,t),k=blend(p.s,q.s,t);
    box(u,v-k*2.71,max(1,.091*k),k*2.54,'#253e4b')
  }
  const x=side<0?ax-width*p.s:ax;
  ctx.drawImage(pic,x,p.y-height*p.s,width*p.s,height*p.s);
  if(floors<4){
    shape([x-1,p.y-height*p.s,x+width*p.s*.5,p.y-(height+2.1)*p.s,x+width*p.s+1,p.y-height*p.s],high<.6?'#90493c':'#595752');
    shape([ax,p.y-height*p.s,bx,q.y-height*q.s,bx+side*width*.5*q.s,q.y-(height+2.1)*q.s,ax+side*width*.5*p.s,p.y-(height+2.1)*p.s],'#624942')
  }else box(x+width*p.s*.25,p.y-(height+1.2)*p.s,width*p.s*.4,p.s*1.2,'#9a958d')
}
function crowd(id,l){
  const n=passengers(id,l),r=random(state.seed^Math.imul(id+1,195311));
  return Array.from({length:n},(_,i)=>({
    z:6+(i+r()*.65)*(stationSize(id).extent-12)/n,side:2.66+r()*1.94,scale:.86+r()*.19,
    jacket:Math.floor(r()*9),bag:r()>.43,phase:r()*6.28
  }))
}
function traveler(p,person){
  const {side,scale,jacket,bag,phase}=person;
  const k=p.s*scale,x=p.x+side*p.s,y=p.y-.87*p.s;
  if(x>view.width+k)return;
  ctx.save();ctx.translate(x,y);ctx.scale(k,k);
  if(jacket===4||jacket===6)ctx.scale(-1,1);
  const coat=['#a74932','#224a68','#d5bca0','#3f625e','#cc8433','#79546e','#374053','#ece0c8','#824444'][jacket];
  const fill=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  ctx.fillStyle='#202c324f';ctx.beginPath();ctx.ellipse(.08,0,.32,.057,0,0,7);ctx.fill();
  for(let s of [-1,1]){
    fill(s*.098-.068,-.79,.128,.74,jacket%3?'#293442':'#4f5159');
    fill(s*.107-.09,-.085,.18,.085,'#1b2128')
  }
  ctx.rotate(Math.sin(phase+trip.clock*1.34)*.016);
  fill(-.06,-1.52,.13,.19,'#c89371');
  shape([-.19,-1.36,0,-1.42,.19,-1.36,.21,-.71,-.21,-.71],coat);
  shape([0,-1.42,.19,-1.36,.21,-.71,.035,-.71],'#14223238');
  if(jacket%3===0){
    shape([-.13,-1.4,.11,-1.4,0,-1.15],'#f0eddb');
    fill(-.012,-1.32,.026,.55,'#fff5dd55')
  }else if(jacket%3===1){
    fill(-.153,-1.42,.306,.077,'#973c34');fill(-.102,-1.37,.066,.29,'#973c34')
  }
  for(let s of [-1,1]){
    fill(.21*s-.049,-1.31,.098,.48,coat);
    fill(.21*s-.042,-.84,.078,.12,'#d9a47e')
  }
  ctx.fillStyle='#dda97e';ctx.beginPath();ctx.ellipse(-.014,-1.574,.127,.164,0,0,7);ctx.fill();
  const hair=jacket===2?'#6a4936':'#302b2b';
  ctx.fillStyle=hair;ctx.beginPath();ctx.arc(0,-1.61,.143,-3.18,.48);ctx.fill();
  fill(.065,-1.64,.077,jacket%2?.15:.27,hair);
  if(jacket===3||jacket===8){fill(-.184,-1.672,.31,.061,coat);fill(-.116,-1.74,.235,.09,coat)}
  fill(-.108,-1.586,.025,.023,'#302430');
  if(bag){
    fill(.225,-.79,.024,.49,'#35414a');fill(.164,-.52,.326,.47,jacket%2?'#75372f':'#29465a');
    fill(.2,-.496,.027,.41,'#d1d5c153');fill(.2,-.068,.068,.07,'#192330');fill(.412,-.068,.068,.07,'#192330')
  }
  ctx.restore()
}
function platform(p,q,j,id,people,origin,point){
  const {x,y,s}=p;
  function slab(a,b,h,k,col){
    shape([x+a*s,y-h*s,x+b*s,y-k*s,q.x+b*q.s,q.y-k*q.s,q.x+a*q.s,q.y-h*q.s],col)
  }
  slab(1.8,1.8,0,.87,'#525557');slab(1.8,9,.87,.87,j%2?'#b4b2ac':'#bcbab2');
  slab(1.8,1.91,.874,.874,'#f9efda');slab(2.06,2.24,.875,.875,'#efb633');
  slab(2.51,2.53,.875,.875,'#737979');slab(5.15,5.18,.875,.875,'#898784');
  slab(2.5,8.8,.88,.88,'#283a4924');
  if(j%4===0){
    box(x+s*5,y-s*5,.2*s,4.13*s,'#41535c');box(x+s*5,y-s*5,.06*s,4.13*s,'#95a6ac');
    shape([x+s*5,y-s*3.6,x+s*3.4,y-s*4.86,x+s*5,y-s*4.45],'#465360');
  }
  if(j%10===4){
    const u=x+s*2.48;
    box(u,y-4.65*s,s*.06,.64*s,'#263d49');box(u+s*2.93,y-4.65*s,s*.06,.64*s,'#263d49');
    box(u-.1*s,y-4.31*s,3.26*s,1.03*s,'#e9eee7');box(u-.07*s,y-4.28*s,3.2*s,.97*s,'#154664');
    box(u-.07*s,y-3.45*s,3.2*s,.12*s,'#59c4b4');
    ctx.font='bold '+max(2,s*.421)+'px sans-serif';ctx.fillStyle=white;platformBoard(towns[id].name+' · '+yardAt(j*3).home.platform+'台',u+.14*s,y-3.64*s,2.89*s,yardAt(j*3).home.swap)
  }
  slab(1.92,8.7,4.68,4.8,'#435461');slab(1.92,1.92,4.68,5.03,'#bcc5c6');
  slab(1.91,1.91,4.72,4.82,'#207372');slab(2.6,2.75,4.66,4.66,'#fff6cf');
  const extent=yardAt(j*3).home.extent;
  for(let i=people.length-1;i>=0;i--){
    const rider=people[i];
    const z=rider.z+origin-(id===trip.l.b&&i%3===1?extent-6:0);
    if(z>=p.z&&z<p.z+3)traveler(point(z),rider)
  }
}

// Select from the biomes actually traversed, giving distinctive climates priority over station plains.
function forecast(l,roll=Math.random){
  const lengths=l.lengths,events=[
    ['雨',lengths[0]*.28+lengths[1]+lengths[7]+lengths[3]*.5+lengths[8]*.4+lengths[9]*.44],
    ['雪',lengths[6]*1.46],['暴风雪',lengths[6]*.54],['沙尘暴',lengths[5]*1.75],['雾',lengths[2]+lengths[4]*1.3]
  ];
  if(roll()<.48)return '晴';
  let draw=roll()*events.reduce((n,e)=>n+e[1],0);
  return events.find(([,weight])=>(draw-=weight)<0)?.[0]||'晴'
}
const skies=['晴','雨','雪','雾','沙尘暴','暴风雪'];
function freezing(l,d){
  const p=l.points[sceneIndex(l,d)],pos=along(l,d);
  return p.t===6||!!coldField[cell(pos.x,pos.y)]||!!coldField[cell(p.x,p.y)]
}
// Convert rain into snow on the approach so neither wipers nor rain sound
// persist beyond a climate boundary, even during a long weather transition.
function snowBoundary(l,d){
  if(freezing(l,d))return 1;
  let closest=.34;
  for(let k=sceneIndex(l,d);k>=0&&d-l.points[k].len<.34;k--){
    const p=l.points[k];
    if(p.t===6||coldField[cell(p.x,p.y)])closest=min(closest,max(0,d-(l.points[k+1]?.len??p.len)))
  }
  for(let k=sceneIndex(l,d)+1;k<l.points.length&&l.points[k].len-d<closest;k++){
    const p=l.points[k];
    if(p.t===6||coldField[cell(p.x,p.y)])closest=p.len-d
  }
  return 1-smooth((closest-.05)/.29)
}
function weatherAt(d,roll=Math.random){
  if(freezing(trip.l,d))return roll()<.48?'晴':roll()<.73?'雪':'暴风雪';
  const weights=Array(terrainNames.length).fill(0);
  for(let k=-5;k<=15;k++){
    const p=atRoute(trip.l,clamp(d+.12*k,0,trip.l.len)),t=isIce(p.x,p.y)?6:p.t;
    weights[t]+=1-abs(k-4)/15
  }
  return forecast({lengths:weights},roll)
}
function enterWeather(){
  // Carry the entire blend across a stop, including an unfinished transition.
  if(!trip.sky){
    trip.weather=weatherAt(0);
    const mix=skies.map(w=>Number(w===trip.weather));
    trip.sky={mix,from:mix.slice(),target:trip.weather,start:0,duration:0,phase:0}
  }
  const sky=trip.sky;
  sky.after=trip.clock+(trip.index?3:8);
  sky.distance=trip.index?.025:min(2,trip.l.len*.32)
}
function changeWeather(next,seconds=10){
  const sky=trip.sky;
  sky.from=sky.mix.slice();sky.target=next;sky.start=trip.clock;sky.duration=seconds
}
function weatherLevel(name){
  const sky=trip.sky,mix=sky?.mix;
  if(!mix)return Number(trip.weather===name);
  const phase=(sky.cold||0)*mix[1];
  return (mix[skies.indexOf(name)]||0)+(name==='雨'?-phase:name==='雪'?phase:0)
}
function updateWeather(dt){
  const sky=trip.sky;
  sky.cold=snowBoundary(trip.l,trip.d);
  sky.phase+=dt*(1+trip.v*.003);
  if(sky.duration){
    const f=smooth((trip.clock-sky.start)/sky.duration);
    sky.mix=sky.from.map((v,i)=>blend(v,Number(skies[i]===sky.target),f));
    if(f===1){trip.weather=sky.target;sky.duration=0}
  }
  if(!sky.duration&&!trip.waiting&&trip.started&&trip.clock>=sky.after&&trip.d>=sky.distance){
    const next=weatherAt(trip.d);
    if(next!==sky.target)changeWeather(next,8+Math.random()*5);
    sky.distance=trip.d+1.4+Math.random()*2.2;
    sky.after=trip.clock+15+Math.random()*9
  }
  const show=w=>w==='雨'&&sky.cold>.5?'雪':w;
  const title=sky.duration&&show(trip.weather)!==show(sky.target)?show(trip.weather)+' → '+show(sky.target):show(trip.weather);
  $('#trip small').textContent=title+' · 候车 '+trip.crowdA.length+' 人'
}
function atmosphere(w,h,horizon,cover){
  for(let i=1;i<skies.length;i++){
    const opacity=weatherLevel(skies[i])*(1-cover);
    if(opacity>.001)weatherLayer(w,h,horizon,skies[i],opacity)
  }
}
function weatherLayer(w,h,horizon,weather,opacity){
  const {clock}=trip;

  const storm=weather==='暴风雪',snow=weather==='雪',sand=weather==='沙尘暴',fog=weather==='雾',rain=weather==='雨';
  ctx.save();ctx.globalAlpha=opacity;
  const shades=storm?['#576c85ec','#e2ebf5f8','#c0d6e388']:rain?['#223849be','#647f918f','#213f5326']:sand?['#b47c41eb','#e1ac67e8','#b877374c']:
    fog?['#b4c4cde0','#d9e1e6f2','#d2dce040']:['#7f98abd9','#cddae4bd','#dde8f050'];
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,shades[0]);g.addColorStop(sat(horizon/h),shades[1]);g.addColorStop(.85,shades[2]);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  if(!fog){
    const r=random(state.seed^4823);
    for(let i=0;i<(storm?850:sand?560:rain?340:230);i++){
      const a=.34+r()*.86,dx=r(),dy=r(),f=trip.sky.phase*a;
      const x=w*((dx+f*(storm?.64:sand?1.1:.11)+.015*Math.sin(clock+dy*26)+1)%1);
      const y=h*((dy+f*(storm?.35:rain?1.27:snow?.17:.09))%1);
      if(storm){
        const gust=.75+.23*Math.sin(clock*2.4+dy*8);
        shape([x,y,x+a*19*gust,y+a*8],i%3?'#f7fdff9e':'#ffffffed',true,a*1.65)
      }else if(snow){
        ctx.fillStyle='#fcffffd8';ctx.beginPath();ctx.arc(x,y,a*2.24,0,7);ctx.fill()
      }else{
        shape([x,y,x+(sand?32:4)*a,y+(sand?1:19)*a],sand?'#ffe0a742':'#d6ecff89',true,a*1.23)
      }
    }
    if(rain){
      for(let i=0;i<67;i++){
        let x=w*r(),y=h*((r()+clock*.024)%1),a=1+r()*2.2;
        if(x>w*.14&&x<w*.86&&y>h*.21)continue;
        ctx.beginPath();ctx.ellipse(x,y,a,a*1.5,0,0,7);ctx.fillStyle='#acc6da4a';ctx.fill();
        ctx.strokeStyle='#e2f5ff87';ctx.lineWidth=.8;ctx.stroke()
      }
    }
  }
  ctx.restore()
}
