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
// 920 visual metres per route kilometre, ten times v0.3. The clock is independent.
const OPTICAL=920,limitZ=470;
function prepareScene(){
  rng=random(state.seed^5245);
  if(scenery.seed!==state.seed){
    scenery.sky=panorama(2100,520);scenery.gravel=groundTexture();scenery.grass=groundTexture(true);
    scenery.fir=foliage('fir');scenery.oak=foliage('oak');scenery.rock=cutting();
    scenery.houses=Array.from({length:16},(_,i)=>facade(i));scenery.seed=state.seed
  }
  let l=trip.l;
  trip.weather=forecast(l);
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
  // Track structures use the exact same sampled chainage as the survey.
  trip.spans=[];
  for(let p of l.points){
    let start=trip.spans.at(-1);
    if(!start||start.t!==p.t)trip.spans.push({t:p.t,a:p.len*OPTICAL,b:p.len*OPTICAL});
    else start.b=p.len*OPTICAL
  }
  trip.spans.forEach((s,i)=>s.b=trip.spans[i+1]?.a??l.len*OPTICAL);
  trip.spans=trip.spans.filter(s=>s.t===2);
  // Project horizontal alignment with a smoothed heading to avoid jumps at sample boundaries.
  let angles=[];
  for(let m=0;m<Math.ceil(l.len*OPTICAL/10)+2;m++){
    let a=atRoute(l,m*10/OPTICAL-.55),b=atRoute(l,m*10/OPTICAL+.55);
    let h=Math.atan2(b.y-a.y,b.x-a.x),last=angles.at(-1)??h;
    angles.push(last+Math.atan2(Math.sin(h-last),Math.cos(h-last)))
  }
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
  let w=min(1750,view.clientWidth),h=round(w*view.clientHeight/view.clientWidth);
  if(view.width!==w||view.height!==h){view.width=w;view.height=h}
  use(view);ctx.imageSmoothingEnabled=true;
  const horizon=h*.407,F=min(w*.83,h*.93),eye=2.48,half=w*.5,near=.95;
  const angle=z=>{
    const k=clamp(z*.1,0,bends.length-1),i=Math.floor(k);
    return bends[i]+((bends[i+1]??bends[i])-bends[i])*(k-i)
  };
  let curve=new Float32Array(limitZ+3),theta=angle(position);
  for(let j=1;j<curve.length;j++){
    curve[j]=curve[j-1]+clamp(angle(position+j)-theta,-.38,.38)*.62
  }
  function point(z){
    z=clamp(z,near,limitZ);
    let s=F/z,i=Math.floor(z);
    return {x:half+(curve[i]+(curve[i+1]-curve[i])*(z-i))*s,y:horizon+eye*s,s,z}
  }
  let skyWidth=max(w*1.36,horizon*3.6);
  ctx.drawImage(scenery.sky,(w-skyWidth)*.5+Math.sin(theta)*w*.15,0,skyWidth,horizon+2);
  const indexAt=z=>sceneIndex(l,(position+z)/OPTICAL);
  let terrainAt=z=>l.points[indexAt(z)].t;
  let remain=(l.len-d)*OPTICAL;
  const gravel=scenery.gravel,grass=scenery.grass;
  let ground=['#8b9a51','#47663d','#6b784b','#528d99','#938a56','#d2a462','#c3d7db','#608f73','#aabb55','#287d9c'];
  let current=terrainAt(0),tunnel=current===2;
  if(current===9||current===8){
    const flat=current===9?'#b0dbed':'#d4e9df';
    ctx.drawImage(scenery.sky,0,0,2100,154,0,0,w,horizon+2);
    box(0,horizon*.2,w,horizon*.81,gradient(horizon*.2,horizon,['#c8e9f000','#c7e5f172',flat]));
    for(let i=0;i<5;i++){
      const x=w*((i*.27+.052*Math.sin(theta))%1),a=w*(.03+.06*noise(i,77,1));
      ctx.fillStyle=current===9?'#608e92':'#889862';ctx.beginPath();
      ctx.ellipse(x,horizon,a,a*.097,0,Math.PI,Math.PI*2);ctx.fill()
    }
  }
  let y0=Math.floor(horizon);
  for(let y=y0;y<h;y++){
    const z=min(limitZ,F*eye/max(.001,y-horizon)),{s,x}=point(z),t=terrainAt(z),m=z+position;
    let a=round(s*1.78)+1,start=round(x)-a,screen=(Math.floor(m*12.5)%256);
    box(0,y,w,1,ground[t]);
    let visible=sat((y-y0)/35),span=round(640/(1+s*.009));
    if(t!==2&&t!==3&&t!==9){
      ctx.globalAlpha=(t>=5?.23:.57)*visible;
      ctx.drawImage(grass,round((640-span)*.5),screen,span,1,0,y,w,1);
      ctx.globalAlpha=1
    }
    if(t===3||t===9){
      ctx.globalAlpha=.12+noise(m,11,.6)*.28;
      ctx.drawImage(gravel,0,screen,640,1,0,y,w,1);ctx.globalAlpha=1;
      box(x-2.85*s,y,5.7*s,1,'#777670')
    }
    if(t===2)box(x-4*s,y,8*s,1,'#3a3c3c');
    if(trip.neighborhoods[indexAt(z)]&&![2,3,9].includes(t)){
      for(const side of [-1,1]){
        const road=x+(side===1?7:-12)*s;
        box(road,y,5*s,1,'#777c7b');
        if(m%7<3)box(road+2.42*s,y,.12*s,1,'#ffe4a3');
        box(x+(side===1?11.8:-13)*s,y,1.2*s,1,'#bfb6a6')
      }
    }
    if(y<=horizon+2)continue;
    ctx.drawImage(gravel,0,screen,640,1,start,y,a*2,1);
    // Rails, concrete sleepers and fasteners have fixed widths in scene coordinates.
    let sleeper=m% .67;
    if(sleeper<.25){
      box(x-1.27*s,y,s*2.54,1,sleeper<.042?'#46413e':'#aaa69c');
      for(let side of [-1,1])box(x+side*s*.755-s*.17,y,.34*s,1,'#524739')
    }
    for(let side of [-1,1]){
      let u=x+side*s*.755;
      box(u-.088*s,y,.176*s+1,1,'#473930');
      box(u-.056*s,y,.113*s+1,1,'#7e6552');
      box(u-.038*s,y,.077*s+1,1,'#b3bab9');
      box(u-.035*s,y,.022*s+1,1,'#f3f1df')
    }
    if(t===2){
      ctx.globalAlpha=clamp(.32+z*.011,.32,.96);box(x-4*s,y,8*s,1,'#090f15');ctx.globalAlpha=1
    }
  }
  // Draw cross sections from far to near. The opening of every arch remains transparent.
  function arch(p,extra=0){
    let r=(3.94+extra)*p.s,b=p.y-(2.92+extra)*p.s;
    ctx.moveTo(p.x-r,p.y+1);ctx.lineTo(p.x-r,b);
    ctx.arc(p.x,b,r,Math.PI,2*Math.PI);
    ctx.lineTo(p.x+r,p.y+1)
  }
  function wall(close,far,color){
    ctx.beginPath();arch(close);ctx.lineTo(far.x+3.94*far.s,far.y);
    ctx.lineTo(far.x+3.94*far.s,far.y-2.92*far.s);
    ctx.arc(far.x,far.y-2.92*far.s,3.94*far.s,0,Math.PI,true);
    ctx.lineTo(far.x-3.94*far.s,far.y);ctx.closePath();ctx.fillStyle=color;ctx.fill()
  }
  function section(p,width,color,extra=0){
    ctx.beginPath();arch(p,extra);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
  }
  function bore({a,b}){
    let z0=max(near,a-position),z1=min(limitZ,b-position);
    if(z1<=z0)return;
    let front=point(z0),back=point(z1);
    if(b-position>=limitZ){ctx.beginPath();arch(back);ctx.fillStyle='#090f15';ctx.fill()}
    let count=Math.ceil(Math.log(z1/z0)*22);
    for(let i=count-1;i>=0;i--){
      let p=point(z0*Math.pow(z1/z0,i/count)),q=point(min(z1,z0*Math.pow(z1/z0,(i+1)/count)*1.009));
      let light=clamp(1-p.z/66,.06,.88)+.6*sat(1-(b-position-p.z)/25)+.37*sat(1-(p.z+position-a)/14);
      let tone=(v)=>'rgb('+round(9+light*v)+' '+round(15+light*v)+' '+round(22+light*v)+')';
      let g=gradient(p.y-p.s*7,p.y,[tone(25),tone(72),tone(89),tone(33)]);
      wall(p,q,g)
    }
    for(let k=Math.floor((position+z1)/3);k*3>position+z0;k--){
      let p=point(k*3-position);
      section(p,max(.48,.048*p.s),'#03090d88');
      for(let side of [-1,1]){
        let x=p.x+side*p.s*3.65,y=p.y-p.s*4.28;
        if(k%4===0){
          mist(x,y,p.s*1.32,'rgba(255,210,126,.6)');
          box(x-.11*p.s,y-.08*p.s,max(2,.22*p.s),max(1,.16*p.s),'#fff7ce')
        }
      }
    }
    for(let side of [-1,1])for(let ht of [.28,.41,1.35,1.4]){
      let pts=[];
      for(let z=z0;z<z1;z=min(z1,z*1.15)){
        let p=point(z);pts.push(p.x+side*3.87*p.s,p.y-ht*p.s)
      }
      pts.push(back.x+side*3.87*back.s,back.y-ht*back.s);
      shape(pts,ht<1?'#ccac6599':'#121d25',true,1.6)
    }
    if(a-position>near){
      let {x,y,s}=front;
      // Mask only the bore. The forested bluff grows in perspective around it.
      ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);arch(front);ctx.closePath();ctx.clip('evenodd');
      ctx.globalAlpha=sat((limitZ-z0)/110);
      const width=269*s;
      ctx.drawImage(scenery.rock,x-width*.5,y-width*.4,width,width*.4);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(x-26*s,y);ctx.lineTo(x-13*s,y-7*s);ctx.lineTo(x-5*s,y-9.2*s);
      ctx.lineTo(x+5*s,y-9.2*s);ctx.lineTo(x+14*s,y-6.5*s);ctx.lineTo(x+26*s,y);ctx.closePath();
      arch(front);ctx.closePath();
      ctx.save();ctx.clip('evenodd');
      ctx.fillStyle=gradient(y-9.2*s,y,['#79796b','#706e64','#474943']);ctx.fillRect(x-26*s,y-9.2*s,52*s,9.2*s);
      for(let course=0;course<15;course++){
        const v=y-course*.65*s;
        for(let i=-12;i<=12;i++){
          const u=x+(i*2.2+course%2*1.1)*s;
          ctx.fillStyle='rgba(220,224,198,'+(.04+noise(i,course,1)*.11)+')';
          ctx.fillRect(u,v-.62*s,2.16*s,.59*s)
        }
      }
      ctx.restore();
      section(front,.9*s,'#999489',.49);section(front,.126*s,'#4c4d47',.05);
      section(front,.09*s,'#cdcbc1',.96);
      for(let i=0;i<=18;i++){
        let r=Math.PI*i/18,u=Math.cos(r)*s,v=Math.sin(r)*s;
        shape([x+u*4.03,y-3.4*s-v*4.03,x+u*4.8,y-3.4*s-v*4.8],'#5c584e',true,max(.5,s*.027))
      }
      box(x-5*s,y-9*s,10*s,.25*s,'#b7b3a7');
      for(let side of [-1,1]){
        box(x+(side*4.48-.16)*s,y-2.1*s,.32*s,2.1*s,'#333636');
        for(let j=0;j<4;j++)box(x+(side*4.48-.16)*s,y-(j*.5+.44)*s,.32*s,.24*s,'#f8c24e')
      }
    }
  }
  const spans=trip.spans.filter(s=>s.b>position+near&&s.a<position+limitZ).reverse();
  let portals=0;
  const mast=[null,null];
  function drawPost(p,side){
    const {x,y,s}=p,u=x+s*3.05*side,top=y-s*7.1;
    ctx.fillStyle='#4f5457';ctx.fillRect(u-.09*s,top,.18*s,7.1*s);
    ctx.fillStyle='#a4ada9';ctx.fillRect(u-.095*s,top,.055*s,7.1*s);
    for(let j=0;j<9;j++)box(u-.06*s,top+(.45+j*.74)*s,.1*s,.44*s,'#353e3f');
    shape([u,top+.46*s,x-.36*s*side,top+.7*s,u,top+2.04*s],'#3d4749',true,max(.75,s*.041));
    if(mast[side]){
      let prev=mast[side];
      for(let h of [5.55,6.46]){
        ctx.beginPath();ctx.moveTo(prev.x,prev.y-prev.s*h);
        ctx.quadraticCurveTo((prev.x+x)*.5,(prev.y+y-(prev.s+s)*h)*.5+(h>6?.32:0)*s,x,y-h*s);
        ctx.strokeStyle='#2c3840';ctx.lineWidth=1.25;ctx.stroke()
      }
    }
    mast[side]=p
  }
  for(let j=Math.floor((position+limitZ)/3);j*3>position+near;j--){
    let z=j*3-position;
    while(portals<spans.length&&z<spans[portals].a-position){bore(spans[portals++]);mast[-1]=null}
    let t=terrainAt(z);if(t===2)continue;
    let p=point(z),{x,y,s}=p;
    const m=j*3,from=m<105,to=abs(z-remain)<105;
    const station=from||to,hood=trip.neighborhoods[indexAt(z)];
    ctx.globalAlpha=clamp(1-(z/500)**2,.1,1);
    if(t===3||t===9){
      let q=point(z+3.05);
      for(let side of [-1,1]){
        let ax=x+s*2.46*side,bx=q.x+q.s*2.46*side;
        box(ax-.048*s,y-s*1.25,.096*s,s*1.3,'#644738');
        for(let j=0;j<3;j++)shape([ax,y-s*(.45+j*.39),bx,q.y-q.s*(.45+j*.39)],j===2?'#cf9a42':'#995c39',true,max(1,s*.064))
      }
    }else{
      for(let side of [-1,1]){
        if(hood){
          const {id,level}=hood;
          if(j%7===0&&noise(j*5,side*81,2)<.34+level*.77)
            cityBlock(p,point(z+15),side,id,j,level);
          if(!station&&j%9===0&&noise(j*8,side*46,2)>.52)
            streetCar(p,point(z+(j%4===0?9:4)),side,j);
          if(j%4===0&&!(station&&side===1)){
            const u=x+side*6.7*s;
            box(u,y-4.6*s,.082*s,4.6*s,'#556363');
            box(u-.14*s,y-4.6*s,.34*s,.2*s,'#f5df9f');
          }
          const q=point(z+3.04);
          if(station&&side===1){
            platform(p,q,j,from?l.a:l.b,from?trip.crowdA:trip.crowdB,from?-position:remain,point);
            continue
          }
          for(const height of [.38,.82]){
            shape([x+side*4.3*s,y-s*height,q.x+side*4.3*q.s,q.y-height*q.s],'#5a6565',true,max(.65,.06*s))
          }
          box(x+side*4.3*s,y-.96*s,.073*s,.96*s,'#455455');
          if(j%6!==1)continue;
          const size=s*3.4;
          ctx.drawImage(scenery.oak,x+side*5.6*s-size*.4,y-size*.95,size*.8,size);
          continue
        }
        const thick=t===1?4:t===5||t===8?0:t===6?1:2;
        for(let k=0;k<thick;k++){
          let q=Math.sin(j*784.45+side*11+k*2.17+l.a)*.5+.5;
          if(q<.2&&t!==1)continue;
          let size=s*(3.6+5*q)*(t===6?.6:1),u=x+side*s*(4.7+k*8+Math.abs(Math.sin(j*63+k*47))*9);
          if(u<-size||u>w+size)continue;
          ctx.fillStyle='#1e291f55';ctx.beginPath();ctx.ellipse(u-size*.2,y,size*.46,size*.064,0,0,7);ctx.fill();
          ctx.drawImage(t===6||q<.59?scenery.fir:scenery.oak,u-size*.4,y-size*.95,size*.8,size)
        }
        if(t===8){
          for(let k=1;k<6;k++){
            let u=x+side*s*(2.45+noise(j*7,k*2,1)*10);
            shape([u,y,u+.09*s,y-(.16+.04*k)*s,u+.12*s,y],k%2?'#687934':'#d3bf5d')
          }
        }
        if(t===5||t===6){
          let u=x+side*s*(4.5+7*abs(Math.sin(j*5.7)));
          ctx.fillStyle=t===6?'#9daeb4':'#bb864f';ctx.beginPath();ctx.ellipse(u,y,s*.42,s*.26,0,0,7);ctx.fill()
        }
      }
      if(j%10===0)drawPost(p,-1)
    }
    ctx.globalAlpha=1
  }
  if(mast[-1]&&!tunnel){
    const q=mast[-1];
    for(let ht of [5.55,6.46])shape([q.x,q.y-ht*q.s,half,-2],'#2c3840',true,1.5)
  }
  while(portals<spans.length)bore(spans[portals++]);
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
    if(trip.weather==='雨'){
      ctx.translate(.205*w,base);ctx.rotate((.5-.5*Math.cos(trip.clock*4))*1.16);ctx.translate(-.205*w,-base)
    }
    shape([.205*w,base,.119*w,base-.098*h,.096*w,base-.31*h],'#172125',true,5);
    shape([.119*w,base-.1*h,.079*w,base-.49*h],'#19272c',true,7);
    shape([.119*w,base-.1*h,.079*w,base-.49*h],'#556369',true,1.4);
    ctx.restore()
  }
}
