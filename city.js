'use strict';
// A street is one continuous run of dry urban ground. The two roads turn
// away from the railway at the edges of town, outside the building plots.
function planStreets(l){
  const streets=Array(l.points.length).fill(null);
  let start=-1;
  for(let i=0;i<=streets.length;i++){
    const ok=trip.neighborhoods[i]&&![2,3,9].includes(l.points[i].t);
    if(ok&&start<0)start=i;
    if(!ok&&start>=0){
      const a=start===0?-Infinity:l.points[start].len*OPTICAL;
      const b=i===streets.length?Infinity:l.points[i].len*OPTICAL;
      if(b-a>515)streets.fill({a,b,taper:min(364,(b-a)*.47)},start,i);
      start=-1
    }
  }
  return streets
}
function streetBend(m){
  const road=trip.streets[sceneIndex(trip.l,m/OPTICAL)];
  if(!road)return 390;
  const d=max(0,min(m-road.a,road.b-m));
  const {home,distance}=yardAt(m);
  const detour=home.leads.length?smooth((distance-410)/545)*(1-smooth((distance-1150)/425)):0;
  return 390*max(detour,(1-min(1,d/road.taper))**2.65)
}
function streetFade(m){
  return 1-smooth((streetBend(m)-210)/175)
}
function frontageClear(m,depth){
  if(streetBend(m)>0||streetBend(m+depth)>0)return false;
  return trip.overpasses.every(a=>m+depth<a.m-18||m>a.m+(a.type==='walk'?23:172))
}
const amenities=['mall','snack','hospital','estate','school','shop','office','park','fire','shop','snack','estate'];
function planBlocks(l){
  const blocks=new Map(),r=random(state.seed^Math.imul(l.a+3,89111)^l.b*18397);
  const services=towns.map(()=>new Set());
  const seq=towns.map(t=>Math.floor(r()*amenities.length));
  for(let m=21;m<l.len*OPTICAL-24;m+=33){
    const i=sceneIndex(l,m/OPTICAL),hood=trip.neighborhoods[i];
    if(!hood||hood.level<.09||!frontageClear(m,22))continue;
    const {id,level}=hood,pop=towns[id].pop,scale=sat((pop-1)/16);
    for(const side of [-1,1]){
      if(r()>.14+scale*.48+level*.35||trip.plants.some(a=>a.side===side&&m>a.m-40&&m<a.m+65))continue;
      const bands=side===1?trip.fields[i].right:trip.fields[i].left;
      if(bands[1].water<.8||bands[2].water<.8)continue;
      // Keep the entire footprint beyond the pavement, including on curved approaches.
      let setback=0;
      for(let d=0;d<=22;d+=2)setback=max(setback,side*roadAxis(m+d,side));
      const near=setback+6.2+r()*2.8+16*noise(m,id*72+side,192)**2;
      let kind=r()<.64?amenities[seq[id]++%amenities.length]:'home';
      if(['fire','hospital','office','school','mall'].includes(kind)){
        if(services[id].has(kind)||level>.93&&['office','school','mall'].includes(kind)||pop<6&&kind==='mall')kind=['shop','home','estate','snack'][(m/3+id)%4];
        else services[id].add(kind)
      }
      const item={id,m,side,near,level,kind,variant:Math.floor(r()*100)};
      if(!blocks.has(m/3))blocks.set(m/3,[]);
      blocks.get(m/3).push(item)
    }
  }
  return blocks
}
function umbrella(k,coat,skin,stroke){
  const f=smooth(weatherLevel('雨')*4.5);
  const shade=['#ea5b47','#f6b643','#3c779c','#6f5289','#3c997d','#f5eee0'][k%6];
  stroke(-.08,-.46,.05,-.2,coat,.122);stroke(.05,-.2,.245,-.38,skin,.09);
  stroke(.24,-.18,.09,-1.56,'#384650',.033);
  ctx.save();ctx.translate(.09,-1.18);ctx.scale(.12+.88*f,1);
  ctx.beginPath();ctx.moveTo(-.755,.085);ctx.bezierCurveTo(-.59,-.52,.58,-.52,.755,.085);
  for(let i=3;i>=0;i--)ctx.quadraticCurveTo(-.755+(i+.5)*.3775,-.028,-.755+i*.3775,.085);
  ctx.fillStyle=shade;ctx.fill();ctx.strokeStyle='#15283477';ctx.lineWidth=.022;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-.74,.075);ctx.quadraticCurveTo(-.43,-.346,0,-.369);
  ctx.quadraticCurveTo(-.28,-.24,-.37,.062);ctx.fillStyle='#ffffff66';ctx.fill();
  disk(0,-.39,.032,'#24343d');ctx.restore()
}
function drawBlock(p,point,block){
  const {m,side,id,level,near,kind,variant:k}=block,district=districtAt(id,m,side);
  const q=point(p.z+20),pop=towns[id].pop,name=towns[id].name.replace(/[市镇]$/,'');
  const base=projectSide(p,side*near),end=projectSide(q,side*near);
  if(side*base.x>(side===1?view.width:0)+16*p.s&&side*end.x>(side===1?view.width:0)+16*q.s)return;
  const width=kind==='mall'?21:14+k%5;
  const floor=clamp(round(1.5+pop*(.13+.49*level)*(.4+k%13/16)),2,10);
  const floors=kind==='fire'?2:kind==='school'?min(5,floor):kind==='mall'?max(3,min(floor,5)):floor;
  const left=base.x+(side<0?-width*p.s:0);
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const word=(text,x,y,size,maxWidth,c='#fff9e9')=>{
    ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.fillStyle=c;
    ctx.fillText(text,x,y,maxWidth)
  };
  const height=floors*3.2;
  const sign=(title,color,y,h)=>{
    // A vertical sign can be read from the side of the building.
    const blade=side>0?-.82:width-.48;
    if(height>=8&&kind!=='park'&&p.s>3){
      const label=title.replace(name,'').slice(-4);
      rect(blade,-9.65,1.35,5.85,'#f0e6d4');
      rect(blade+.055,-9.58,1.24,5.71,color);
      Array.from(label).forEach((c,i)=>word(c,blade+.67,-8.32+i*1.26,1,1.1))
    }
    rect(-.1,y,width+.2,h+.15,'#2b3742');rect(0,y,width,h,color);
    rect(.1,y+.06,width-.2,.07,'#ffffff88');word(title,width/2,y+h*.76,h*.68,width-1)
  };
  if(kind==='park'){
    const x=base.x,y=p.y,s=p.s;
    shape([x,y,x+side*width*s,y,end.x+side*width*end.s,end.y,end.x,end.y],'#638e49');
    for(let i=0;i<7;i++){
      const a=point(p.z+18-i*2.45),size=(6+(i+k)%4)*a.s;
      const u=a.x+side*(near+4+(i*7)%11)*a.s;
      townTree(district,u,a.y,size,i+k)
    }
    ctx.save();ctx.translate(left,y);ctx.scale(s,s);
    rect(0,-.74,width,.74,'#b8a880');
    for(let i=0;i<width;i+=.54)rect(i,-1.8,.08,1.1,'#34504c');
    rect(0,-1.78,width,.08,'#34504c');
    for(const a of [1,width-2])rect(a,-3,1,3,'#ccba9a');
    sign(name+' · '+district.park,'#286650',-4.24,1.6);
    ctx.restore();return
  }
  cityBlock(base,end,side,id,m/3,width,floors);
  if(kind==='home'||p.s<1.85)return;
  ctx.save();ctx.translate(left,p.y);ctx.scale(p.s,p.s);
  const storefront=(color)=>{
    rect(0,-3.78,width,3.78,'#c9cbc1');rect(.23,-3.43,width-.46,3.26,'#1d3446');
    for(let i=.33;i<width-1.32;i+=1.49){
      rect(i,-3.24,1.35,2.87,'#517989');rect(i,-3.24,1.35,.26,'#ffc982');
      shape([i,-3,i+1.35,-3,i,-1.5],'#d9f1ed59')
    }
    rect(width*.41,-2.75,width*.18,2.7,'#203d4b');rect(width*.5,-2.75,.073,2.7,'#f5f2e1');
    rect(-.12,-3.58,width+.24,.34,color)
  };
  if(kind==='mall'){
    rect(0,-height,width,height-3.3,'#356078');
    for(let a=0;a<width;a+=1.24)rect(a,-height,.09,height-3.2,'#b6c8cc');
    for(let i=0;i<3;i++)rect(0,-height+i*2.95,width,.16,'#acbecc');
    storefront('#334c5d');sign(name+['万象城','时代广场','百货大楼'][k%3],'#254459',-8.4,3.61);
    word('S H O P P I N G    C E N T E R',width/2,-3.98,.62,width-1,'#ffe49f');
    for(let i=0;i<3;i++)rect(0,-height+.18+i*.25,width,.13,'#efb751')
  }else if(kind==='fire'){
    rect(0,-height,width,height,'#c34934');
    for(let i=0;i<3;i++){
      const x=.36+i*width/3,w=width/3-.72;
      rect(x,-4.03,w,4,'#363c40');
      for(let y=0;y<10;y++)rect(x,-4+y*.36,w,.29,'#899192')
    }
    sign(name+'消防救援站','#aa2e23',-6.3,2);
    rect(1,-2.9,3.2,2.64,'#de3e25');rect(1.2,-2.57,2.8,1.22,'#263748');
    rect(1.5,-3.12,2.2,.25,'#377fb1');rect(1,-.76,3.2,.25,'#fff8d3')
  }else if(kind==='estate'){
    const title=k%2?district.estate:['锦绣家园','云栖花苑','金桂小区','兰亭雅苑','新城里','澜庭花园'][k%6];
    for(const x of [.4,width-1.8])rect(x,-4,1.4,4,'#6b5b51');
    sign(title,'#544941',-4.75,1.85);
    for(let i=0;i<width;i+=.49)rect(i,-1.92,.087,1.92,'#314749');
    rect(0,-1.93,width,.1,'#344749');rect(1,-2.63,1,.8,'#d1b585')
  }else if(kind==='hospital'){
    storefront('#277f8d');sign(name+'人民医院','#137889',-5.85,2.31);
    rect(width/2-1.49,-height-2.8,2.98,2.93,'#fffdf3');
    rect(width/2-.34,-height-2.51,.68,2.33,'#da4843');rect(width/2-1.16,-height-1.69,2.32,.68,'#da4843');
    rect(.5,-2.61,3.2,1.2,'#b33932');word('急 诊',2.1,-1.66,.84,2.92)
  }else if(kind==='office'||kind==='school'){
    const school=kind==='school',color=school?'#994f36':'#4c6272';
    for(let i=0;i<6;i++)rect(.4+i*(width-1.4)/5,-4.4,.58,4.4,'#f8edda');
    sign(name+(school?(k%2?'实验小学':'第一中学'):'政务服务中心'),color,-6.2,2.18);
    shape([0,-6.2,width/2,-8.18,width,-6.2],'#d8c2a3');
    disk(width/2,-7,.57,'#f8f0dc');rect(width/2-.043,-7.42,.086,.43,color);rect(width/2,-7,.31,.086,color)
  }else{
    const shops=[['山河书店','#2f615a'],['鲜果超市','#558043'],['四季花坊','#975e79'],['同康药房','#26796b'],['南街面馆','#a33e2f'],['站前便利店','#265482']];
    const [title,color]=k%3===0?[district.shop,district.trim]:shops[k%shops.length];
    storefront(color);sign(title,color,-5.83,2.28);
    for(let i=0;i<16;i++)rect(width*i/16,-3.6,width/16,.57,i%2?'#f1e1c0':color);
    if(kind==='snack'){
      ctx.translate(side===1?-1.4:width-3.6,0);
      disk(2.83,-1.88,.23,'#d7a27d');rect(2.54,-2.15,.58,.17,'#f2e9c7');
      rect(2.62,-1.68,.52,.58,'#fbe5b6');
      rect(2.71,-1.61,.36,.6,'#683e37');
      rect(0,-1.14,5,1.09,'#b7522c');rect(-.16,-1.23,5.32,.2,'#e7c687');
      for(const a of [.2,4.7])rect(a,-2.62,.09,1.59,'#53453b');
      rect(-.22,-3.12,5.44,.94,'#c03427');word(k%2?'早点 · 豆浆':'热干面 · 馄饨',2.5,-2.39,.61,5.05);
      for(let i=0;i<7;i++)disk(.41+i*.54,-1.38,.19,i%2?'#f8d396':'#df994f');
      for(let i=0;i<7;i++){const t=(i/7+trip.clock*.62)%1;disk(3.96+.19*Math.sin(t*5),-1.42-t*.84,.12+t*.12,'rgba(255,255,255,'+(.68*(1-t))+')')}
    }
  }
  ctx.restore()
}

