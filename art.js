'use strict';
// Shared pixel drawing primitives. Every sprite uses integer pixels.
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const min=Math.min,max=Math.max,round=Math.round,abs=Math.abs,clamp=(n,a,b)=>min(b,max(a,n));
function random(seed){
  let n=seed|0;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
let rng=random(42);
const rand=(a,b)=>a+Math.floor(rng()*(b-a+1)),pick=a=>a[rand(0,a.length-1)];
const ink='#222e39',dark='#172534',white='#fff8df',gold='#ffbd36';
function surface(w,h){
  const c=document.createElement('canvas'); c.width=w;c.height=h;return c;
}
let ctx;
function use(c){ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;return ctx}
function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(round(x),round(y),round(w),round(h))}
function frame(x,y,w,h,c,b=ink,t=1){box(x,y,w,h,b);box(x+t,y+t,w-2*t,h-2*t,c)}
function oval(x,y,rx,ry,c){
  for(let i=-ry;i<=ry;i++){let k=round(rx*Math.sqrt(1-(i/(ry+.25))**2));box(x-k,y+i,2*k+1,1,c)}
}
function line(x,y,X,Y,c,w=1){
  let n=Math.ceil(max(abs(X-x),abs(Y-y)))||1;
  for(let i=0;i<=n;i++)box(x+(X-x)*i/n,y+(Y-y)*i/n,w,w,c)
}
function poly(p,c){
  let ys=p.filter((v,i)=>i%2);
  for(let y=Math.ceil(min(...ys));y<max(...ys);y++){
    let cuts=[];
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      let a=p[i+1],b=p[j+1];
      if((a<=y&&y<b)||(b<=y&&y<a))cuts.push(p[i]+(y-a)*(p[j]-p[i])/(b-a))
    }
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i+=2)box(round(cuts[i-1]),y,round(cuts[i])-round(cuts[i-1]),1,c)
  }
}
function train(x,y,body=gold){
  const red='#db552a',sh='#b2652d';
  frame(x+3,y+6,14,12,body);frame(x+2,y+4,16,4,red);box(x+3,y+5,13,1,'#ff9961');
  frame(x+5,y+8,5,6,'#91d4df');frame(x+11,y+8,4,6,'#91d4df');
  box(x+6,y+9,2,2,white);box(x+12,y+9,1,2,white);
  frame(x+18,y+8,5,5,sh);frame(x+26,y+5,5,8,'#536675');frame(x+25,y+4,7,3,'#85939b');
  frame(x+16,y+10,17,9,body);box(x+17,y+11,14,2,'#ffe17a');box(x+17,y+16,15,2,sh);
  for(let i of [21,28])box(x+i,y+11,2,7,'#734639');
  frame(x+31,y+11,4,7,'#9ba9a9');frame(x+33,y+9,4,5,'#ffe87d');
  frame(x+1,y+18,36,4,red);box(x+35,y+21,3,2,ink);box(x+36,y+23,4,2,ink);
  for(let [i,r] of [[9,5],[20,4],[29,4]]){
    oval(x+i,y+22,r,r,dark);oval(x+i,y+22,r-1,r-1,'#91a6ae');oval(x+i,y+22,r-2,r-2,'#384655');box(x+i-1,y+21,2,2,white)
  }
  box(x+8,y+22,21,1,'#d19a66')
}
function icon(c,type){
  let old=ctx;c.width=32;c.height=28;use(c);
  if(type==='money'){
    for(let [x,y] of [[9,21],[9,17],[9,13],[9,9],[21,22],[21,18],[21,14]]){
      oval(x,y,8,4,'#513227');box(x-7,y-2,15,5,'#d67c1b');box(x-4,y,2,3,'#ffe35a');box(x+3,y,2,3,'#ffb52a');
      oval(x,y-2,8,4,'#61381c');oval(x,y-2,7,3,'#ffe853');oval(x,y-2,5,2,'#ffa215');box(x-3,y-3,5,1,'#fff898')
    }
  }else if(type==='rail'){
    for(let y of [3,8,14,21]){
      let a=7-Math.floor(y/4);frame(a,y,32-2*a,y>12?6:5,'#a05a36');box(a+1,y+1,30-2*a,1,'#f7b362')
    }
    for(let d of [-1,1]){
      let x=14+(d*5),X=14+d*10;
      line(x,1,X,23,ink,5);line(x+1,1,X+1,24,'#738392',3);line(x+1,1,X+1,24,'#e4f2ee',2);box(X+1,25,3,1,'#485363')
    }
  }else if(type==='station'){
    frame(3,12,26,14,'#ffc577');frame(2,10,28,5,'#b53e2a');frame(5,7,22,5,'#f46a37');box(5,10,22,2,'#ed6733');
    for(let i of [5,22])frame(i,16,5,7,'#65afc9');
    frame(10,10,12,16,white);frame(13,18,6,8,'#724731');
    for(let i=0;i<8;i++){box(15-i,2+i,2+i*2,2,ink);if(i>1)box(17-i,2+i,i*2-2,1,'#e1512b')}
    oval(15.5,11,4,4,ink);oval(15.5,11,3,3,'#ffffe9');box(15,9,1,3,ink);box(15,11,3,1,ink);box(1,25,30,2,ink)
  }else if(type==='survey'){
    line(18,16,25,22,ink,6);line(20,18,26,23,'#ad5523',3);line(21,18,27,23,'#f1923b',2);
    for(let [r,col] of [[11,ink],[9,'#e5f3e7'],[8,'#445568'],[7,'#71c5e9']])oval(12,11,r,r,col);
    box(8,7,3,2,'#f3ffff');box(7,9,2,3,'#f3ffff');box(10,6,4,1,'#f3ffff');box(15,14,3,1,'#b3effa')
  }else if(type==='drive'){
    frame(5,4,22,19,'#e15b3c');frame(9,1,14,5,'#9dafb5');box(7,5,18,2,'#ff9057');frame(7,7,18,9,'#6ebada');
    box(15,8,2,7,ink);box(9,9,5,2,'#d9faff');box(18,9,5,2,'#d9faff');box(6,16,20,3,white);
    for(let x of [7,20]){frame(x,17,5,5,'#ffd036');box(x,23,4,4,ink)}
    frame(11,21,10,4,'#637180');box(2,26,28,2,ink)
  }else if(type==='land'){
    poly([0,22,11,5,21,22],'#344957');poly([2,21,11,7,19,21],'#92b09b');
    poly([9,22,21,1,32,22],'#334252');poly([11,21,21,3,30,21],'#7398a4');
    poly([14,15,21,3,28,16,21,11,18,15,17,12],'#f8fff7');
    oval(14,22,14,4,'#4e833a');oval(10,21,10,3,'#a1ca46');box(25,19,3,7,'#684628');
    poly([20,21,26,9,32,21],'#204a39');poly([21,20,26,11,29,20],'#428e48')
  }else if(type==='person'){
    oval(15,7,6,6,'#6b5944');oval(15,23,12,9,'#6b5944');ctx.clearRect(0,25,32,4)
  }
  ctx=old
}
function portrait(c){
  let old=ctx;c.width=c.height=40;use(c);
  box(0,0,40,40,'#9bd5e3');box(0,16,40,24,'#bee6e5');box(0,25,40,15,'#ffebaf');
  box(0,19,9,4,white);box(0,17,6,2,white);box(33,14,7,4,white);
  oval(19,40,18,10,ink);oval(19,40,16,9,'#3b5d81');
  frame(14,26,13,10,'#ef9765');poly([11,31,19,40,24,40,29,31,21,34],white);
  box(20,34,3,6,'#aa3730');box(5,34,7,2,gold);box(29,34,5,2,gold);
  oval(20,20,12,12,'#412d29');oval(21,21,10,10,'#ffbf85');
  box(13,17,18,9,'#ffcb91');box(11,15,5,7,'#693c2c');frame(8,21,6,6,'#e28c5c','#613431');box(12,22,3,4,'#ffb37d');
  for(let i of [18,27]){box(i,20,2,4,ink);box(i-1,18,4,1,'#73382b');box(i-2,24,3,2,'#f29566')}
  box(21,27,5,1,'#8a3a2c');box(22,28,3,1,'#db6948');
  oval(18,10,15,7,ink);oval(18,9,13,5,'#3b5b83');box(9,6,17,2,'#54789b');
  frame(8,11,24,6,'#263e58');box(9,12,22,2,'#faba43');box(14,15,21,2,ink);box(18,17,14,1,ink);
  oval(22,10,4,4,ink);oval(22,10,3,3,gold);box(21,8,2,3,white);
  ctx=old
}
use($('#logo'));train(0,2);oval(28,3,3,2,'#c5d6d9');oval(23,2,3,2,'#edf3e2');oval(17,1,2,1,'#94afbc');
