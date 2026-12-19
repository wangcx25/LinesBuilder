'use strict';
// Town silhouettes and woods use world coordinates, so looking back down the
// same line shows the same settlements. The horizon uses map cells (100 m).
function districtAtlas(){
  const saved=ctx;
  const towers=towns.map(t=>{
    const r=random(state.seed^Math.imul(17111,t.id+1));
    const canvas=surface(960,340);
    use(canvas);
    for(let layer=0;layer<3;layer++)for(let x=0;x<925;){
      const width=14+r()*27;
      const crest=1-abs(x/480-1);
      const height=(20+crest*(60+r()*215))*(1-layer*.3);
      const y=340-height;
      const col=['#657988','#9a9990','#b5b3a9','#92a1a8','#c9c7b9'][Math.floor(5*r())];
      box(x+5,y-6,width*.48,8,'#697b83');
      if(r()>.65)box(x+width*.4,y-17,1,18,'#516575');
      box(x,y,width,height+1,col);box(x,y,width,2,'#d5dad7');
      for(let v=y+5;v<339;v+=7){
        box(x+2,v,width-4,4,'#455e71');
        if(r()>.48)box(x+4,v,5,3,'#c4d2d1')
      }
      for(let u=5;u<width;u+=6)box(x+u,y+2,2,height,col);
      box(x+width*.65,y,width*.35,height+1,'#132f455c');
      x+=width*(.76+r()*.72)
    }
    return canvas
  });
  const groves=snow=>Array.from({length:4},(_,k)=>{
    const c=surface(768,150);use(c);
    const r=random(834+k);
    for(let a=0;a<110;a++){
      const x=r()*713,h=(48+83*r())*(1-abs(x/715-.5)*.55);
      const fir=k===0||k===2&&r()<.52;
      const tree=fir?(snow?scenery.snowFir:scenery.fir):(snow?scenery.snowOak:scenery.oak);
      ctx.drawImage(tree,x,150-h,h*.78,h*1.09)
    }
    return c
  });
  const woods=groves(false),snowWoods=groves(true);
  ctx=saved;return {woods,snowWoods,towers}
}
function distantDistricts(w,F,y,origin,cs,sn){
  const layers=[];
  function add(x,z,pic,width,height,tint,snow=0,frozen=null){
    if(z<1.5||z>151||abs(x)>z*w/(2*F)+width)return;
    const s=F/z,opacity=smooth((z-1.5)/4)*smooth((151-z)/96)*tint;
    if(opacity>.015)layers.push({x:w*.5+x*s,z,pic,width:width*s,height:height*s,opacity,snow,frozen})
  }
  for(const t of towns){
    const a=t.x-origin.x,b=t.y-origin.y,z=a*cs+b*sn;
    if(z<1.5||z>151)continue;
    // A ridge between the train and a town gradually obscures the skyline.
    let ridge=0;
    for(let f=.1;f<1;f+=.08){
      const rise=fieldAt(origin.x+a*f,origin.y+b*f).z-blend(origin.h,altitude(t.x,t.y),f);
      ridge=max(ridge,rise)
    }
    const size=t.pop>=9?.52+t.pop*.072:.18+t.pop*.03;
    add(b*cs-a*sn,z,scenery.atlas.towers[t.id],min(z*.97,6+t.pop*.45),min(z*.19,size*1.19),.83*(1-smooth((ridge-130)/520)))
  }
  // Sample a fixed grid of actual land, omitting water, ice fields and bare peaks.
  for(let u=Math.floor(origin.x/4)-15;u<=Math.floor(origin.x/4)+15;u++){
    for(let v=Math.floor(origin.y/4)-15;v<=Math.floor(origin.y/4)+15;v++){
      const a=u*4-origin.x,b=v*4-origin.y,z=a*cs+b*sn,x=b*cs-a*sn;
      if(z<2||z>55||abs(x)>w*z/(2*F)+6)continue;
      const i=cell(u*4,v*4),type=land[i],k=noise(u*7,v*7,1);
      if(abs(u*4-W/2)>=MW*.5-1||abs(v*4-H/2)>=MH*.5-1||water[i]<1)continue;
      if(habitat[i]!==5&&(type===1||type===4||type===0&&k>.62||type===8&&k>.94||type===6&&k>.64))
        {
          const j=Math.floor(k*3.99);
          let cold=0;
          for(const step of [0,3,-3,MW*3,-MW*3])cold+=coldField[i+step]||0;
          add(x,z,woodland(j,false),min(z*.82,5.6),min(.21+k*.29,z*.062),.74*smooth((55-z)/20),settled(cold/5),woodland(j,true))
        }
    }
  }
  ctx.save();
  for(const a of layers.sort((a,b)=>b.z-a.z)){
    ctx.globalAlpha=a.opacity;
    snowSprite(a.pic,a.frozen,a.snow,a.x-a.width/2,y-a.height,a.width,a.height+1)
  }
  ctx.restore()
}
// Build route decorations once, spaced in visual metres. All details are
// deterministic and the same side bands used for river banks exclude water.
function districtPlan(l){
  const plan=new Map(),total=l.len*OPTICAL;
  const push=(m,item)=>{
    const j=round(m/3);
    if(!plan.has(j))plan.set(j,[]);
    plan.get(j).push(item)
  };
  const reversed=l.a>l.b;
  const r=random(state.seed^Math.imul(min(l.a,l.b)+1,67891)^Math.imul(max(l.a,l.b)+1,1789));
  for(let m=245;m<total-250;m+=285+r()*355){
    const pos=reversed?total-m:m;
    const i=sceneIndex(l,pos/OPTICAL),t=l.points[i].t;
    if([2,3,9].includes(t))continue;
    const hood=trip.neighborhoods[i],distance=min(pos,total-pos);
    if(hood)continue;
    if(distance<750)continue;
    for(const sign of [-1,1]){
      const side=reversed?-sign:sign;
      const bands=side===1?trip.fields[i].right:trip.fields[i].left;
      const place=(type,x,d=0,k=0)=>{
        const z=pos+(reversed?-d:d),idx=sceneIndex(l,z/OPTICAL);
        const strip=side===1?trip.fields[idx].right:trip.fields[idx].left;
        const field=strip[x<15?0:x<25?1:x<42?2:x<72?3:4];
        if(field.water<1||[2,3,9].includes(l.points[idx].t)||trip.neighborhoods[idx])return;
        if(type==='herd'&&field.t!==8||type==='mill'&&![0,8].includes(field.t))return;
        push(z,{type,x,side,k})
      };
      const roll=r();
      if(t===8||bands[1].t===8){
        const x=6+r()*17,cattle=r()<.5;
        if(roll<.31)for(let j=0,count=7+Math.floor(r()*9);j<count;j++)place('herd',x+r()*17,r()*56-28,(cattle?4:0)+Math.floor(r()*4));
        if(roll>.925)place('mill',49+r()*53,0,r()*6)
      }else if(t===0||bands[1].t===0){
        if(roll<.19){
          const start=18+113*r(),tilt=(r()-.5)*8;
          for(let j=0;j<7;j++)place('village',max(17,start+tilt*(j-3)+r()*14),j*13-37,Math.floor(r()*5))
        }
        if(roll>.58&&roll<.672)place('mill',32+r()*58,0,r()*6);

      }
    }
  }
  for(const site of trip.corridor.streets){
    const j=round(site.m/3);
    for(let k=j-50;k<=j+50;k++)plan.delete(k);
    push(site.m,site)
  }
  return plan
}
// Road and field edges follow the same perspective as the track.
function farmland(p,q,side,m,bands,j,lane){
  const n=Math.floor(m/222),col=noise(n*4,side*17,1);
  if(col<.45)return;
  const colors=['#b9ab59','#99a64a','#d9b360','#899743','#abc16b','#c9bd76'];
  const tilt=(noise(n,side*8,1)-.5)*.36,offset=9+noise(n+9,side,1)*32;
  const start=offset+abs(tilt)*111+tilt*(m%222-111);
  const edge=lane?localRoad(lane,m).x:Infinity,visibility=1-.94*snowAt(m,side);
  function patch(a,b,c){
    if(a<edge+4.4&&b>edge-4.4){
      if(a<edge-4.4)patch(a,edge-4.4,c);
      if(b>edge+4.4)patch(edge+4.4,b,c);
      return
    }
    const alpha=ctx.globalAlpha;
    ctx.globalAlpha=alpha*visibility;
    shape([p.x+p.s*a*side,p.y,p.x+p.s*b*side,p.y,q.x+q.s*(b+3*tilt)*side,q.y-.5,q.x+q.s*(a+3*tilt)*side,q.y-.5],c);
    ctx.globalAlpha=alpha
  }
  for(let i=0;i<3;i++){
    if(bands[i+1].water<2||bands[i+1].t!==0)continue;
    const a=start+[0,21,52][i],b=start+[21,52,102][i];
    patch(a,b,colors[Math.floor(noise(n+14,side*(i+1)*51,1)*5.99)]);
    patch(a,a+.53,'#667738');
    for(let x=a+1;x<b;x+=p.s<3?8:3.4)patch(x,x+.28,'#584c2059');
    if(m%222<5)patch(a,b,'#7d8539')
  }
  if(bands[1].t===0&&bands[1].water>2&&j%74>=24&&j%74<41&&j%5===0&&col>.55){
    const dist=start+1.6+noise(j,side,1)*3.85;
    if(abs(dist-edge)<5)return;
    resident(projectSide(p,side*dist),j+4,side,true)
  }
}
function livestock(u,y,s,k){
  const cow=k>=4;
  ctx.save();ctx.translate(u,y);ctx.scale(s*(k%2?-1:1),s);
  const oval=(x,v,a,b,c)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,v,a,b,0,0,7);ctx.fill()
  };
  const coat=cow?(k===5||k===7?'#8a5032':'#eae4cd'):'#f4eed7';
  const dark=cow?'#372d28':'#645447';
  oval(.1,0,cow?1.31:.79,.104,'#34412880');
  if(!cow)ctx.scale(.66,.68);
  for(const x of [-.71,-.48,.46,.69]){
    shape([x-.072,-.89,x+.08,-.89,x+.036,0,x-.055,0],dark)
  }
  oval(0,-.93,.99,.5,coat);
  oval(.02,-.7,.84,.261,'#32241329');oval(-.45,-.98,.56,.49,coat);
  if(cow){
    oval(.35,-1.04,.31,.36,dark);oval(-.59,-1.17,.33,.28,dark);
    shape([-.91,-1.14,-1.13,-.53,-1.04,-.3],dark,true,.057);
    shape([.43,-1.1,1.05,-1.34,1.25,-1.01,.54,-.55],coat)
  }else{
    for(let x=-.72;x<.8;x+=.27)oval(x,-1.26+.04*Math.sin(x*8),.26,.25,coat)
  }
  ctx.translate(.98,k%4<2?-1.17:-.58);
  oval(-.08,-.09,.23,.085,dark);oval(.145,.085,.242,.342,dark);
  oval(.28,.302,.19,.113,cow?'#c08d7d':'#7b6d60');
  oval(.213,.015,.034,.034,'#ffedba');
  if(cow)shape([-.07,-.12,-.15,-.38,.045,-.19],'#d8c6a2');
  ctx.restore()
}
function turbine(x,y,s,k){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  shape([-1.34,0,-.58,-35,.63,-35,1.26,0],'#eeeade');
  shape([.06,0,.19,-35,.63,-35,1.26,0],'#9fa8aa');
  ctx.translate(0,-35);ctx.scale(.85,1);ctx.rotate(k+trip.clock*.84);
  for(let i=0;i<3;i++){
    ctx.rotate(Math.PI*2/3);
    shape([-.35,0,-1.08,-6,.03,-21,.37,-21,.63,-5,.26,0],'#f8f8eb');
    shape([-.35,0,-1.08,-6,.03,-21,-.12,-6],'#a4b0b3');
    shape([-.1,-19,.42,-19,.37,-21,.03,-21],'#c2664a')
  }
  ctx.beginPath();ctx.arc(0,0,1.04,0,7);ctx.fillStyle='#cdd3ce';ctx.fill();ctx.restore()
}
function cottage(p,q,side,x,k){
  const a=p.x+x*side*p.s,b=q.x+x*side*q.s;
  const h=k%2?5.9:3.6,width=8+k*.77;
  const y=p.y-h*p.s,v=q.y-h*q.s,top=y-2.53*p.s;
  shape([a,p.y,b,q.y,b,v,a,y],'#9f9384');
  const left=a+(side===1?0:-width*p.s),right=left+width*p.s;
  ctx.drawImage(scenery.houses[k%2],left,y,right-left,h*p.s);
  const color=['#a25739','#504d49','#815745','#546274','#9a4633'][k];
  shape([left-p.s*.48,y,right+.48*p.s,y,(left+right)/2,top],'#ead5ae');
  shape([a-.51*side*p.s,y,b-.51*side*q.s,v,b+side*q.s*width*.5,v-2.53*q.s,(left+right)/2,top],color);
  shape([left-.45*p.s,y,(left+right)/2,top,right+.45*p.s,y],color,true,max(1,p.s*.34));
  box(left+width*p.s*.62,top,.72*p.s,1.26*p.s,'#856851')
}
function crossing(p,point,walk,side,site){
  const {x,y,s,z}=p,q=point(z+(walk?4:10)),h=walk?8.5:9.6;
  shape([x-45*s,y,x+45*s,y,q.x+45*q.s,q.y,q.x-45*q.s,q.y],'#1f2d3c52');
  // Deck, soffit and two free-standing piers straddling both running tracks.
  const line=(a,b,c)=>shape([x-190*s,y-a*s,x+190*s,y-a*s,x+190*s,y-b*s,x-190*s,y-b*s],c);
  const beam=y-h*s;
  shape([x-55*s,beam,x+55*s,beam,q.x+55*q.s,q.y-h*q.s,q.x-55*q.s,q.y-h*q.s],'#3b454b');
  for(const sign of [-1,1]){
    const u=x+(sign*9.2-2.3)*s;
    box(u-.81*s,beam,1.62*s,h*s,'#8c908b');
    box(u-.76*s,beam,.91*s,h*s,'#c5c0ad');
    shape([u-2.4*s,beam,u+2.4*s,beam,u+.8*s,beam+1.8*s,u-.8*s,beam+1.8*s],'#aaa898');
    if(walk){
      for(let j=0;j<15;j++){
        const a=u+sign*(1+j*.76)*s,b=y-(h+.66-j*.6)*s;
        box(a-.54*s,b,s,.77*s,'#6c8083');box(a-.54*s,b,s,.11*s,'#e7e2ce');
        box(a,b-1.3*s,.071*s,1.3*s,'#63787d')
      }
      shape([u+sign*s,beam-2*s,u+sign*12*s,y-2.1*s],'#4b6771',true,max(1,.14*s))
    }
  }
  if(!walk){
    // A rising feeder ramp bends away from the railway.
    const edge=(f,height)=>{const r=point(z+f*155);return [r.x+side*(16+185*f*f)*r.s,r.y-(height+f*4)*r.s]};
    for(let i=25;i>0;i--){
      const a=i/25,b=(i-1)/25;
      if(i%4===0&&a>.25){const v=edge(a,h);shape([...v,...edge(a,-4*a)],'#90948e',true,1.15*point(z+155*a).s)}
      shape([...edge(a,h),...edge(b,h),...edge(b,h+1.12),...edge(a,h+1.12)],'#818e91');
      shape([...edge(a,h+1.12),...edge(b,h+1.12)],'#ede5cf',true,max(1,.16*s))
    }
    for(const sign of [-1,1]){
      const time=trip.life.time*(sign>0?10:7);
      for(let i=Math.floor((time-180)/42);i<=(time+180)/42;i++){
        const phase=time-i*42+sign*8,k=(i%21+21)%21;
        ctx.save();ctx.globalAlpha*=1-smooth((abs(phase)-120)/56);
        profileCar(x+sign*phase*s,beam-1.1*s,s,sign,k);ctx.restore()
      }
    }
  }else{
    for(let i=0;i<5;i++){
      const u=((trip.life.time*1.35+i*8)%42-21)*(i%2?1:-1);
      resident({x:x+u*s,y:beam-s,s},i,i%2?1:-1)
    }
  }
  line(h,h+.82,walk?'#426974':'#9c9f9a');line(h+.78,h+1,'#e6deca');
  if(walk){
    line(h+1,h+3.52,'#5f929db8');line(h+3.52,h+3.78,'#36616f')
  }
  for(let j=-19;j<=19;j++){
    const u=x+j*2.6*s;
    box(u,beam-(walk?3.6:2.1)*s,max(1,.106*s),(walk?2.7:1.25)*s,'#46565c');
    if(walk)shape([u,beam-1.01*s,u+2.6*s,beam-3.51*s],'#e5eadf',true,max(.6,.089*s))
  }
  line(h+1.96,h+2.1,'#526368');
  if(!walk)roadSign(p,h,side,site)
}
function localDetails(items,p,point){
  if(!items)return;
  for(const o of items){
    const {side,type,k}=o,x=p.x+o.x*side*p.s;
    if(type==='plant')industrialPark(p,point,o.site);
    else if(type==='flyover'||type==='walk')crossing(p,point,type==='walk',side,o);
    else if(type==='herd')livestock(x,p.y,p.s,k);
    else if(type==='mill')turbine(x,p.y,p.s,k);
    else if(type==='village')cottage(p,point(p.z+9),side,o.x,k);

  }
}
function backRow(p,side,bands,hood,j){
  const k=noise(j*3,side*3,1),m=j*3;
  if(hood&&(streetBend(m)>0||!frontageClear(m,15)))return;
  const x=p.x+side*p.s*(hood?abs(roadAxis(m,side))+34+k*83:32+k*126);
  if(bands[k<.3?3:4].water<1)return;
  const yard=yardAt(m);
  if(yard.home.leads.some(b=>yard.distance<b.reach&&abs((x-p.x)/p.s-leadAxis(b,m))<26))return;
  if(hood&&towns[hood.id].pop>=9&&hood.level>.13){
    const high=(10+k*towns[hood.id].pop*3.4)*(.47+hood.level*.58),width=15+9*k;
    const pic=scenery.houses[7+8*(j%2)];
    const u=x-width*p.s*.5,v=p.y-high*p.s;
    ctx.drawImage(pic,u,v,width*p.s,high*p.s);
    box(u,v,width*p.s*.33,high*p.s,'#1e344660');
    const district=districtAt(hood.id,m,side);
    ctx.save();ctx.globalAlpha*=.21;
    box(u,v,width*p.s,high*p.s,district.sun);ctx.restore();
    box(x-3*p.s,v-1.45*p.s,6*p.s,1.45*p.s,district.trim);
    if(settled(district.snow)>.01){
      ctx.save();ctx.globalAlpha*=settled(district.snow);
      box(u,v-.35*p.s,width*p.s,.56*p.s,'#eaf7ff');ctx.restore()
    }
  }else if([1,4,6].includes(bands[3].t)||bands[3].t===0&&k>.68){
    const size=(6+k*11)*p.s;
    drawWoods(j,snowAt(m,side),x-size*2,p.y-size,size*4,size*1.04)
  }
}