// Integrate road length around bends, so vehicles follow the curve at constant speed.
function streetMileage(total){
  const step=4,n=Math.ceil((total+limitZ+20)/step);
  const chain=new Float64Array(n+1);
  let prev=streetBend(0);
  for(let i=1;i<=n;i++){
    const bend=streetBend(i*step);
    chain[i]=chain[i-1]+Math.hypot(step,bend-prev);
    prev=bend
  }
  function distance(m){
    const i=clamp(Math.floor(m/step),0,n-1);
    return blend(chain[i],chain[i+1],m/step-i)
  }
  function at(d){
    let a=0,b=n;
    while(b-a>1){
      const i=(a+b)>>1;
      if(chain[i]<=d)a=i;else b=i
    }
    return step*(a+(d-chain[a])/(chain[b]-chain[a]))
  }
  return {distance,at}
}
function streetScale(m){
  return Math.hypot(1,(streetBend(m+1)-streetBend(m-1))*.5)
}
function streetSurface(p,q,side,m,id){
  const a=roadAxis(m,side),b=roadAxis(m+3,side);
  const x=p.x+a*p.s,u=q.x+b*q.s;
  const sa=streetScale(m)*p.s,sb=streetScale(m+3)*q.s;
  if(min(x,u)>view.width+5*max(sa,sb)||max(x,u)<-5*max(sa,sb))return;
  const strip=(l,r,c)=>shape([x+l*sa,p.y+.36,x+r*sa,p.y+.36,u+r*sb,q.y-.39,u+l*sb,q.y-.39],c);
  ctx.save();ctx.globalAlpha*=streetFade(m);
  strip(-4.39,4.39,'#b9b3a6');strip(-2.78,2.78,'#e3dcd0');
  strip(-2.62,2.62,'#656d70');
  if(m%9<4)strip(-.055,.055,'#f7d28b');
  if(weatherLevel('雨')>.02){
    ctx.save();ctx.globalAlpha*=weatherLevel('雨')*.46;
    strip(-2.6,2.6,'#2c4557');strip(-1.37,-1.15,'#a0b4c0');strip(1.16,1.38,'#a0b4c0');ctx.restore()
  }
  weatheredStreet(strip,districtAt(id,m,side),m);
  ctx.restore()
}

