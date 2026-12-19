'use strict';
// One longitudinal profile for physics, the cab, the roadbed and the waterline.
// All distances below use the same visual metres as track projection.
function structures(l,base,traffic=null){
  const total=l.len*OPTICAL,step=5,n=Math.ceil(total/step);
  const lift=new Float32Array(n+1),mix=new Float32Array(n+1),flat=new Float32Array(n+1);
  const bridges=[],tunnels=[];
  for(let i=0;i<l.points.length;){
    const start=l.points[i],t=start.t,wet=t===3||t===9;
    let sea=t===9;
    i++;
    if(!wet&&t!==2)continue;
    while(i<l.points.length&&(wet?[3,9].includes(l.points[i].t):l.points[i].t===2)){
      sea||=l.points[i].t===9;i++
    }
    const a=start.len*OPTICAL,b=(l.points[i]?.len??l.len)*OPTICAL;
    if(!wet){tunnels.push({a,b});continue}
    const height=sea?12.8:9.6,ramp=sea?610:485;
    bridges.push({a,b,ramp,height,sea})
  }
  // A chain of short islands is crossed at deck height without dipping at each shore.
  const decks=[];
  for(const span of bridges){
    const last=decks.at(-1);
    if(!last||span.a-last.b>=last.ramp+span.ramp)decks.push({...span});
    else{
      last.b=span.b;last.height=max(last.height,span.height);
      last.ramp=max(last.ramp,span.ramp)
    }
  }
  for(const {a,b,height,ramp} of decks){
    for(let i=max(0,Math.floor((a-ramp-150)/step));i<=min(n,Math.ceil((b+ramp+150)/step));i++){
      const m=i*step,d=max(0,a-m,m-b);
      const f=smooth(1-d/ramp);
      lift[i]=max(lift[i],height*f);mix[i]=max(mix[i],smooth((ramp+140-d)/140))
    }
  }
  if(traffic)for(const home of traffic.homes||[traffic.start,traffic.end]){
    if(!home.elevated)continue;
    const center=home.center??(home===traffic.start?0:total),dir=home.sense??(home===traffic.start?1:-1);
    for(let i=0;i<=min(n,Math.ceil(1530/step));i++){
      const j=round(center/step)+dir*i;
      if(j<0||j>n)break;
      const d=abs(j*step-center);
      lift[j]=max(lift[j],flyHeight(d));
      mix[j]=max(mix[j],smooth((1530-d)/120))
    }
  }
  // Taper the ballast bed to ground level at stations, tunnel portals and crossings.
  function flatten(a,b,width){
    for(let i=max(0,Math.floor((a-width)/step));i<=min(n,Math.ceil((b+width)/step));i++){
      const d=max(a-i*step,i*step-b,0);
      flat[i]=max(flat[i],1-smooth(d/width))
    }
  }
  flatten(0,585,215);flatten(total-585,total,215);
  for(const v of traffic?.via||[])flatten(v.center-585,v.center+585,215);
  for(const s of tunnels)flatten(s.a,s.b,125);
  const sample=(arr,m)=>{
    const u=clamp(m/step,0,n),i=Math.floor(u);
    return blend(arr[i],arr[min(n,i+1)],u-i)
  };
  const grade=d=>{
    const m=d*OPTICAL,f=sample(mix,m);
    if(f===0)return base(d);
    const slope=(sample(lift,m+10)-sample(lift,m-10))/(20*.00175);
    return clamp(blend(base(d),slope,f),-24,24)
  };
  const height=m=>(1-sample(flat,m))*(1.25+.32*Math.sin(m*.0042)+.17*Math.sin(m*.012))+sample(lift,m);
  const stage=m=>{
    if(sample(lift,m)<.08)return '';
    const delta=sample(lift,m+8)-sample(lift,m-8);
    return delta>.004?'上桥':delta<-.004?'下桥':''
  };
  return {height,stage,grade,bridges,tunnels,flatten}
}
// The sunlit and shaded ballast faces have a fixed material profile.
// Cache the albedo, strata and foot shadow, then project the variable width.
function fillTexture(gravel){
  const c=surface(320,512),g=c.getContext('2d');
  for(let i=0;i<2;i++){
    const y=i*256;
    const light=g.createLinearGradient(i?0:320,0,i?320:0,0);
    light.addColorStop(0,i?'#82765e':'#cfb998');
    light.addColorStop(.23,i?'#685e4d':'#b19776');
    light.addColorStop(.62,i?'#564f45':'#a39175');
    light.addColorStop(.84,i?'#453f38':'#817460');
    light.addColorStop(1,i?'#333b30':'#66674b');
    g.fillStyle=light;g.fillRect(0,y,320,256);
    g.globalAlpha=.27;g.drawImage(gravel,0,0,320,256,0,y,320,256);g.globalAlpha=1
  }
  return c
}
// Both edges use a stable rock face and a narrow light-catching shoulder.
// The slope grows wider with fill height, but remains clear of the access road.
function embankment(x,y,s,m,drop){
  const gap=trackGap(m);
  if(drop<.02&&gap===spacing)return;
  const face=min(3.25,drop*1.52)*s,edge=1.92*s,screen=Math.floor(m*4)%256;
  box(x-(gap+1.91)*s,y,(gap+3.82)*s,1,'#92897a');
  if(drop<.02)return;
  for(const side of [-1,1]){
    const root=x+(side===1?0:-gap)*s,lip=root+side*edge;
    const width=max(1,round(face)),left=round(side<0?lip-face:lip);
    const shade=side===1;
    if(shade){
      const shadow=face*(.63+.45*min(1,drop));
      box(lip+face,y,shadow,1,'#1420294f');
      box(lip+face+shadow,y,shadow*.28,1,'#16243529')
    }
    ctx.drawImage(scenery.fill,0,screen+(shade?256:0),320,1,left,y,width+1,1);
    box(lip-side*.21*s,y,side*.27*s,1,'#d2c6a8');
    box(lip+side*.08*s,y,side*.11*s,1,'#493f34')
  }
}
function bridgeFurniture(p,q,m,j){
  const {x,y,s}=p;
  for(const side of [-1,1]){
    const off=side===1?2.49:-spacing-2.49;
    const ax=x+s*off,bx=q.x+q.s*off;
    const band=(a,b,color)=>shape([ax,y-a*s,bx,q.y-a*q.s,bx,q.y-b*q.s,ax,y-b*s],color);
    band(-.18,.31,'#747a7c');band(.25,.34,'#e1d9c8');
    if(j%4===0)band(.03,.22,'#333e45');
    box(ax-.058*s,y-1.35*s,.116*s,1.39*s,'#445761');
    for(let k=0;k<3;k++)band(.46+k*.397,.514+k*.397,k===2?'#e9ab45':'#52646e');
    if(j%12===0){
      box(ax-.085*s,y-1.52*s,.17*s,.35*s,'#f8e4b1');
      box(ax-.085*s,y-1.47*s,.17*s,.14*s,'#ef8034')
    }
  }
}
function roadAxis(m,side,lane){
  const shoulder=roadside(m,side);
  if(lane)return shoulder+side*localRoad(lane,m).x;
  return shoulder+side*(12.8+streetBend(m))
}

