'use strict';
let W,H,PX,PY,MW,MH,extent,legacy;
function mapSize(count){
  const k=Math.sqrt(count/20);
  return {width:round(840*k),height:round(460*k),k}
}
function setExtent(count,generation=5){
  legacy=generation<5;
  const {width,height,k}=mapSize(legacy?20:count);
  W=width;H=height;extent=k;
  PX=round(340*k);PY=round(190*k);MW=W+PX*2;MH=H+PY*2
}
setExtent(20);
const maps=['丘陵盆地','高山峡谷','江河湖区','大漠绿洲','极地冻原','辽阔草原','海岸群岛'];
const terrainNames=['平原','林地','隧道','桥梁','丘陵','沙漠','冻土','湿地','草原','跨海桥'];
let iceField,coldField,habitat;
const isIce=(x,y)=>!!iceField?.[cell(x,y)];
let towns,land,water,world,glints,noiseGrid,elevation,moisture,regionName;
const cell=(x,y)=>round(x)+PX+(round(y)+PY)*MW;
const terrain=(x,y)=>land[cell(x,y)]||0;
const altitude=(x,y)=>round(elevation[cell(x,y)]||0);
const sat=v=>clamp(v,0,1);
function noise(x,y,k){
  let a=x/k,b=y/k,i=Math.floor(a),j=Math.floor(b);
  a-=i;b-=j;a*=a*(3-2*a);b*=b*(3-2*b);
  let n=(j&255)<<8,m=((j+1)&255)<<8,r=(i+1)&255;
  i&=255;
  return (noiseGrid[n+i]*(1-a)+noiseGrid[n+r]*a)*(1-b)+(noiseGrid[m+i]*(1-a)+noiseGrid[m+r]*a)*b
}
// Rivers share junction coordinates. Subdivide each reach into a winding polyline.
function drainage(kind,difficulty){
  const wet=[1,.82,1.42,.55,.9,.66,.84][kind]*[.7,1,1.28][difficulty];
  function stamp(x,y,r,aspect=1){
    let limit=r+44;
    for(let v=max(-PY,Math.floor(y-limit));v<=min(H+PY-1,y+limit);v++){
      let start=max(-PX,Math.floor(x-limit*aspect)),end=min(W+PX-1,x+limit*aspect);
      for(let u=start,i=cell(start,v);u<=end;u++,i++){
        let dx=(u-x)/aspect,dy=v-y;
        water[i]=min(water[i],Math.sqrt(dx*dx+dy*dy)-r)
      }
    }
  }
  function reach(a,b,r,s){
    const dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy);
    if(dist<4){stamp(a.x,a.y,r*wet);return}
    const f=(rng()-.5)*min(.42,110/dist),m={x:(a.x+b.x)*.5+dy*f,y:(a.y+b.y)*.5-dx*f};
    const w=(r+s)*.5*(.91+rng()*.18);
    reach(a,m,r,w);reach(m,b,w,s)
  }
  let reverse=rng()<.5;
  const origin=rand(235,605),drift=(420-origin)*.36+rand(-38,38);
  const knots=Array.from({length:7},(_,i)=>({x:(origin+drift*(i-1)+rand(-69,69))*extent,y:(-100+i*110)*extent}));
  if(reverse)knots.reverse();
  for(let i=1;i<knots.length;i++){
    reach(knots[i-1],knots[i],4+i,5+i);
    if(i===knots.length-1)continue;
    let side=(i%2===0)!==reverse;
    let junction={x:(side?rand(90,185):rand(660,775))*extent,y:clamp(knots[i].y+rand(-115,115)*extent,40*extent,412*extent)};
    reach(junction,knots[i],2.5,5);
    reach({x:(side?-90:945)*extent,y:junction.y+rand(-215,215)*extent},junction,1.6,2.5);
    if(i===2||kind===2&&i===4){
      stamp(junction.x,junction.y,rand(15,27)*wet,1.5);
      stamp(junction.x+12,junction.y-12,rand(11,17)*wet,1.3)
    }
  }
}
function landscape(kind,difficulty){
  const n=MW*MH;
  habitat=new Uint8Array(n);iceField=new Uint8Array(n);coldField=new Uint8Array(n);
  land=new Uint8Array(n);water=new Float32Array(n).fill(52);
  elevation=new Float32Array(n);moisture=new Float32Array(n);
  drainage(kind,difficulty);
  let angle=rng()*Math.PI,cs=Math.cos(angle),sn=Math.sin(angle);
  const bias=[.01,.13,-.045,-.035,.018,-.12,-.04][kind]+[-.14,0,.105][difficulty];
  const flip=rng()<.5;
  const climatic=[.13,.15,.11,.67,.1,.045,0][kind],frozen=[.125,.155,.09,.08,.7,.04,0][kind];
  // Keep the original five generators deterministic for existing saves.
  const islands=kind===6?Array.from({length:4},(_,j)=>({
    x:j===3?rand(575,640):rand(660,714), y:j===3?454:100+j*116+rand(-9,9),
    rx:rand(62,85),ry:rand(43,51)
  })):[];
  for(let y=-PY,i=0;y<H+PY;y++)for(let x=-PX;x<W+PX;x++,i++){
    let f=noise(x,y,4),g=noise(x-573,y,14);
    let d=water[i]+(f-.5)*1.65+(g-.5)*min(8,abs(water[i])*.35+1);
    if(kind===6){
      let u=(flip?W-x:x)/extent;
      const coast=465+(noise(91,y,118)-.5)*125+(noise(x,y,49)-.5)*45;
      let shore=coast-u;
      for(const a of islands){
        const edge=(1-Math.hypot((u-a.x)/a.rx,(y/extent-a.y)/a.ry))*a.ry;
        shore=max(shore,edge)
      }
      shore+=(g-.5)*14+(f-.5)*5;
      if(u>538&&u<556)shore=min(shore,-min(u-538,556-u));
      shore*=extent;
      if(shore<0){water[i]=shore;land[i]=9;continue}
      // Inland rivers end at the mainland coast. Island cores stay dry.
      d=u>540?shore:min(d,shore)
    }
    water[i]=d;
    // Extend the surrounding tundra climate across inland water. Keep the
    // hydrological class and the construction price independent of the ice.
    const latitude=(flip?H-y:y)/H+(noise(x+173,y,92)-.5)*.33+(g-.5)*.067;
    coldField[i]=Number(latitude<frozen);
    if(d<0){land[i]=3;iceField[i]=coldField[i];continue}
    let u=x*cs-y*sn+58*noise(x,y,73)+15*g+4*f;
    let v=x*sn+y*cs+43*noise(y,x,55);
    let belt=.65*noise(u,v,155)+.35*noise(x-355,y,88)+bias;
    let mass=sat((belt-.31)*2.65);
    let ridge=0,amp=1,weight=1;
    for(let k=62;k>=1.8;k*=.493){
      let a=1-abs(2*noise(u,v*1.29,k)-1);
      ridge+=a*a*amp*weight;
      weight=sat(a*1.65);amp*=.54
    }
    let valley=sat(d/44),mask=valley*valley*(3-2*valley);
    let z=(15+noise(x,y,48)*120+g*37)*sat(d*.15)+
      Math.pow(mass,2.15)*mask*(520+1470*ridge);
    z*=[.59,1,1.16][difficulty];
    elevation[i]=z;
    let moist=.55*noise(x-89,y,34)+.29*noise(x,y-89,13)+.16*f;
    moisture[i]=moist;
    const arid=(flip?x:W-x)/W+(noise(x,y+422,93)-.5)*.38+(g-.5)*.054;
    // Surface cover survives grading, high altitude and tunnel construction.
    habitat[i]=latitude<frozen?6:arid<climatic&&d>7?5:d<10&&moist>.555?7:
      kind>=5&&moist<(kind===5?.72:.48)?8:moist>.535?1:0;
    land[i]=z>875?2:z>325&&![5,6,7].includes(habitat[i])?4:habitat[i];
    if(land[i]===5)elevation[i]+=8+7*Math.sin(x*.32+y*.09+g*3);
  }
  return flip
}
const placeNames='云溪 鹿鸣 松林 澄江 白鹭 望川 江宁 长桥 竹海 松阳 东湖 龙泉 南安 西原 金陵 雁回 清远 玉山 石门 鹤岭 玉泉 枫林 青石 南江 九溪 北塘 柳湾 柏林 落霞 平湖 青浦 新丰 水口 临川 临海 锦城 北山 江湾 金谷 双桥 青岚 百合 香山 桐城 槐安 星川 龙津 南浦 宁川 云岭 安平 河阳 水岸 大同 青云 桃源'.split(' ');
// Score the corridor to the nearest settlement, not just the new town's elevation.
function barrier(a,b){
  let cost=0;
  for(let k=1;k<12;k++){
    const i=cell(a.x+(b.x-a.x)*k/12,a.y+(b.y-a.y)*k/12),t=land[i];
    cost+=t===2?1.6:t===5||t===9?1:t===6?.65:t===4?.32:t===3?.2:0
  }
  return sat(cost/4)
}
function regionalSites(candidates,count,kind,island){
  const hubs=clamp(round(count/9),1,3),remote=round(count/7);
  const sites=[],centers=[];
  for(const c of candidates){
    c.distance=Infinity;
    c.suitability=1.4-.94*sat(c.z/680)-.29*sat(abs(c.d-23)/31)-(c.harsh?1.24:0)
      -.65*sat((c.z-720)/380)+.35*noise(c.x,c.y,105)
  }
  for(let id=0;id<count;id++){
    const offshore=kind===6&&id===0,rank=id-(kind===6?1:0);
    const hub=!offshore&&rank<hubs,outpost=offshore||id>=count-remote;
    const cluster=!hub&&!outpost&&rank<round(count*.64);
    const center=centers[rank%hubs],prev=sites.at(-1);
    let best,score=-Infinity;
    for(const c of candidates){
      if(prev){
        const u=c.x-prev.x,v=c.y-prev.y,r=Math.hypot(u,v);
        c.spacing=min(c.spacing,max(abs(u)/93,abs(v)/49));
        if(r<c.distance){c.distance=r;c.blocked=barrier(c,prev)}
      }
      if(!c.distance)continue;
      let val=c.suitability+rng()*.46;
      if(hub)val+=min(c.distance/218,1)*1.53;
      else if(outpost){
        val=.59*c.suitability+min(1.5,c.distance/148)*2.12+(c.blocked||0)*1.28+rng()*.38
      }else if(cluster){
        const r=Math.hypot(c.x-center.x,c.y-center.y);
        val-=abs(r-75)/74+barrier(c,center)*.95;
      }else val+=min(c.distance/120,1)*.97;
      // Keep labels legible at overview scale while allowing staggered neighbours.
      if(c.spacing<1)val-=8+15*(1-c.spacing);
      if(kind===6&&id<2&&island(c)!==offshore)val-=50;
      if(val>score){score=val;best=c}
    }
    if(hub)centers.push(best);
    const city=hub||cluster&&best.suitability>.65&&rng()<.62;
    best.pop=round((outpost?1.1+rng()*3.2:best.harsh?1.2+rng()*4.7:
      city?9.3+rng()*8.6:2.1+rng()*6.6)*10)/10;
    sites.push(best)
  }
  return sites
}
function settlements(count,kind,flip,generation=6){
  const names=placeNames.slice();
  regionName=names.splice(rand(0,names.length-1),1)[0]+pick(['郡','州','地区','府']);
  towns=[];
  // Keep the same initial candidate stream for legacy maps.
  const candidates=[];
  for(let j=0;j<12500;j++){
    let x=rand(round(60*extent),round(775*extent)),y=rand(round(72*extent),round(345*extent)),i=cell(x,y);
    if(x<180*extent&&y<107*extent||x>730*extent&&y<144*extent||water[i]<14)continue;
    const biome=land[i],harsh=!legacy&&(biome===5||biome===6);
    candidates.push({x,y,biome,harsh,z:elevation[i],d:water[i],spacing:2.4})
  }
  // Reserve a dry site on an island and a mainland site even in small maps.
  const island=c=>(flip?W-c.x:c.x)>555*extent;
  const sites=generation>=6?regionalSites(candidates,count,kind,island):null;
  for(let id=0;id<count;id++){
    let best=sites?.[id],score=-Infinity,prev=towns.at(-1);
    if(!sites)for(let c of candidates){
      if(prev)c.spacing=min(c.spacing,Math.hypot((c.x-prev.x)/107,(c.y-prev.y)/72));
      let value=min(1.34,c.spacing)-min(1,c.z/700)*.38-.002*abs(c.d-22)+rng()*.125;
      if(c.z>770)value-=min(.48,(c.z-770)*.0015);
      if(c.spacing<1)value-=2*(1-c.spacing);
      // Prefer a habitable valley without forcing every town onto the same bank.
      if(c.harsh)value-=.62;
      if(kind===6&&id<2&&island(c)===(id===0))value+=10;
      if(value>score){best=c;score=value}
    }
    let {x,y}=best,pop=round(15+Math.pow(rng(),1.7)*164)/10;
    if(best.harsh)pop=round(10+(pop-1.5)*(rng()<.12?9:4.4))/10;
    if(sites)pop=best.pop;
    towns.push({x,y,id,pop,biome:best.biome,name:names.splice(rand(0,names.length-1),1)[0]+(pop>=9?'市':'镇')});
    for(let v=-18;v<=18;v++)for(let u=-23;u<=23;u++){
      let i=cell(x+u,y+v),f=sat((Math.hypot(u,v*1.34)-9)/14);
      if(water[i]<=0)continue;
      if(generation>=7){
        // Grade the station reserve, preserving the original ground cover.
        const r=Math.hypot(u,v),u0=sat((r-4)/9),weight=1-u0*u0*(3-2*u0);
        elevation[i]+=(min(best.z,690)-elevation[i])*weight;
        if(r<=9)elevation[i]=min(850,elevation[i]);
        if(land[i]===2&&elevation[i]<=875)
          land[i]=[5,6,7].includes(habitat[i])?habitat[i]:4;
        continue
      }
      elevation[i]=min(650,best.z)*(1-f)+elevation[i]*f;
      if(f<.42)land[i]=0;
      else if(elevation[i]<875&&land[i]===2)land[i]=4
    }
  }
}
function createWorld(seed,kind=0,count=20,difficulty=1,generation=6){
  setExtent(count,generation);
  rng=random(seed);noiseGrid=Float32Array.from({length:66000},rng);
  const flip=landscape(kind,difficulty);settlements(count,kind,flip,generation);renderWorld()
}