// Around junctions the frontage road bends out of the way. Populate the
// remaining plots, testing the full depth of each against both running lines.
function stationDistricts(l){
  const rows=new Map(),total=l.len*OPTICAL;
  for(let m=12;m<total+limitZ;m+=24){
    const i=sceneIndex(l,m/OPTICAL),hood=trip.neighborhoods[i];
    if(!hood||[2,3,9].includes(l.points[i].t))continue;
    const {id,level}=hood,pop=towns[id].pop;
    const y=yardAt(m),forks=trip.forks.filter(f=>m>=f.lo-25&&m<=f.hi);
    const station=y.distance<y.home.extent+320;
    const restricted=streetBend(m)>0||!frontageClear(m,23)||forks.length||
      y.home.leads.length&&y.distance<y.home.reserve;
    if(!restricted&&!station&&m<total)continue;
    if(trip.overpasses.some(a=>m<a.m+14&&m+21>a.m-14))continue;
    for(const side of [-1,1]){
      const fields=trip.fields[i][side>0?'right':'left'];
      const keep=[];
      const avoid=(axis,r)=>keep.push([side*axis-r,side*axis+r]);
      for(let d=0;d<=20;d+=4){
        const at=m+d,yard=yardAt(at);
        avoid(outside(yard,side),11);
        if(trip.streets[i])avoid(roadAxis(at,side),6*streetScale(at));
        for(const lead of yard.home.leads)if(yard.distance<lead.reach)
          for(const mate of [true,false])avoid(leadAxis(lead,at,mate),8);
        for(const f of forks){
          const z=(at-f.m)*f.sense;
          if(z>=0&&z<f.reach)for(const lane of [0,1])avoid(forkAxis(f,z,lane),10)
        }
      }
      for(const tier of [1,0]){
        const n=noise(m,side+id*9+tier,1);
        if(n>.57+pop*.024+level*.12||!tier&&!restricted&&m<total)continue;
        const width=11+5*n;
        let near=(tier?69:21)+n*(tier?40:19);
        for(const [a,b] of keep.sort((a,b)=>a[0]-b[0])){
          if(near<b&&near+width>a)near=b+1
        }
        if(near>(tier?128:55)||fields[tier?3:1].water<.4)continue;
        if(!tier&&trip.blocks.has(m/3)&&m<total)continue;
        if(!tier&&m<total&&frontageClear(m,22)&&!forks.length)continue;
        const floors=round(1.6+pop*(.22+level*.59)*(.45+n*.79)*(tier?1.16:.71));
        const row=rows.get(m/3)||[];
        row.push({id,side,near,width,floors:clamp(floors,2,17),tier});
        rows.set(m/3,row)
      }
    }
  }
  return rows
}
function drawDistrict(p,q,j,b){
  const {id,side,near,width,floors,tier}=b;
  const a=projectSide(p,side*near),c=projectSide(q,side*near);
  const hillside=trip.relief[sceneIndex(trip.l,j*3/OPTICAL)][side>0?1:0];
  // The station stays level. Buildings higher up the slope stand on terraces.
  const rise=tier?hillside.hill*(4+12*noise(j,side,8)):0;
  if(min(a.x,c.x)>view.width&&side>0||max(a.x,c.x)<0&&side<0)return;
  const style=districtAt(id,j*3,side);
  const height=floors*3.2,left=a.x+(side<0?-width*p.s:0);
  if(tier){
    if(rise>.4){
      const depth=rise*p.s;
      box(left,p.y-depth,width*p.s,depth+1,'#897f6d');
      shape([a.x,p.y,c.x,q.y,c.x,q.y-rise*q.s,a.x,p.y-depth],'#615e50');
      for(let r=1;r<rise;r+=1.44)box(left,p.y-r*p.s,width*p.s,max(.6,.072*p.s),'#5a5349');
      box(left,p.y-depth,width*p.s,max(1,.28*p.s),'#d8d4bd');
      a.y-=depth;c.y-=rise*q.s
    }
    const pic=scenery.houses[min(7,floors-2)+8*(j%3?1:0)];
    const h=height*p.s;
    ctx.drawImage(pic,left,a.y-h,width*p.s,h);
    ctx.save();ctx.globalAlpha*=.26;box(left,a.y-h,width*p.s,h,style.sun);ctx.restore();
    shape([a.x,a.y,c.x,c.y,c.x,c.y-height*q.s,a.x,a.y-h],style.shade);
    for(let k=1;k<height;k+=3.2)
      shape([a.x,a.y-k*p.s,c.x,c.y-k*q.s,c.x,c.y-(k+1.42)*q.s,a.x,a.y-(k+1.42)*p.s],'#384e5d');
    box(left,a.y-h,width*p.s,max(1,.42*p.s),style.trim);
    ctx.save();ctx.globalAlpha*=settled(style.snow);
    box(left,a.y-h,width*p.s,max(1,.42*p.s),'#f0f9ff');ctx.restore();
    box(left+width*.31*p.s,a.y-h-1.4*p.s,width*.33*p.s,1.4*p.s,style.shade)
  }else{
    cityBlock(a,c,side,id,j,width,floors);
    townTree(style,a.x+side*p.s*1.4,p.y,p.s*5.8,j)
  }
}
