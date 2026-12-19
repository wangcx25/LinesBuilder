'use strict';
const view=$('#view'),scenery={};
function gradient(y1,y2,stops){
  const g=ctx.createLinearGradient(0,y1,0,y2);
  stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g
}
function shape(points,color,stroke=false,width=1){
  ctx.beginPath();for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}else{ctx.fillStyle=color;ctx.fill()}
}
function mist(x,y,r,c){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,c);g.addColorStop(1,'rgba(255,240,182,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}
function panorama(w,h,dusk=false){
  const canvas=surface(w,h);use(canvas);
  const img=ctx.createImageData(w,h),pix=img.data;
  const top=dusk?[68,107,137]:[52,120,179],bottom=dusk?[255,194,129]:[223,238,240];
  const sx=w*(dusk ? .42 : .67),sy=h*(dusk ? .46 : .28);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    let f=sat(y/h*1.52),X=x*min(1600/w,950/h),Y=y*750/h;
    const cloud=sat((noise(X,Y,146)*.49+noise(X,Y,57)*.26+noise(X,Y,24)*.14+noise(X,Y,10)*.07+noise(X,Y,4)*.04-.46)*5);
    let radius=Math.sqrt((x-sx)**2+(y-sy)**2)/h;
    let glow=sat(.19/(radius+.02)-.25),grain=(rng()-.5)*3;
    for(let c=0;c<3;c++){
      let sky=top[c]+f*(bottom[c]-top[c]);
      let light=dusk?[255,221,178][c]:[253,251,242][c];
      sky+=(light-sky)*cloud*.87;
      pix[i+c]=sky+(light-sky)*glow+grain+(radius<.044?72:0)
    }
    pix[i+3]=255
  }
  if(!dusk){ctx.putImageData(img,0,0);mist(sx,sy,h*.45,'#fff7dc62');return canvas}
  const mountains=dusk?[[157,142,138],[111,116,125],[73,98,109],[40,76,81],[23,53,60]]:[[154,178,194],[106,139,161],[75,119,135],[51,92,91],[38,75,59]];
  for(let j=0;j<5;j++){
    let base=mountains[j],a=h*(dusk ? .49 : .59)*(1-j*.178),off=321*j+29;
    for(let x=0;x<w;x++){
      let u=x*1600/w,crest=1-abs(noise(u,off,193)*2-1);
      let high=a*(.19+.42*crest+.29*noise(u,off,82)+.17*noise(u,off,36)+.083*noise(u,off,11)+.05*noise(u,off,4));
      let start=round(h-high-rng()*(j>2?5:1.8));
      for(let y=max(0,start);y<h;y++){
        let i=(y*w+x)*4,v=(y-start)/a,q=u+(y-start)*.37+noise(u,y+off,21)*13;
        let ridge=noise(q,off+y*.18,15)*.55+noise(q,off+y*.24,6)*.33+noise(q,off+y*.63,2)*.12;
        let shadow=(ridge-.5)*(j<2?86:46),fog=sat(v*.85)*(j<4 ? .65 : .17);
        let snow=j<2&&y<h-a*(.64+.24*ridge+noise(u,y,8)*.05);
        let grain=(rng()-.5)*(j>2?21:8);
        for(let c=0;c<3;c++){
          let col=(snow?[216,220,227][c]:base[c])+shadow+grain;
          pix[i+c]=col+(bottom[c]-col)*fog
        }
      }
    }
  }
  ctx.putImageData(img,0,0);mist(sx,sy,h*.45,dusk?'#ffd78ab5':'#fff7dc62');return canvas
}
function welcome(){
  if(!starting||creating)return;
  let before=ctx;rng=random(7333);noiseGrid=Float32Array.from({length:65536},rng);
  let w=map.width=min(1920,innerWidth),h=map.height=min(1250,innerHeight);
  const sky=panorama(w,round(h*.83),true);use(map);ctx.drawImage(sky,0,0);
  box(0,h*.82,w,h*.2,gradient(h*.82,h,['#274549','#142d37']));
  const s=w/1500;ctx.scale(s,s);let base=h*.66/s;
  for(let i=-1;i<15;i++){
    let x=i*119,y=base;
    ctx.fillStyle='#253339';ctx.beginPath();ctx.moveTo(x-8,y);ctx.lineTo(x+112,y);ctx.lineTo(x+112,y+420);ctx.lineTo(x+100,y+420);ctx.lineTo(x+100,y+74);ctx.arc(x+50,y+74,50,Math.PI*2,Math.PI,true);ctx.lineTo(x,y+420);ctx.lineTo(x-8,y+420);ctx.fill();
    box(x+101,y+14,4,350,'#54605a')
  }
  box(0,base-7,1500,17,'#192b34');box(0,base-6,1500,2,'#a88a62');
  for(let x=0;x<1500;x+=8)box(x,base-14,1,9,'#3b3d3b');
  box(0,base-14,1500,1,'#3b3d3b');
  for(let j=0;j<5;j++){
    let x=51+j*124,y=base-40;
    box(x,y+1,122,29,'#323c46');box(x,y+2,122,24,'#dac9aa');box(x,y+19,122,5,'#a5462c');
    for(let k=0;k<11;k++)box(x+5+k*10,y+6,8,9,rng()<.38?'#f4cf7d':'#314958');
    box(x,y,122,3,'#fceac4');box(x+8,y+29,24,5,'#132631');box(x+90,y+29,24,5,'#132631')
  }
  shape([671,base-40,704,base-40,738,base-19,742,base-11,671,base-11],'#d3c6b1');
  shape([675,base-35,705,base-35,721,base-24,675,base-24],'#293b47');
  box(671,base-21,61,5,'#ae4b31');
  for(let x=-120;x<1540;x+=135){
    box(x,base-80,2,74,'#273237');shape([x,base-78,x+66,base-70,x+135,base-78],'#383e3c',true,1)
  }
  for(let i=0;i<1800;i++){
    let x=rng()*1500,y=h/s,r=(y-base)*(.23+noise(x,12,170)*.75)*(.48+rng()*.78);
    let col=pick(['#12282d','#132c2e','#20393a','#12272b']);
    for(let j=0;j<6;j++)shape([x,y-r+j*r*.13,x-r*(.04+j*.016),y-r+(j*.13+.35)*r,x+r*(.04+j*.016),y-r+(j*.13+.35)*r],col)
  }
  ctx=before
}
if(starting)welcome();
window.addEventListener('resize',welcome);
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
// Four times v0.5's optical flow. Physics and timetable still use route kilometres.
const OPTICAL=3680,limitZ=470;
// Bake the contact shadows, sleeper and rail head together for ordinary track.
// Points and crossings still composite the individual rails in depth order.
function railTexture(gravel){
  const tile=surface(640,768),g=tile.getContext('2d'),px=640/3.56;
  for(let band=0;band<3;band++){
    const row=band*256;
    g.drawImage(gravel,0,row);
    const strip=(u,width,c)=>{g.fillStyle=c;g.fillRect(320+(u-width*.5)*px,row,width*px,256)};
    if(band)strip(0,2.54,band===2?'#46413e':'#aaa69c');
    for(const u of [-.755,.755]){
      if(band)strip(u,.34,'#524739');
      strip(u,.186,'#473930');strip(u,.119,'#7e6552');
      strip(u,.083,'#b3bab9');strip(u-.024,.024,'#f3f1df')
    }
  }
  return tile
}
function prepareScene(){
  rng=random(state.seed^5245);
  if(scenery.seed!==state.seed||scenery.atlas?.towers.length!==towns.length){
    scenery.sky=panorama(2100,520);scenery.gravel=groundTexture();scenery.rail=railTexture(scenery.gravel);scenery.fill=fillTexture(scenery.gravel);scenery.grass=groundTexture(true);
    scenery.fir=foliage('fir');scenery.oak=foliage('oak');scenery.snowFir=snowyTree(scenery.fir);scenery.snowOak=snowyTree(scenery.oak);scenery.bank=bankTexture();
    scenery.houses=Array.from({length:16},(_,i)=>facade(i));scenery.atlas=districtAtlas();scenery.seed=state.seed
  }
  let l=trip.l;
  enterWeather();
  trip.traffic=timetable(l);
  trip.works=structures(l,gradeProfile(l),trip.traffic);trip.grade=trip.works.grade;
  trip.spans=trip.works.tunnels;
  trip.spans.forEach((s,i)=>s.number=l.a>l.b?trip.spans.length-i:i+1);
  trip.forks=turnoutEvents(l);
  for(const f of trip.forks)trip.works.flatten(f.lo,f.hi,115);
  trip.fields=surroundings(l);
  trip.crowdA=crowd(l.a,l);trip.crowdB=crowd(l.b,l);
  // Also render towns passed without a scheduled stop.
  trip.neighborhoods=l.points.map(p=>{
    let nearest=null,level=0;
    for(const t of towns){
      const f=1-Math.hypot(p.x-t.x,p.y-t.y)/(5.8+t.pop*.48);
      if(f>level){nearest=t;level=f}
    }
    return nearest?{id:nearest.id,level}:null
  });
  trip.styles=towns.map(localArchitecture);
  trip.relief=planRelief(l);trip.horizon=null;
  trip.fields.forEach((field,i)=>field.frost=.5*(trip.relief[i][0].snow+trip.relief[i][1].snow));
  trip.streets=planStreets(l);trip.mileage=streetMileage(trip.traffic.total);
  trip.corridor=corridorPlan(l);
  trip.details=districtPlan(l);
  trip.overpasses=[];
  for(const [j,items] of trip.details)for(const item of items){
    if(item.type==='walk'||item.type==='flyover')trip.overpasses.push({m:j*3,type:item.type})
  }
  trip.plants=industrialSites(l);
  trip.blocks=planBlocks(l);trip.infill=stationDistricts(l);
  trip.life=routeLife(l);
  trip.banks=new Map();
  for(const g of trip.life.gates)trip.works.flatten(g.m-12,g.m+12,102);
  // Project horizontal alignment with a smoothed heading to avoid jumps at sample boundaries.
  let angles=[];
  for(let m=0;m<Math.ceil(l.len*OPTICAL/10)+2;m++){
    let h=direction(l,m*10/OPTICAL),last=angles.at(-1)??h;
    angles.push(last+Math.atan2(Math.sin(h-last),Math.cos(h-last)))
  }
  // Junction bends are already in the measured alignment. Never add a
  // second artificial turn at the nominal map intersection.
  trip.bends=angles
}
// A section begins at its first sample and ends at the start of the next one.
// Use the same boundaries for the ground, scenery, portal arches and instruments.
function sceneIndex(l,d){
  let a=0,b=l.points.length;
  while(a<b){const i=(a+b)>>1;if(l.points[i].len<=d)a=i+1;else b=i}
  return max(0,a-1)
}
function drawDrive(){
  const {l,d,bends}=trip,position=d*OPTICAL;
  trip.streetSky=streetWeather();
  let w=min(1750,view.clientWidth),h=round(w*view.clientHeight/view.clientWidth);
  if(view.width!==w||view.height!==h){view.width=w;view.height=h}
  use(view);ctx.imageSmoothingEnabled=true;
  const F=min(w*.83,h*.93),eye=2.65,half=w*.5,near=.95;
  const pitch=trip.grade(d)*.001;
  const horizon=h*.407+pitch*F*1.23;
  const angle=z=>{
    const k=clamp(z*.1,0,bends.length-1),i=Math.floor(k);
    return bends[i]+((bends[i+1]??bends[i])-bends[i])*(k-i)
  };
  const curve=new Float32Array(limitZ+3),rise=new Float32Array(limitZ+3),shift=new Float32Array(limitZ+3),theta=angle(position);
  // Station turnout and roadbed are evaluated at world distances, independent of frame rate.
  const originShift=runningOffset(position);
  const yaw=(runningOffset(position+2)-originShift)/2;
  const rows=new Float32Array(limitZ+3),groundRows=new Float32Array(limitZ+3);
  groundRows[0]=h*30;
  rows[0]=h*10;
  for(let j=1;j<curve.length;j++){
    curve[j]=curve[j-1]+clamp(angle(position+j)-theta,-.38,.38)*.62-yaw;
    shift[j]=runningOffset(position+j)-originShift;
    rise[j]=rise[j-1]+trip.grade(d+j/OPTICAL)*.00175;
    // Inverse perspective for the scanline ground. Clamp distant crests to prevent folding.
    rows[j]=min(rows[j-1]-.001,horizon+(eye-rise[j])*F/j);
    groundRows[j]=min(groundRows[j-1]-.001,rows[j]+trip.works.height(position+j)*F/j)
  }
  function point(z){
    z=clamp(z,near,limitZ);
    const s=F/z,i=Math.floor(z),cross=blend(shift[i],shift[i+1],z-i);
    return {x:half+(blend(curve[i],curve[i+1],z-i)+cross)*s,y:blend(rows[i],rows[i+1],z-i),s,z}
  }
  function groundPoint(z){
    const p=point(z),i=Math.floor(p.z);
    p.y=blend(groundRows[i],groundRows[i+1],p.z-i);
    return p
  }
  if(!trip.spans.some(s=>s.a<=position&&s.b>position+limitZ))skyline(w,h,F,rows[limitZ],theta+yaw);
  // Project the ridge well beyond the limit for catenary and track details.
  const approach=trip.spans.find(s=>s.b>position&&s.a<position+2650);
  if(approach&&approach.a-position>=limitZ){
    const z=approach.a-position,p=point(limitZ);
    let turn=curve[limitZ];
    for(let k=limitZ;k<z;k+=10)turn+=min(10,z-k)*(clamp(angle(position+k)-theta,-.38,.38)*.62-yaw);
    const front={x:half+turn*F/z,y:p.y,s:F/z};
    approachRidge(approach,front,z);
    if(z<1050){
      const mate=projectSide(front,-trackGap(approach.a));
      ctx.save();ctx.globalAlpha=smooth((1050-z)/550);
      for(const q of [front,mate]){
        ctx.beginPath();borePath(q);ctx.fillStyle='#12171b';ctx.fill()
      }
      portalWall(front,mate,approach.face,approach.number);
      ctx.restore()
    }
  }
  const waterRow=shoreRenderer(l,position,w,rows[limitZ],F);
  const frameLife=lifeFrame(position,point),rapid=motorwayFrame(position);
  const bridges=trip.corridor.crossings.filter(b=>b.m>position-12&&b.m<position+limitZ);
  const forks=trip.forks.filter(f=>f.hi>=position&&f.lo<=position+limitZ);
  const indexAt=z=>sceneIndex(l,(position+z)/OPTICAL);
  let terrainAt=z=>l.points[indexAt(z)].t;
  let remain=(l.len-d)*OPTICAL;
  const gravel=scenery.gravel,grass=scenery.grass;
  const tunnel=terrainAt(0)===2;
  let y0=Math.floor(rows[limitZ]),zi=limitZ,gi=limitZ;
  for(let y=y0;y<h;y++){
    while(zi>1&&rows[zi-1]<y)zi--;
    const z=zi-sat((y-rows[zi])/(rows[zi-1]-rows[zi])),{s,x}=point(z),m=z+position;
    while(gi>1&&groundRows[gi-1]<y)gi--;
    const gz=gi-sat((y-groundRows[gi])/(groundRows[gi-1]-groundRows[gi]));
    const gp=point(gz),gm=position+gz,idx=indexAt(gz),surfaceType=l.points[idx].t;
    const field=trip.fields[idx],next=trip.fields[idx+1]||field,t=terrainAt(z);
    const f=sat((gm/OPTICAL-l.points[idx].len)/max(.00001,(l.points[idx+1]?.len??l.len)-l.points[idx].len));
    const a=round(s*1.78)+1,screen=Math.floor(m*12.5)%256;
    box(0,y,w,1,surfaceType===2?'rgb('+landRGB[surfaceType].join(' ')+')':mixLand(field.color,next.color,f));
    let visible=sat((y-y0)/35),span=round(640/(1+s*.009));
    if(surfaceType!==2){
      ctx.globalAlpha=.32*visible;
      ctx.drawImage(grass,round((640-span)*.5),screen,span,1,0,y,w,1);
      ctx.globalAlpha=1
    }
    if(surfaceType!==2){
      const cold=settled(blend(field.frost,next.frost,f));
      if(cold>.002){ctx.globalAlpha=cold*.94;box(0,y,w,1,'#e2edf2');ctx.globalAlpha=1}
    }
    if(trip.neighborhoods[idx])streetVerge(trip.neighborhoods[idx],y,w,idx,f);
    if(surfaceType!==2)waterRow(gp,y,gm,screen,gravel,groundRows[limitZ]);
    if(t===2)box(x-12.6*s,y,16*s,1,'#3a3c3c');
    else if(t===3||t===9||elevatedAt(m)>.25)box(x-(spacing+2.85)*s,y,(spacing+5.7)*s,1,'#777670');
    else embankment(x,y,s,m,trip.works.height(m));
    if(y<=y0+1)continue;
    if(t!==2&&s>1.4){
      ctx.globalAlpha=.45;
      const gap=trackGap(m);
      ctx.drawImage(gravel,144,screen,240,1,x-(gap-1.7)*s,y,(gap-3.4)*s,1);
      ctx.globalAlpha=1
    }
    const deck=frameLife.nearGates.find(g=>abs(m-g.m)<4.5);
    if(deck)box(x-(spacing+1.94)*s,y,(spacing+3.88)*s,1,'#6c7070');
    const offsets=turnout(m);offsets.push(0);
    if(offsets.length>2&&t!==2&&s>1){
      const left=min(...offsets)-1.7,right=max(...offsets)+1.7;
      ctx.globalAlpha=.74;
      ctx.drawImage(gravel,0,screen,640,1,x+left*s,y,(right-left)*s,1);
      ctx.globalAlpha=1
    }
    for(const f of forks){
      const delta=(m-f.m)*(f.forward?1:-1);
      if(delta>0&&delta<f.reach){
        offsets.unshift(forkAxis(f,delta,0));
        if(!f.fly||delta<345||delta>1404)offsets.unshift(forkAxis(f,delta,1))
      }
    }
    if(!deck&&offsets.length===2&&s>=21){
      const phase=m%.67,row=screen+(phase<.042?512:phase<.25?256:0);
      for(const lateral of offsets){
        const center=x+lateral*s;
        if(center+a>=0&&center-a<=w)ctx.drawImage(scenery.rail,0,row,640,1,center-s*1.78,y,s*3.56,1)
      }
    }else{
      for(const lateral of offsets){
        const center=x+lateral*s;
        if(center+a<0||center-a>w)continue;
        if(deck){
          box(center-1.23*s,y,s*2.46,1,abs(m-deck.m)%1.5<.088?'#474d50':'#858681');
          for(const sign of [-1,1])box(center+(sign*.755-.143)*s,y,.286*s,1,'#272e30')
        }else ctx.drawImage(gravel,0,screen,640,1,round(center)-a,y,a*2,1);
      }
      for(const lateral of offsets){
        const u=center=>center*s+x;
        if(abs(x+lateral*s-half)>half+a)continue;
        const sleeper=m%.67;
        if(!deck&&sleeper<.25)box(u(lateral-1.27),y,s*2.54,1,sleeper<.042?'#46413e':'#aaa69c')
      }
      for(const lateral of offsets){
        const center=x+lateral*s;
        if(center+a<0||center-a>w)continue;
        for(const side of [-1,1]){
          const u=center+side*s*.755;
          if(!deck&&m%.67<.25)box(u-.17*s,y,.34*s,1,'#524739');
          box(u-.088*s,y,.176*s+1,1,'#473930');
          box(u-.056*s,y,.113*s+1,1,'#7e6552');
          box(u-.038*s,y,.077*s+1,1,'#b3bab9');
          box(u-.035*s,y,.022*s+1,1,'#f3f1df')
        }
      }
    }
    if(t===2){
      ctx.globalAlpha=clamp(.32+z*.011,.32,.96);box(x-12.6*s,y,16*s,1,'#090f15');ctx.globalAlpha=1
    }
  }
  const bore=span=>drawBore(span,point,position,near,w,h);
  const spans=trip.spans.filter(s=>s.b>position+near&&s.a<position+limitZ).reverse();
  let portals=0;
  // Lower scenery can project into the deck footprint when the cab is high.
  // Clip it against the actual projected edges, including bends and crests.
  const outsideRail=new Path2D();
  outsideRail.rect(0,0,w,h);
  const rim=[];
  for(let z=1;z<=limitZ;z+=max(1,Math.floor(z/25))){
    const p=point(z),edge=[3,9].includes(terrainAt(z))||elevatedAt(position+z)>.25?2.81:1.89;
    rim.push([p.x-(trackGap(position+z)+edge)*p.s,p.y,p.x+edge*p.s])
  }
  outsideRail.moveTo(rim[0][0],rim[0][1]);
  for(const [left,y] of rim)outsideRail.lineTo(left,y);
  for(const [,y,right] of rim.reverse())outsideRail.lineTo(right,y);
  outsideRail.closePath();
  for(let j=Math.floor((position+limitZ)/3);j*3>position+near;j--){
    let z=j*3-position;
    while(portals<spans.length&&z<spans[portals].a-position){ctx.globalAlpha=1;bore(spans[portals++])}
    let t=terrainAt(z);if(t===2)continue;
    const rail=point(z);
    let p=groundPoint(z),{x,y,s}=p;
    const m=j*3,yard=yardAt(m),from=yard.home===trip.traffic.start;
    const station=yard.distance<yard.home.extent,hood=trip.neighborhoods[indexAt(z)];
    ctx.globalAlpha=smooth((limitZ-z)/190)*(.99-.23*(z/limitZ)**2);
    const actors=frameLife.actors.get(j);
    const overWater=t===3||t===9;
    const fastRoad=rapid.roads.find(h=>m>=h.start&&m<h.end);
    const fork=forks.find(f=>m>=f.lo&&m<=f.hi);
    const roadBridge=bridges.find(b=>round((b.m+10)/3)===j);
    const viaduct=yard.home.elevated&&flyHeight(yard.distance)>.25;
    const clipped=viaduct||(!hood&&!overWater&&trip.works.height(m)>1.76)||actors?.some(a=>a.type==='boat');
    if(clipped){ctx.save();ctx.clip(outsideRail,'evenodd')}
    const clearSpan=bridges.some(b=>abs(b.m-m)<23);
    if(!overWater&&j%2===0&&z+6<limitZ){
      hillsAt(j,z,groundPoint)
    }
    if(hood&&!overWater){
      const infill=trip.infill.get(j);
      if(infill)for(const b of infill)drawDistrict(p,groundPoint(z+19),j,b)
    }
    if(t!==3&&t!==9&&!fork&&!clearSpan){
      const bands=trip.fields[indexAt(z)];
      if(j%5===0&&!fastRoad&&trip.relief[indexAt(z)][0].hill<.76){
        backRow(p,1,bands.right,hood,j);backRow(p,-1,bands.left,hood,j)
      }
      if(hood){
        for(const b of trip.blocks.get(j)||[])drawBlock(p,groundPoint,b);
        if(trip.streets[indexAt(z)]){
          const q=groundPoint(z+3);
          for(const side of [-1,1])streetSurface(p,q,side,m,hood.id)
        }
      }
      if(!fastRoad&&!frameLife.nearGates.some(g=>abs(m-g.m)<14))localDetails(trip.details.get(j),p,groundPoint)
    }
    if(fork){
      // Leave an open sight line along the third track.
      if(!hood&&j%6===0)for(const side of [-1,1]){
        const u=side*(32+noise(j,side,7)*32),d=(m-fork.m)*(fork.forward?1:-1);
        if(d>0&&(abs(u-forkAxis(fork,d,0))<28||abs(u-forkAxis(fork,d,1))<28)||trip.fields[indexAt(z)][side===1?'right':'left'][1].water<1)continue;
        const size=(8+noise(side,j,2)*6)*s;
        if(t!==5)drawWoods(j,snowAt(m,side),x+u*s-size*1.8,y-size,size*3.6,size)
      }
      countrySwitch(fork,m,point,position,j,groundPoint)
    }
    if(roadBridge)expressBridge(roadBridge,point,position);
    if(yard.home.leads.length&&(m<trip.traffic.total||yard.home===trip.traffic.beyond)){
      if(!hood&&yard.distance>395&&yard.distance<1260&&j%8===0){
        for(const side of [-1,1]){
          const shift=side*(75+noise(j,side,7)*52);
          if(yard.home.leads.some(b=>abs(shift-leadAxis(b,m))<32))continue;
          const size=(9+noise(j,side,1)*9)*s;
          drawWoods(j,snowAt(m,side),x+shift*s-size*2,y-size,size*4,size)
        }
      }
      branchingRails(rail,point,groundPoint,m,yard,j)
    }
    if(actors)for(const actor of actors)if(!actor.lane&&actor.type!=='bird'&&actor.type!=='gate')drawStreetActor(actor,position,groundPoint);
    if(t===3||t===9||viaduct){
      if(clipped)ctx.restore();
      bridgeFurniture(rail,point(z+3.05),m,j);
    }else{
      if(!fork&&!clearSpan)for(let side of [-1,1]){
        const off=roadside(m,side);
        const sideP=projectSide(p,off),sideQ=projectSide(groundPoint(z+3.04),roadside(m+3.04,side));
        const x=sideP.x;
        if(hood){
          if(station){
            stationView(rail,point(z+3.04),j,yard,from,position,remain,point,side);
            continue
          }
          if(yard.home.leads.length&&yard.distance>375&&yard.distance<1320){
            if(yard.home.leads.every(b=>[false,true].every(mate=>
              side*leadAxis(b,m,mate)<side*off+1||side*leadAxis(b,m,mate)>side*off+14))){
              const v=x+side*6.5*s,u=sideQ.x+side*6.5*sideQ.s;
              shape([v,y,v,y-s*1.15,u,sideQ.y-sideQ.s*1.15,u,sideQ.y],'#708080');
              shape([v,y-s*1.15,u,sideQ.y-sideQ.s*1.15],'#cbd4cb',true,max(1,s*.12));
              if(j%5===1&&streetBend(m)>26)townTree(districtAt(hood.id,m,side),x+side*8.4*s,y,s*(3.8+noise(m,side,1)*2),j)
            }
            continue
          }
          if(m>trip.traffic.total||!trip.streets[indexAt(z)])continue;
          const q=sideQ;
          if(j%8===0&&streetBend(m)<1){
            const u=x+side*8.4*s;
            box(u,y-5.8*s,.1*s,5.8*s,'#556363');
            box(u,y-5.8*s,side*1.31*s,.12*s,'#374852');
            box(u+side*.74*s,y-5.72*s,side*.63*s,.16*s,'#ffe5ae');
            streetLamp(u+side*s,y-5.6*s,s)
          }
          for(const height of [.38,.82]){
            shape([x+side*4.3*s,y-s*height,q.x+side*4.3*q.s,q.y-height*q.s],'#5a6565',true,max(.65,.06*s))
          }
          box(x+side*4.3*s,y-.96*s,.073*s,.96*s,'#455455');
          if(j%6!==1)continue;
          const size=s*3.4;
          const district=districtAt(hood.id,m,side);
          townTree(district,x+side*5.6*s,y,size*(district.style==='sand'?1.67:1.15),j);
          continue
        }
        const bands=side===1?trip.fields[indexAt(z)].right:trip.fields[indexAt(z)].left;
        if(frameLife.nearGates.some(g=>abs(m-g.m)<6))continue;
        if(fastRoad?.side===side){
          motorwaySlice(fastRoad,j,rapid,groundPoint,position);continue
        }
        const lane=frameLife.rural(m,side);
        if(t===0)farmland(sideP,sideQ,side,m,bands,j,lane);
        if(lane){
          countryRoad(p,groundPoint(z+3),side,m,lane);
          if(actors)for(const actor of actors)if(actor.lane===lane)drawStreetActor(actor,position,groundPoint);
        }
        if(frameLife.nearGates.some(g=>abs(m-g.m)<31))continue;
        const bank=trip.relief[indexAt(z)][side<0?0:1];
        const thick=bank.hill>.54&&t!==6?0:t===1?4:t===5||t===8?0:t===6||t===0?1:2;
        for(let k=0;k<thick;k++){
          let q=noise(j*17+side*73,k*31+l.a,1);
          if(t===0&&noise(j,side*8,14)<.48)continue;
          if(q<(t===0?.72:.2)&&t!==1||bands[min(4,k+1)].water<0||bands[0].water<0)continue;
          let size=s*(3.6+5*q)*(t===6?.6:1),u=x+side*s*(4.7+k*8+noise(j*7,k,1)*(t===0?4:9));
          if(u<-size||u>w+size||bank.hill>.5&&t===6&&k>0||lane&&abs(abs(u-x)/s-localRoad(lane,m).x)<6)continue;
          ctx.fillStyle='#1e291f55';ctx.beginPath();ctx.ellipse(u-size*.2,y,size*.46,size*.064,0,0,7);ctx.fill();
          snowSprite(t===6||q<.59?scenery.fir:scenery.oak,scenery.snowFir,snowAt(m,side),u-size*.4,y-size*.95,size*.8,size)
        }
        if(t===8){
          for(let k=1;k<6;k++){
            let u=x+side*s*(2.45+noise(j*7,k*2,1)*10);
            const h=(.06+.13*noise(j*5,k*9,1))*s;
            shape([u-.11*s,y-h,u,y,u+.015*s,y-h*1.4,u+.038*s,y,u+.15*s,y-h*.76,u+.064*s,y],k%2?'#657333aa':'#c7ad50b3')
          }
        }
        if((t===5||t===6)&&bank.hill<.53){
          let u=x+side*s*(4.5+7*abs(Math.sin(j*5.7)));
          ctx.fillStyle=t===6?'#9daeb4':'#bb864f';ctx.beginPath();ctx.ellipse(u,y,s*.42,s*.26,0,0,7);ctx.fill()
        }
      }
      if(clipped)ctx.restore();
    }
    const supports=j%10===0&&!station&&!trip.spans.some(s=>abs(s.b-m)<6||abs(s.a-m)<6)&&!clearSpan&&(!fork||abs(m-fork.m+68)>25)&&(!yard.home.leads.length||yard.distance>1260)&&
      yard.distance>yard.home.extent+255&&!frameLife.nearGates.some(g=>abs(m-g.m)<8);
    contactGrid(rail,point(z+3),m,m+3,yard,fork,supports);
    if(actors)for(const actor of actors)if(actor.type==='bird'||actor.type==='gate')drawStreetActor(actor,position,point);
    ctx.globalAlpha=1
  }
  while(portals<spans.length)bore(spans[portals++]);
  for(const item of trainPositions(position)){
    if(tunnel)continue;
    let portal=null;
    const mouth=spans.at(-1);
    if(mouth&&item.z+126>=mouth.a-position){
      const z=mouth.a-position,path=new Path2D();
      borePath(projectSide(point(z),-trackGap(mouth.a)),boreRadius,path);path.closePath();
      portal={z,path}
    }
    train(item.z,item.style,item.parked,point,position,item.lead,portal)
  }
  if(tunnel)mist(half,horizon+h*.25,h*.41,'rgba(253,232,174,.13)');
  const inside=trip.spans.find(a=>a.a<=position&&a.b>=position);
  const cover=inside?sat(min(position-inside.a,inside.b-position)/16):0;
  atmosphere(w,h,horizon,cover);
  // Windshield lining, reflections and two wiper arms.
  ctx.fillStyle=gradient(0,h,['#10304365','#def6fc08','#fbecbc02','#0d253722']);ctx.fillRect(0,0,w,h);
  for(let side of [-1,1]){
    ctx.save();if(side===1){ctx.translate(w,0);ctx.scale(-1,1)}
    shape([0,0,.061*w,0,.022*w,h,0,h],'#121e24');
    shape([0,0,.05*w,0,.01*w,h,0,h],'#37464d');
    shape([.062*w,0,.024*w,h],'#96a4a1',true,2);
    let base=h-$('#dash').offsetHeight*w/view.clientWidth;
    if(weatherLevel('雨')>.001){
      ctx.translate(.205*w,base);ctx.rotate((.5-.5*Math.cos(trip.clock*4))*1.16*smooth(weatherLevel('雨')*1.35));ctx.translate(-.205*w,-base)
    }
    shape([.205*w,base,.119*w,base-.098*h,.096*w,base-.31*h],'#172125',true,5);
    shape([.119*w,base-.1*h,.079*w,base-.49*h],'#19272c',true,7);
    shape([.119*w,base-.1*h,.079*w,base-.49*h],'#556369',true,1.4);
    ctx.restore()
  }
}