// Relief is lit from the northwest using the derivatives of the elevation field.
function renderWorld(){
  world=surface(MW*2,MH*2);use(world);glints=[];
  const img=ctx.createImageData(world.width,world.height),buf=img.data;
  const z=elevation;
  for(let y=0,i=0;y<MH;y++)for(let x=0;x<MW;x++,i++){
    let h=z[i],f=moisture[i],d=water[i],r,g,b;
    const dx=((z[i+1]||0)-(z[i-1]||0))*.014,dy=((z[i+MW]||0)-(z[i-MW]||0))*.014;
    const slope=Math.sqrt(dx*dx+dy*dy);
    let light=(.78+dx*.45+dy*.52)/Math.sqrt(1+slope*slope);
    let lum=clamp(.47+.72*light,.41,1.37);
    if(d<0){
      let shoal=Math.exp(d*.21),ripple=noise(x,y*5,6);
      r=22+shoal*74+ripple*9;g=94+shoal*89+ripple*21;b=139+shoal*41+ripple*19;
      if(land[i]===9){
        const reef=Math.exp(d*.065),tide=noise(x,y,49)*13;
        r=12+reef*49+ripple*9;g=64+reef*122+tide+ripple*13;b=115+reef*82+tide+ripple*12;
        if(d>-2.2&&ripple>.5){r+=58;g+=38;b+=17}
      }
      if(d>-.6){r+=62;g+=41;b+=29}
      if(iceField[i]){
        const grain=noise(x,y,6)*22+noise(x,y,22)*14;
        const crack=abs(noise(x,y,9)-.49)<.028?19:0;
        r=96+grain+shoal*51-crack;g=171+grain+shoal*29-crack;b=202+grain+shoal*15;
        if(d>-.9){r=221;g=242;b=248}
      }
      if(rng()<.004){const phase=rng()*6;if(!iceField[i])glints.push([x-PX,y-PY,phase])}
    }else{
      let forest=sat((f-.42)*5.5+sat(h/450)*.25);
      let stone=sat((h-720)/510+slope*.25);
      let snow=sat((h-1500)/350-slope*.18+noise(x,y,7)*.4);
      let grass=noise(x,y,21)*21+noise(x,y,4)*12;
      r=158-forest*112+grass;g=171-forest*68+grass;b=87-forest*29+grass*.54;
      if(d<2){let shore=sat(1-d*.5);r+=(224-r)*shore;g+=(210-g)*shore;b+=(158-b)*shore}
      r+=(156+grass*.42-r)*stone;g+=(145+grass*.48-g)*stone;b+=(127+grass*.67-b)*stone;
      r+=(239-r)*snow;g+=(245-g)*snow;b+=(249-b)*snow;
      if(land[i]===5||land[i]===2&&habitat[i]===5){
        const dune=8*Math.sin(x*.32+y*.09+noise(x,y,16)*3)+noise(x,y,10)*16;
        r=212+dune;g=159+dune;b=89+dune;
      }else if(land[i]===6||land[i]===2&&habitat[i]===6){
        let ice=noise(x,y,15)*32+noise(x,y,4)*12;
        r=157+ice;g=187+ice;b=197+ice
      }else if(land[i]===7){r=77+grass;g=138+grass;b=119+grass}
      else if(land[i]===8){
        const grassland=grass+noise(x,y,47)*38+noise(x+noise(x,y,18)*12,y*4,6)*8;
        r=131+grassland;g=149+grassland;b=57+grassland*.7
      }
      let shade=max(0,.90-lum);
      r=r*lum;g=g*lum+shade*14;b=b*lum+shade*48
    }
    for(let j=0;j<2;j++)for(let k=0;k<2;k++){
      let idx=((y*2+j)*MW*2+x*2+k)*4,grain=(rng()-.5)*(d<0?6:14+slope*5);
      buf[idx]=r+grain;buf[idx+1]=g+grain;buf[idx+2]=b+grain;buf[idx+3]=255
    }
  }
  ctx.putImageData(img,0,0);ctx.scale(2,2);ctx.translate(PX,PY);
  for(let town of towns)farms(town);
  for(let y=-PY;y<H+PY;y+=2)for(let x=-PX;x<W+PX;x+=2){
    let u=x+rng()*2,v=y+rng()*2,i=cell(u,v),t=land[i];
    if(t>=5||habitat[i]===5||habitat[i]===6||t===3||water[i]<2||elevation[i]>1050||rng()>sat((moisture[i]-.46)*5.1)*.81)continue;
    let k=.6+rng()*1.12;
    ctx.fillStyle='rgba(28,47,38,.40)';ctx.beginPath();ctx.ellipse(u+1,v+.5,k*1.8,k*.83,.5,0,7);ctx.fill();
    let col=round(24+noise(x,y,10)*34+rng()*23);
    ctx.fillStyle='rgb('+(col-17)+','+(col+38)+','+(col-2)+')';
    ctx.beginPath();ctx.ellipse(u,v-k*.72,k,k*1.4,0,0,7);ctx.fill();
    ctx.fillStyle='rgba(193,212,115,.29)';ctx.fillRect(u-k*.72,v-k*1.7,k,k*.82)
  }
  for(let t of towns)settlementArt(t)
}
function farms({x,y}){
  let angle=rng()*.8-.4;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
    let u=i*10,v=j*7;
    if(Math.hypot(u,v*1.3)>rand(19,46)||rng()<.27)continue;
    let k=cell(x+u*Math.cos(angle)-v*Math.sin(angle),y+v*Math.cos(angle)+u*Math.sin(angle));
    if(land[k]>=5||habitat[k]===5||habitat[k]===6||water[k]<8||elevation[k]>460)continue;
    ctx.fillStyle=pick(['#c4b768','#aab661','#d8b25a','#839e44','#d5c978','#97a454','#9db466']);
    ctx.fillRect(u-4.85,v-3.4,9.7,6.8);
    ctx.fillStyle='rgba(101,88,41,.24)';
    for(let q=-3;q<4;q++)ctx.fillRect(u-4.8,v+q,9.7,.28)
  }
  ctx.restore()
}
function settlementArt({x,y,pop}){
  ctx.save();ctx.translate(x,y);
  let size=11+pop*.62;
  const buildings=[];
  for(let j=-4;j<=4;j++)for(let i=-5;i<=5;i++){
    let u=i*4.25+rng()*1.4,v=j*3.7+rng(),k=cell(x+u,y+v);
    if(Math.hypot(u,v*1.48)>size*rng()*.24+size*.89||water[k]<3||land[k]===2)continue;
    buildings.push([u,v,1.5+rng()*2.2,1.3+rng()*2,(rng()+.25)*(pop>9?4:2.5)]);
    ctx.fillStyle=habitat[k]===6?'#d4e7ee':habitat[k]===5?'#d1a976':'#cbbc9f';ctx.fillRect(u-2.5,v-1.7,5,3.9)
  }
  for(let [u,v,w,h,rise] of buildings){
    ctx.fillStyle='rgba(42,36,29,.4)';ctx.fillRect(u+1,v+1,w+rise*.58,h);
    ctx.fillStyle='#f9eed5';ctx.fillRect(u,v-rise,w,h+rise);
    ctx.fillStyle='#826b58';ctx.fillRect(u+w*.62,v-rise,w*.38,h+rise);
    ctx.fillStyle='#655f53';
    for(let i=1;i<rise;i+=1.2)ctx.fillRect(u+.3,v+h-i,w*.38,.46);
    ctx.fillStyle=pick(['#a44428','#ba5831','#6a7784','#c36233','#766664','#4e626c']);
    const cover=habitat[cell(x+u,y+v)];
    if(cover===6)ctx.fillStyle='#dbf2fc';else if(cover===5)ctx.fillStyle='#b37a48';
    ctx.fillRect(u-.23,v-rise-.15,w+.46,h);
    ctx.fillStyle='rgba(255,234,184,.45)';ctx.fillRect(u-.23,v-rise-.15,w+.46,h*.45)
  }
  ctx.restore()
}
