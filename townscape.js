'use strict';
// The town centre is levelled by terrain generation. Retain its original
// biome and sample the unmodified surroundings, including shores and peaks.
const districtsByLand={
  plain:['#c6b599','#988976','#903f31','#754c3c','田园公园','谷香粮行','麦田里'],
  fir:['#b59173','#806653','#216454','#37483f','松林公园','山货铺','青松苑'],
  hill:['#b58666','#8b6959','#814839','#514239','望山公园','山居客栈','云岭山庄'],
  river:['#deddd1','#a4aaa1','#346e76','#374956','滨水公园','河畔茶楼','水榭人家'],
  sand:['#e6b779','#bc8153','#9a4325','#a85c36','绿洲公园','丝路干果','金砂庭院'],
  frost:['#8cabb9','#577085','#a83932','#344857','冰雪公园','北地暖屋','雪松家园'],
  steppe:['#d4b384','#9d8a65','#157678','#4f7167','草原公园','牧场乳业','牧云居'],
  sea:['#d2e6e8','#7fabbc','#126e99','#236694','海滨公园','渔港海味','观澜湾']
};
function localArchitecture(t){
  const counts=Array(10).fill(0);
  for(let r=16;r<=40;r+=6)for(let i=0;i<32;i++){
    const h=i*Math.PI/16;
    counts[terrain(t.x+Math.cos(h)*r,t.y+Math.sin(h)*r)]++
  }
  const b=t.biome;
  const style=b===6||counts[6]>50?'frost':b===5||counts[5]>65?'sand':
    counts[9]>6?'sea':counts[2]>26||b===2?'hill':
    b===8||counts[8]>55?'steppe':counts[3]>11||b===7?'river':
    b===1||counts[1]>49?'fir':b===4?'hill':'plain';
  const [sun,shade,trim,roof,park,shop,estate]=districtsByLand[style];
  return {style,sun,shade,trim,roof,park,shop,estate}
}
function streetWeather(){
  const rain=weatherLevel('雨'),fog=weatherLevel('雾'),dust=weatherLevel('沙尘暴');
  const snow=weatherLevel('雪')+weatherLevel('暴风雪');
  return {rain,fog,dust,snow,lamps:sat(rain*.83+fog+snow*.84+dust*.72)}
}
function townTree(id,x,y,h,k){
  const {style}=trip.styles[id];
  if(style==='sand'){
    ctx.save();ctx.translate(x,y);ctx.scale(h,h);
    const sway=.04*Math.sin(k+trip.clock*1.7)+.22*trip.streetSky.dust;
    shape([-.04,0,.04,0,sway+.02,-.78,sway-.023,-.78],'#84603d');
    ctx.translate(sway,-.79);
    for(let j=-5;j<=5;j++){
      const dir=j<0?-1:1,reach=.41-.013*abs(abs(j)-3);
      ctx.save();ctx.rotate(j*.43+(k%4-.5)*.06);
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-dir*.102,-.26,dir*.18,-reach);
      ctx.quadraticCurveTo(dir*.046,-.262,0,0);
      ctx.fillStyle=j%2?'#516e37':'#798d39';ctx.fill();
      if(h>39)for(let t=1;t<=7;t++){
        const f=t/8,u=dir*(-.16*f*(1-f)+.18*f*f),v=-.55*f*(1-f)-reach*f*f;
        shape([u,v,u-dir*.087,v+.036,u-dir*.013,v+.031],j%2?'#385e33':'#657e35')
      }
      ctx.restore()
    }
    ctx.restore();return
  }
  const fir=['hill','frost','fir'].includes(style);
  ctx.drawImage(fir?scenery.fir:scenery.oak,x-h*.4,y-h*.96,h*.8,h);
  const snow=max(style==='frost'?.4:0,trip.streetSky.snow);
  if(fir&&snow>.01){
    ctx.save();ctx.globalAlpha*=snow*.8;
    for(let j=0;j<4;j++){
      const w=h*(.055+j*.035),v=y-h*(.83-j*.145);
      shape([x-w,v,x,v-.17*h,x+w,v,x,v-.043*h],'#eff8ff')
    }
    ctx.restore()
  }
}
function townRoof(p,q,side,id,width,floors,j){
  const {style,trim,roof}=trip.styles[id],{snow,rain,dust,lamps}=trip.streetSky;
  const y=p.y-floors*3.2*p.s,v=q.y-floors*3.2*q.s,x=p.x,u=q.x;
  const a=side*width*p.s,b=side*width*q.s;
  const gable=style!=='sand'&&(floors<=3||['hill','frost','fir','river'].includes(style));
  const rise=gable?(style==='river'?1.85:style==='frost'?4.7:3.25):0;
  const slope=[x,y,u,v,u+b*.5,v-rise*q.s,x+a*.5,y-rise*p.s];
  if(gable){
    shape([x,y,x+a*.5,y-rise*p.s,x+a,y],trim);
    shape(slope,roof);
    if(style==='hill'||style==='fir'||style==='frost'){
      box(x+a*.22,y-(rise+.42)*p.s,.85*p.s,(rise+.42)*p.s,'#71594b');
      box(x+a*.22-.12*p.s,y-(rise+.5)*p.s,1.1*p.s,.25*p.s,'#514139');
      disk(x+a*.5,y-rise*.36*p.s,.48*p.s,'#e1d1b7');disk(x+a*.5,y-rise*.36*p.s,.31*p.s,'#273c49')
    }
  }else{
    box(min(x,x+a),y-p.s*.65,abs(a),p.s*.78,trim);
    if(style==='sand'){
      for(let i=0;i<9;i++)box(x+a*i/9,y-1.25*p.s,side*p.s,.67*p.s,'#e7b278');
      box(x+a*.49,y-2.74*p.s,side*3.18*p.s,2.18*p.s,'#ce945e');
      box(x+a*.47,y-2.81*p.s,side*3.79*p.s,.27*p.s,'#924e36')
    }else box(x+a*.24,y-1.65*p.s,a*.35,p.s*1.1,'#9a9f9e')
  }
  const frost=max(style==='frost'?.55:0,snow);
  if(frost>.01){
    ctx.save();ctx.globalAlpha*=frost;
    if(gable)shape(slope,'#e6f2ff');
    const top=gable?0:.65;
    shape([x,y-top*p.s,x+a*.5,y-(top+rise)*p.s,x+a,y-top*p.s],'#f8fcff',true,max(1,.31*p.s));
    ctx.restore()
  }
  ctx.save();ctx.globalAlpha*=.17+.08*rain+.14*dust;
  box(min(x,x+a),y,abs(a),floors*3.2*p.s,style==='sand'?'#ffc450':trim);
  ctx.restore();
  for(let i=1;i<floors;i++){
    const h=i*3.2;
    if(['sea','hill','steppe','fir'].includes(style)){
      const ht=style==='sea'?.51:.3;
      shape([x,p.y-(h+.5)*p.s,u,q.y-(h+.5)*q.s,u,q.y-(h+.5+ht)*q.s,x,p.y-(h+.5+ht)*p.s],style==='sea'?'#f5ffff':trim)
    }
    if(lamps>.01&&p.s>2){
      ctx.save();ctx.globalAlpha*=lamps*.82;
      for(let k=0;k<6;k++)if((i*13+k*7+j)%5<2){
        const q1=(k+.25)/6,q2=(k+.95)/6;
        const pos=(t,h)=>[blend(x,u,t),blend(p.y,q.y,t)-blend(p.s,q.s,t)*h];
        shape([...pos(q1,h+1),...pos(q2,h+1),...pos(q2,h+2.32),...pos(q1,h+2.32)],'#ffd783')
      }
      ctx.restore()
    }
  }
}
function streetLamp(x,y,s){
  const light=trip.streetSky.lamps;
  if(light<.01)return;
  ctx.save();ctx.globalAlpha*=light;
  mist(x,y,1.87*s,'#ffe595c9');disk(x,y,.22*s,'#fffed9');ctx.restore()
}
function weatheredStreet(strip,id,m){
  const {style,sun}=trip.styles[id],{snow,dust,rain,lamps}=trip.streetSky;
  const overlay=(a,b,color,opacity)=>{
    if(opacity<.01)return;
    ctx.save();ctx.globalAlpha*=opacity;strip(a,b,color);ctx.restore()
  };
  for(const s of [-1,1]){
    strip(s*2.85,s*4.39,sun);
    overlay(s*2.64,s*4.3,'#5c6c75',rain*.68);
    const cover=max(snow,style==='frost'?.51:0);
    overlay(s*(2.21+.16*Math.sin(m*.09)),s*4.4,'#f2f8ff',cover);
    overlay(s*.27,s*2.37,'#cedfe9',snow*.53);
    for(const r of [.82,1.81])overlay(s*r,s*(r+.22),'#44515d',snow*.79);
    overlay(s*(1.91+.5*Math.sin(m*.11)),s*4.39,'#e8b269',dust*.92);
    if(m%24<12)overlay(s*1.16,s*1.65,'#ffd07b',lamps*rain*.49)
  }
}

function streetVerge(hood,y,w){
  const style=trip.styles[hood.id].style,{rain,dust,snow}=trip.streetSky;
  const weight=smooth(hood.level*3.2);
  const frost=max(style==='frost'?.81:0,snow);
  const sand=max(style==='sand'?.84:0,dust);
  if(frost+rain+sand<.01)return;
  for(const [opacity,color] of [[rain*.36,'#233e45'],[sand,'#d9b377'],[frost,'#e1ebef']]){
    if(opacity>.01){
      ctx.globalAlpha=weight*opacity;box(0,y,w,1,color)
    }
  }
  ctx.globalAlpha=1
}