// Industrial parcels sit just inside the outer part of an urban neighbourhood.
// Use a separate generator so the placement never changes traffic or weather.
function industrialSites(l){
  const list=[],randomSite=random(state.seed^Math.imul(l.a+l.b+1,77809));
  for(let i=0;i<l.points.length;i++){
    const hood=trip.neighborhoods[i],p=l.points[i];
    if(!hood||hood.level<.21||hood.level>.48||towns[hood.id].pop<8)continue;
    const m=round(p.len*OPTICAL/3)*3;
    if(!frontageClear(m,48)||min(m,l.len*OPTICAL-m)<1000||m-(list.at(-1)?.m??-900)<900)continue;
    if([2,3,9].includes(p.t)||randomSite()>.29)continue;
    const first=randomSite()<.5?1:-1;
    for(const side of [first,-first]){
      const fields=trip.fields[i][side===1?'right':'left'];
      if(!fields.slice(0,4).every(f=>f.water>2&&f.t!==2)||trip.works.height(m)>1.76)continue;
      const site={m,side,id:hood.id,kind:Math.floor(randomSite()*3)};
      list.push(site);
      const j=m/3;
      if(!trip.details.has(j))trip.details.set(j,[]);
      trip.details.get(j).push({type:'plant',site});break
    }
  }
  return list
}
function industrialPark(p,point,site){
  const {kind,side,id}=site,q=point(p.z+42);
  const x=p.x+(roadAxis(site.m,side)+side*6)*p.s,u=q.x+(roadAxis(site.m+42,side)+side*6)*q.s;
  const trim=['#376e80','#966043','#416762'][kind],town=towns[id].name.slice(0,-1);
  const roof=['#718997','#a16856','#598580'][kind];
  ctx.save();
  // Angled warehouse wall, clerestory windows, loading doors and roof trusses.
  const stripe=(a,b,c)=>shape([x,p.y-a*p.s,u,q.y-a*q.s,u,q.y-b*q.s,x,p.y-b*p.s],c);
  stripe(0,10.4,'#9c9e98');stripe(6.48,8.45,'#3f5866');stripe(.1,.9,trim);
  for(let i=0;i<13;i++){
    const f=i/13,v=blend(x,u,f),y=blend(p.y,q.y,f),s=blend(p.s,q.s,f);
    box(v,y-10.4*s,.32*s,10.4*s,'#e0ddcd');
    if(i%4===1)box(v,y-5*s,(u-x)*.057,5*s,'#65717a')
  }
  ctx.translate(x,p.y);ctx.scale(side*p.s,p.s);
  const rect=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(a,b,w,h)};
  const tank=(a,h,r)=>{
    const g=ctx.createLinearGradient(a-r,0,a+r,0);
    g.addColorStop(0,'#727f80');g.addColorStop(.42,'#e8e6dd');g.addColorStop(1,'#959e9c');
    rect(a-r,-h,2*r,h,g);shape([a-r,-h,a,-h-2.45,a+r,-h],'#939da0');
    for(let j=2;j<h;j+=3.1)rect(a-r,-j,r*2,.18,'#56666b');
    rect(a+r*.52,-h,.16,h,'#3d525b')
  };
  for(let i=0;i<3;i++)tank(22+i*6,16+i%2*2.65,3.1);
  for(let j=0;j<(kind===0?2:1);j++){
    const a=9.2+j*7.5,h=34+kind*2-j*7;
    for(let i=0;i<11;i++){
      const r=1.62-.07*i;
      rect(a-r,-h+(10-i)*h/11,r*2,h/11+.05,i<4?'#9e9388':i%2?'#f2e3c9':'#b45137');
      rect(a+r*.26,-h+(10-i)*h/11,r*.74,h/11+.05,'#192a3944')
    }
    rect(a-1.14,-h-.27,2.28,.39,'#3e474b');
    disk(a,-h-.38,.17,'#ff8c64');
    for(let i=0;i<22;i++){
      const f=((i+trip.clock*3.3)%22)/22;
      disk(a+f*13+Math.sin(f*9+j)*f*1.3,-h-1-10*f,.81+f*3.3,'rgba(232,235,230,'+(.28*(1-f))+')')
    }
  }
  rect(0,-10.55,22,10.55,'#d2cfbf');
  for(let i=0;i<22;i+=.7)rect(i,-10.55,.065,10.55,'#8f92896b');
  for(let i=0;i<3;i++){
    const a=i*7.33;
    shape([a,-10.5,a+5.9,-13.8,a+7.33,-10.5],roof);
    shape([a+1.5,-10.6,a+5.6,-12.85,a+5.6,-10.6],'#455864');
    rect(a+.85,-5.51,5.46,5.51,'#374751');
    for(let k=0;k<7;k++)rect(a+1,-5.3+k*.36,5.15,.31,'#73828a');
    rect(a+.71,-5.75,5.8,.42,trim)
  }
  rect(-.27,-10.66,22.54,.42,trim);
  rect(0,-9.49,22,2.68,trim);
  if(side===-1){ctx.translate(22,0);ctx.scale(-1,1)}
  ctx.fillStyle='#fff6db';ctx.font='bold 1.55px "Microsoft YaHei",sans-serif';ctx.textAlign='center';
  ctx.fillText(town+['机械制造厂','建材工业园','粮油加工厂'][kind],11,-7.58,20);
  ctx.restore()
}
