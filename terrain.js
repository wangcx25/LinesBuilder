'use strict';
const W=840,H=460,PX=340,PY=190,MW=W+PX*2,MH=H+PY*2;
let towns,land,water,peaks,world,windmills,glints,noiseGrid,phase;
const maps=['青川平原','云海山地','双溪河谷'];
const terrainNames=['平原','林地','山地','河流'];
function noise(x,y,k){
  let a=x/k,b=y/k,i=Math.floor(a),j=Math.floor(b);
  a-=i;b-=j;a*=a*(3-2*a);b*=b*(3-2*b);
  let n=(i&255)+((j&255)<<8);
  return (noiseGrid[n]*(1-a)+noiseGrid[n+1]*a)*(1-b)+(noiseGrid[n+256]*(1-a)+noiseGrid[n+257]*a)*b
}
const cell=(x,y)=>round(x)+PX+(round(y)+PY)*MW;
const terrain=(x,y)=>land[cell(x,y)]||0;
function createWorld(seed){
  rng=random(18380+seed*821);phase=seed*3.3;
  noiseGrid=Float32Array.from({length:66000},rng);
  world=surface(MW,MH);use(world);ctx.translate(PX,PY);
  land=new Uint8Array(MW*MH);water=new Float32Array(MW*MH);windmills=[];glints=[];
  towns=[
    [113,139,'青石镇',3.2],[343,100,'松林镇',4.6],[654,110,'云岭市',8.5],
    [407,220,'临川市',16.8],[174,281,'麦田镇',5.3],[708,254,'东港市',10.2],
    [273,353,'南安镇',3.8],[574,340,'柳湾镇',6.4]
  ].map(([x,y,name,pop],id)=>({id,x:x+(seed?rand(-27,23):0),y:y+(seed?rand(-12,12):0),name,pop:seed?rand(21,155)/10:pop}));
  peaks=[];
  for(let [x,y,h] of [
    [2,88,80],[41,68,67],[87,71,90],[148,47,78],[193,38,46],[45,97,41],
    [401,17,57],[459,48,70],[511,83,86],[563,70,68],[606,30,60],[478,101,53],[535,119,59],[569,107,38],
    [819,154,80],[778,172,59],[739,181,41],[871,118,70],
    [-17,320,75],[22,353,98],[78,370,83],[115,385,58],[163,391,40],[37,410,55],
    [696,433,61],[744,407,80],[794,388,57],[833,421,91],[876,381,70],
    [388,504,67],[416,491,46],[-150,167,86],[1050,232,92],[254,-92,106],
    ...(seed===1?[[258,183,62],[302,176,40],[579,286,73],[540,265,46],[93,219,40]]:[])
  ]){
    if(seed){x+=rand(-23,23);y+=rand(-9,9);h+=rand(-7,12)}
    peaks.push({x,y,h,w:round(h*(.58+rng()*.21))})
  }
  const colors=['#8ac354','#96cd59','#a3d45f','#acda67','#b6dc6a','#c2e373','#cbe67d'];
  const img=ctx.createImageData(MW,MH),buf=new Uint32Array(img.data.buffer),rgb={};
  function paint(i,col){buf[i]=rgb[col]||(rgb[col]=parseInt('ff'+col.slice(5)+col.slice(3,5)+col.slice(1,3),16))}
  let s=Math.sin;
  for(let y=-PY;y<H+PY;y++){
    let river=309+.59*(y-157)+24*s(y/24+phase)+18*s(y/50+1)+32*s(y/91+3+phase);
    let rw=11+3*s(y/35)+5*s(y/22+2)**2+max(0,y-280)*.06;
    for(let x=-PX;x<W+PX;x++){
      let i=cell(x,y),n=noise(x,y,34),m=noise(x,y,9),a=noise(x,y,65),b=noise(x,y,3);
      let d=abs(x-river)-rw;
      if(x>305)d=min(d,max(345-x,abs(y-(285-(x-390)*.33+15*s(x/33+phase)+6*s(x/15)))-7-3*s(x/28)));
      d=min(d,(Math.hypot((x-618)/1.65,y-192)-31)*1.2);
      if(seed===2)d=min(d,abs(y-202-37*s(x/47))-9);
      d+=(n-.5)*11+(m-.5)*6+(b-.5)*2;
      if(d<9)for(let t of towns)d=max(d,35-Math.hypot(x-t.x,(y-t.y)*1.32));
      water[i]=d;
      let col=colors[clamp(Math.floor((a*.26+n*.41+m*.18+b*.07+rng()*.08)*9)-1,0,6)];
      if(d<0){
        land[i]=3;
        col=d> -1.4?'#bbf2df':d> -4?'#62d1db':d> -8?'#44bada':d> -14?'#359fd4':'#318bc6'
      } else if(d<1.3)col='#99703d';
      else if(d<3.5)col='#fee59b';
      else if(d<5)col='#c3cf62';
      else if(n*.6+a*.22+m*.18>.588){land[i]=1;col=n>.71?'#579944':'#79b647'}
      paint(i,col)
    }
  }
  ctx.putImageData(img,0,0);
  for(let p of peaks)for(let y=p.y-p.h;y<p.y+5;y++){
    let dx=(1-(p.y-y)/p.h)*p.w;
    for(let x=round(p.x-dx);x<=p.x+dx;x++)land[cell(x,y)]=2
  }
  for(let i=0;i<32000;i++){
    let x=rand(-PX,W+PX),y=rand(-PY,H+PY),v=terrain(x,y);
    if(v===3){
      if(i%2)box(x,y,rand(1,6),1,pick(['#95e6ed','#67cede','#4aadd8']));
      if(i%9===0)glints.push([x,y,rng()*6]);
    }else if(v===0){
      let c=pick(['#90c854','#d2ea77','#88bc48','#dae977']);
      box(x,y,rand(1,4),1,c);
      if(i%3===0){box(x-1,y-1,1,1,c);box(x+1,y-2,1,2,c)}
      if(i%13===0){for(let j=0;j<4;j++){let a=x+rand(-5,5),b=y+rand(-3,3);box(a,b,1,2,'#599b44');box(a,b,2,1,pick([white,'#ffeb54','#ffae48']))}}
    }
  }
  // Farm plots are placed only on dry land.
  for(let t of towns){
    let {x,y}=t;
    for(let i=0;i<16;i++){
      let a=x+rand(-4,3)*19,b=y+rand(-2,2)*13;
      if(abs(a-x)<24&&abs(b-y)<14||water[cell(a,b)]<16||terrain(a,b)===2)continue;
      field(a,b)
    }
  }
  const layers=peaks.map(p=>[p.y,()=>mountain(p)]);
  for(let i=0;i<19500;i++){
    let x=rand(-PX,W+PX),y=rand(-PY,H+PY),v=terrain(x,y);
    if(v>=2||water[cell(x,y)]<4||v!==1&&rng()>.054||towns.some(t=>Math.hypot(x-t.x,(y-t.y)*1.45)<47))continue;
    let h=rand(8,19),fir=noise(x,y,85)>.46||rng()<.32;
    layers.push([y,()=>tree(x,y,h,fir)])
  }
  for(let [x,y] of [[203,111],[92,259],[364,323],[614,311],[762,73],[500,179],[44,206],[205,355]]){
    if(water[cell(x,y)]<5||terrain(x,y)===2)continue;
    layers.push([y,()=>mill(x,y)])
  }
  for(let t of towns)layers.push([t.y+12,()=>village(t)]);
  layers.sort((a,b)=>a[0]-b[0]).forEach(a=>a[1]());
  // Keep all station sites buildable.
  for(let {x,y} of towns)for(let j=-12;j<=12;j++)for(let i=-20;i<=20;i++)land[cell(x+i,y+j)]=0
}
function field(x,y){
  let [a,b]=pick([['#bc8739','#f7c657'],['#d1a23e','#ffe17a'],['#75ac36','#aad34a'],['#9ab539','#dce861']]);
  frame(x-9,y-6,18,12,b,'#99ae46');
  for(let i=0;i<5;i++)box(x-8,y-5+i*2,16,1,a)
}
function tree(x,y,h,fir=true){
  let [d,m,l,u]=pick([['#245744','#30764a','#4e9f45','#87c74b'],['#245b43','#398144','#65af3e','#a9d94e'],['#245241','#2d6d4b','#409253','#6abc58'],['#275b3a','#528d37','#86bb37','#c2dc4b']]);
  let w=round(h*.32);
  oval(x+2,y,w,2,'#629b40');box(x-1,y-4,3,5,'#55472d');box(x-1,y-3,1,3,'#a87139');
  if(fir){
    for(let j=0;j<3;j++){
      let a=w-j,b=y-2-round(j*h*.22),t=b-round(h*.53);
      poly([x-a-1,b,x,t,x+a+2,b,x+1,b+2],d);poly([x-a,b-1,x,t+1,x+a,b,x,b+1],m);
      poly([x-a,b-1,x,t+1,x+1,b-2,x-2,b],l);line(x-a+1,b-2,x,t+2,u)
    }
  }else{
    w+=1;let b=y-2-w;
    oval(x,b,w+1,w,d);oval(x,b-2,w,w-1,m);oval(x-1,b-3,w-1,w-2,l);oval(x-2,b-4,w-2,max(1,w-4),u);
    box(x+1,b-3,2,2,u);box(x-3,b+1,3,1,l)
  }
}
function mountain({x,y,w,h}){
  let snowy=h>54, top=y-h;
  const rock=['#464d59','#59616a','#73777a','#93908a','#b6ab95','#d0bf9e','#ead8af'];
  const snow=['#637c99','#809cb9','#a2bcd5','#c9deeb','#ebf5f2','#fffdf2','#ffffff'];
  for(let j=0;j<h;j++){
    let v=j/h,k=round(w*(v*.94+.07*noise(x,j,13))),shift=round((noise(x,j,20)-.5)*w*.33);
    for(let i=-k;i<=k;i++){
      let dx=i/(k||1),u=x+i+shift,b=top+j;
      let r=noise(150+dx*17,x+j*.055,3),m=noise(u,b,6),a=noise(u,b,2);
      let val=clamp(Math.floor(3-dx*2.5+(r-.55)*6+(m-.5)*2+(a-.5)*1.5-v*1.2),0,6);
      let col=(snowy&&v<.26+r*.24-m*.13+Math.cos(dx*12)*.05?snow:rock)[val];
      if(abs(i)>k-2)col=rock[0];
      if(v>.75+m*.16+r*.05)col=['#476340','#5e793d','#829447','#9faa53'][clamp(val-1,0,3)];
      if(v<.87+.13*noise(u,y,10))box(u,b,1,1,col)
    }
  }
  for(let i=0;i<w*.78;i++)tree(x+rand(-w,w),y-rand(0,round(h*.1)),rand(6,14))
}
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
function village({x,y,pop,id}){
  let big=pop>7,wide=big?39:28;
  oval(x,y,wide+3,13,'#abaf53');oval(x,y,wide,12,'#dfb66f');
  for(let a=-wide;a<wide;a+=8)box(x+a,y+rand(-5,7),rand(4,10),rand(3,5),'#f8d892');
  for(let d of [-1,1]){tree(x+d*wide,y,17);tree(x+d*(wide-5),y-6,13,false);tree(x+d*(wide-2),y+8,11,false)}
  for(let i=big?-2:-1;i<=(big?2:1);i++)house(x+i*13,y-4,rand(11,14),rand(10,big?19:13),pick([0,1,2,1]));
  for(let i of [-1,1])house(x+i*(big?18:14),y+5,rand(14,18),rand(10,14),id%3===1?1:0);
  house(x,y+3,big?14:17,big?25:16,big?0:2,big);
  if(big)for(let i of [-1,1])house(x+i*27,y+9,11,9,2);
  house(x-7,y+10,12,8,id%2?0:1);house(x+8,y+11,13,8,0);
  box(x-4,y+12,9,2,'#f7d188')
}
function mill(x,y){
  oval(x,y,9,2,'#729840');poly([x-6,y,x-3,y-17,x+4,y-17,x+7,y],ink);
  poly([x-5,y,x-2,y-16,x+3,y-16,x+6,y],'#ffe3ab');box(x-1,y-5,3,5,'#995232');
  poly([x-6,y-14,x,y-21,x+7,y-14],'#ad4329');windmills.push([x,y-14])
}
function blades(x,y,time){
  for(let i=0;i<4;i++){
    let a=i*Math.PI/2+time*.0005,u=Math.cos(a),v=Math.sin(a);
    line(x,y,x+u*12,y+v*12,'#775338',2);
    line(x+u*5-v,y+v*5+u,x+u*11-v,y+v*11+u,'#fff5cf',2)
  }
  box(x,y,2,2,'#743e23')
}
