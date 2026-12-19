'use strict';
// Shared side elevations for vehicles waiting at crossings and driving across viaducts.
const paint=['#c4503a','#f0ede3','#3c8293','#c2cbd0','#3d536d','#d79736','#62786c'];
function disk(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
}
function profileCar(x,y,s,dir,k,waiting=false){
  const c=paint[k%paint.length],truck=k%6===0;
  ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s);
  const tile=(a,b,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(a,b,w,h)};
  tile(-2.43,-.06,4.84,.12,'#1b262d70');
  if(truck){
    tile(-3.5,-2.68,4.84,2.26,c);tile(1.42,-2.21,1.95,1.83,'#e8e6d9');
    tile(1.62,-2,1.56,.76,'#233f4b');tile(1.7,-1.94,1.39,.27,'#74939f');
    for(let a=-3.35;a<1.28;a+=.38)tile(a,-2.58,.053,2,'#ffffff40')
  }else{
    shape([-2.37,-.31,-2.31,-.99,-1.73,-1.13,-1.09,-1.63,.65,-1.64,1.44,-1.02,2.21,-.86,2.34,-.31],c);
    shape([-1.46,-1.1,-.99,-1.53,.57,-1.53,1.23,-1.08],'#243c4b');
    shape([-1.38,-1.17,-.99,-1.5,.51,-1.5,.82,-1.32],'#7894a1');
    tile(-.33,-1.56,.092,.54,c);tile(-2.11,-1,3.3,.056,'#fffbec88');
    tile(-.16,-.94,.2,.064,'#dedfd6')
  }
  const edge=truck?3.36:2.28;
  tile(-edge,-.44,edge*2,.17,'#394245');tile(edge-.26,-.78,.28,.18,'#fff5c3');
  tile(-edge,-.87,.25,.23,waiting?'#ff3e19':'#932b24');
  for(let a of truck?[-2.65,-1.67,2.64]:[-1.45,1.46]){
    disk(a,-.36,.386,'#172027');disk(a,-.36,.222,'#acb1b0');disk(a,-.36,.096,'#42505b')
  }
  ctx.restore()
}
function motorCar(p,q,k,dir){
  const bus=k%9===0,h=bus?3:1.56,w=bus?1.23:.945,c=paint[k%paint.length];
  const {x,y,s}=p,side=q.x>x?1:-1;
  const a=x+side*w*s,b=q.x+side*w*q.s;
  function panel(lo,hi,color){
    shape([a,y-lo*s,a,y-hi*s,b,q.y-hi*q.s,b,q.y-lo*q.s],color)
  }
  shape([x-w*s,y,x+w*s,y,q.x+q.s*w,q.y,q.x-q.s*w,q.y],'#16222b77');
  panel(.22,h,c);panel(.86,h-.19,'#2b4554');panel(.23,.41,'#253038');
  for(let i=0;i<(bus?6:2);i++){
    const f=i/(bus?6:2),u=blend(a,b,f),v=blend(y,q.y,f),t=blend(s,q.s,f);
    box(u,v-(h-.19)*t,.074*t,(h-1)*t,c)
  }
  for(let f of [.15,.81]){
    const u=blend(a,b,f),v=blend(y,q.y,f),scale=blend(s,q.s,f);
    ctx.fillStyle='#25292c';ctx.beginPath();ctx.ellipse(u,v-.256*scale,max(.55,.16*scale),.27*scale,0,0,7);ctx.fill()
  }
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const tile=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  tile(-w,-h,2*w,h-.23,c);
  tile(-w,-h,w*2,.08,'#ffffff7a');
  shape([-w+.1,-.9,-w+.16,-h+.14,w-.16,-h+.14,w-.1,-.9],'#203c4b');
  shape([-w+.16,-h+.15,w-.16,-h+.15,w-.18,-h+.28,-w+.11,-.96],'#6b909e');
  tile(-w,-.4,2*w,.18,'#333e47');tile(-.26,-.52,.52,.156,'#28548b');
  if(dir<0)tile(-w*.55,-.79,w*1.1,.17,'#253342');
  for(const sign of [-1,1]){
    tile(sign*(w-.16)-.12,-.29,.24,.29,'#1a232b');
    tile(sign*(w-.25)-.17,-.76,.34,.168,dir<0?'#fffbd2':'#e94122');
    tile(sign*(w+.05)-.112,-1.07,.222,.116,c)
  }
  ctx.restore()
}
function resident(p,k,dir,working=false){
  const time=trip.life.time,step=Math.sin(time*6+k)*.24;
  const coat=['#d99c34','#325c82','#9f4336','#d5ded5','#4f846f','#714856'][k%6];
  const skin='#ba8058';
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(dir*p.s,p.s);
  const stroke=(a,b,c,d,col,r)=>shape([a,b,c,d],col,true,r);
  ctx.lineCap='round';
  ctx.fillStyle='#202c324d';ctx.beginPath();ctx.ellipse(.15,0,.47,.067,0,0,7);ctx.fill();
  for(const i of [-1,1]){
    const foot=i*(working?.19:step);
    stroke(0,-.84,foot*.55+.057,-.42,'#303b49',.145);
    stroke(foot*.55+.057,-.42,foot,-.086,'#384658',.122);
    stroke(foot,-.061,foot+.119,-.061,'#1e252b',.108)
  }
  ctx.translate(0,-.82);
  const bend=working?.61+.36*Math.sin(time*2.7+k):.04;
  ctx.rotate(bend);
  shape([-.188,.072,-.16,-.53,.08,-.62,.18,-.52,.185,.075],coat);
  stroke(-.11,-.48,-.115,0,'#25314144',.103);
  disk(.04,-.769,.149,skin);disk(-.018,-.832,.135,'#322b27');
  if(working){
    shape([-.37,-.85,0,-1.06,.39,-.85],'#e4b364');
    stroke(-.33,-.843,.37,-.843,'#815829',.034);
    ctx.rotate(-bend);
    const x=.95+.31*Math.cos(time*2.7+k),y=.72-.38*Math.sin(time*2.7+k);
    stroke(.19,-.57,x,y,'#815734',.05);stroke(x,y,x-.19,y+.084,'#313940',.084);
    stroke(.18,-.37,.51,-.125,coat,.117);stroke(.51,-.125,.61,.09,skin,.088)
  }else{
    const {snow,dust}=trip.streetSky;
    if(snow+dust>.01){
      ctx.save();ctx.globalAlpha*=sat(snow+dust);
      stroke(-.11,-.6,.17,-.6,'#c94d33',.105);
      stroke(-.085,-.61,-.11,-.36,'#aa392f',.082);
      disk(-.022,-.89,.137,coat);stroke(-.157,-.86,.125,-.86,'#f1e7cf',.052);
      ctx.restore()
    }
    if(weatherLevel('雨')>.018)umbrella(k,coat,skin,stroke);
    else{
      stroke(-.05,-.46,-step,-.18,coat,.119);
      stroke(-step,-.18,-step+.12,.086,skin,.079)
    }
    if(k%3===0)stroke(-.228,-.43,-.228,-.1,'#48382b',.187)
  }
  ctx.restore()
}
function roadSign(p,h,side,site){
  const {x,y,s}=p;
  const town=towns[site?.id??trip.neighborhoods[sceneIndex(trip.l,trip.d+p.z/OPTICAL)]?.id??trip.l.b];
  const short=t=>t.name.replace(/[市镇]$/,'');
  const name=short(town),marker=round((trip.d*OPTICAL+p.z)/3);
  const route=site?.seed??routeKey(trip.l.a,trip.l.b,marker);
  const [kind,code,color]=site?.route??namedRoad(route);
  const nearby=towns.filter(t=>t!==town).sort((a,b)=>Math.hypot(a.x-town.x,a.y-town.y)-Math.hypot(b.x-town.x,b.y-town.y));
  const local=[['人民路','Renmin Rd'],['发展大道','Fazhan Ave'],['三环线','3rd Ring Rd'],['滨河路','Binhe Rd'],['市中心','City Center'],['工业大道','Gongye Ave']];
  const names=[...local,[name+'站','Railway Station'],[name+'机场','Airport'],[kind+' '+code,short(nearby[0])+'  ·  '+short(nearby[1])],[name+'南','South Exit']];
  const through=names[route%4===0&&(!site||min(site.m,trip.traffic.total-site.m)>1900)?route%5:8],exit=names[[0,1,2,3,4,5,6,7,9][(route>>>5)%9]];
  ctx.save();ctx.translate(x-2.3*s,y-(h+.24)*s);ctx.scale(s,s);
  ctx.fillStyle='#344951';ctx.fillRect(-8.2,-.26,16.4,.29);
  for(const a of [-5.4,-1.5,1.5,5.4])ctx.fillRect(a,-.14,.16,.65);
  ctx.fillStyle='#0c624e';ctx.beginPath();ctx.roundRect(-7.5,-2.91,15,2.93,.17);ctx.fill();
  ctx.lineWidth=.066;ctx.strokeStyle='#f3fff3';ctx.beginPath();ctx.roundRect(-7.38,-2.8,14.76,2.69,.106);ctx.stroke();
  ctx.fillStyle='#f7fff2';ctx.fillRect(-.028,-2.77,.056,2.63);
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const dir of [-1,1]){
    const turn=dir===side,u=dir*3.67;
    ctx.fillStyle='#fcfff2';ctx.font='bold .92px "Microsoft YaHei",sans-serif';
    const [title,sub]=turn&&exit!==through?exit:through===exit&&turn?names[6]:through;
    if(title===kind+' '+code){ctx.fillStyle=color;ctx.fillRect(u-2.22,-2.52,4.44,1.22);ctx.fillStyle='#fff'}
    ctx.fillText(title,u,-1.87,4.28);
    ctx.font=/[一-龥]/.test(sub)?'bold .68px sans-serif':'bold .49px Arial';
    ctx.fillText(sub,u,-.77,4.5);
    ctx.save();ctx.translate(u+dir*2.66,-1.49);ctx.rotate(turn?dir*.78:0);
    shape([-.15,.84,-.15,-.21,-.5,-.21,0,-.94,.5,-.21,.15,-.21,.15,.84],'#fffef0');
    ctx.restore()
  }
  ctx.fillStyle='#f3d056';ctx.fillRect(side*4-2.3,-3.93,4.6,1.02);
  ctx.fillStyle='#163a36';ctx.font='bold .634px sans-serif';ctx.fillText('出口 '+(town.id+1)+'  '+(site?.letter??(side>0?'B':'A')),side*4,-3.4);
  ctx.restore()
}
function gradeCrossing(p,point,gate){
  const {x,y,s,z}=p,near=point(max(1,z-4.4)),far=point(z+4.4);
  const close=smooth((310-z)/163);
  const base=projectSide(p,-spacing/2);
  const light=Math.floor(trip.clock*2.6)%2;
  for(const side of [-1,1]){
    const start=side===1?1.74:-spacing-1.74;
    const span=(a,b,col)=>{
      shape([near.x+start*near.s,near.y-a*near.s,far.x+start*far.s,far.y-a*far.s,
        far.x+(start+side*b)*far.s,far.y,near.x+(start+side*b)*near.s,near.y],col)
    };
    span(0,195,'#60696e');
    for(const t of [-4,4]){
      const q=point(z+t),v=q.x+start*q.s;
      shape([v,q.y,v+side*195*q.s,q.y],'#f6eed9',true,max(.67,.078*q.s))
    }
    for(let i=0;i<74;i+=6)box(x+(start+side*i)*s,y,side*3.35*s,max(.7,.076*s),'#ffe0a0');
    const stop=side===1?7.4:-spacing-7.4;
    shape([near.x+near.s*stop,near.y,far.x+far.s*stop,far.y],'#f6efe4',true,max(.75,.26*s));
    const lane=point(z+side*2);
    for(let i=3;i>=0;i--){
      const k=gate.k+i+(side===1?2:0),wait=(1-close)*(8+2*i);
      const u=lane.x+(stop+side*(4.4+8*i+wait))*lane.s;
      profileCar(u,lane.y,lane.s,-side,k,close>.9)
    }
    const u=base.x+side*8.2*s;
    box(u-.17*s,y-3.8*s,.34*s,3.8*s,'#333b3d');
    for(let i=0;i<5;i++)box(u-.17*s,y-(i*.61+.46)*s,.34*s,.29*s,'#f9bc3e');
    for(const i of [-1,1]){
      shape([u-i*.74*s,y-3.03*s,u+i*.74*s,y-4.32*s],'#b22f25',true,s*.29);
      shape([u-i*.69*s,y-3.08*s,u+i*.69*s,y-4.27*s],'#fff7e0',true,s*.16);
      const v=u+i*.33*s;
      disk(v,y-2.63*s,.349*s,'#182127');
      const on=(light===0)===(i===1);
      disk(v,y-2.63*s,.219*s,on?'#ff341b':'#662522');
      if(on)mist(v,y-2.63*s,.66*s,'#ff431f99')
    }
    box(u-.58*s,y-2.11*s,1.16*s,.49*s,'#fff2d2');
    ctx.save();ctx.fillStyle='#8d2d22';ctx.font='bold '+.285*s+'px sans-serif';ctx.textAlign='center';
    ctx.fillText('停 车',u,y-1.75*s);ctx.restore();
    const a=(1-close)*1.43;
    const arm=t=>{
      const q=point(max(1,z-4.3+8.6*t*Math.cos(a)));
      return [q.x+q.s*(side*8.48-spacing/2),q.y-(1.07+8.6*t*Math.sin(a))*q.s]
    };
    for(let i=0;i<12;i++)shape([...arm(i/12),...arm((i+1)/12)],i%2?'#fffae9':'#d63625',true,max(1,.155*s));
    disk(...arm(0),.23*s,'#ecae3f')
  }
}
function drawStreetActor(actor,position,point){
  const {m,side,dir,k,type,lane}=actor,z=m-position,p=point(z);
  if(type==='gate'){gradeCrossing(p,point,actor.gate);return}
  if(type==='bird'){flock(p,actor.bird);return}
  if(type==='boat'){vessel(p,actor.boat);return}
  function at(distance){
    const a=position+distance;
    const center=roadAxis(a,side,lane);
    const off=lane?dir*1.53:streetScale(a)*(type==='pedestrian'?side*(k%2?3.49:-3.49):dir*1.28);
    return projectSide(point(distance),center+off)
  }
  ctx.save();
  if(lane)ctx.globalAlpha*=localRoad(lane,m).alpha;
  else ctx.globalAlpha*=streetFade(m);
  if(type==='car'){
    const road=trip.mileage,tail=road.at(road.distance(m)+(k%9===0?8:4.26));
    motorCar(at(z),at(tail-position),k,dir)
  }
  else resident(at(z),k,dir);
  ctx.restore()
}
