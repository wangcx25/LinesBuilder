'use strict';
// Each portal has a local relief profile sampled across and behind the actual
// track entrance. Generate the cliff texture only for the next visible ridge.
function mountainFace(span){
  const l=trip.l,d=span.a/OPTICAL,p=along(l,d),theta=direction(l,d);
  const dx=Math.cos(theta),dy=Math.sin(theta);
  const w=1536,h=512,canvas=surface(w,h),g=canvas.getContext('2d'),img=g.createImageData(w,h);
  const seed=round(p.x*43+p.y*71),r=random(seed+state.seed);
  const pine=[];
  for(let x=0;x<w;x++){
    const u=(x/w-.5)*20;
    let z=0,cold=0,dry=0,pines=0;
    for(const depth of [0,1.15,2.8,5,8,12]){
      const a=p.x-u*dy+depth*dx,b=p.y+u*dx+depth*dy;
      const f=fieldAt(a,b),biome=habitat[cell(a,b)];
      z=max(z,(f.z-p.h*.69)/(1+depth*.082));
      if(depth<3){
        cold+=(biome===6)/3;dry+=(biome===5)/3;pines+=(biome===1)/3
      }
    }
    const rough=noise(x,seed,97)*.54+noise(x,seed,32)*.32+noise(x,seed,9)*.14;
    const edge=smooth((10-abs(u))/3.7);
    const height=clamp((87+z*.22+rough*91)*edge,0,h-16);
    const top=h-height;
    const side=sat((abs(u)-.18)*1.36);
    for(let y=Math.ceil(top);y<h;y++){
      const i=(y*w+x)*4,f=(y-top)/height;
      const a=x+y*.42+noise(x,y+seed,39)*19;
      const b=noise(a,y+seed,29),k=noise(a,y,6);
      const crack=abs(b-.51),face=abs(noise(a,y,64)-.5)*2;
      const moss=sat((face*.48+k*.26+f*.45+side*.19-.64+pines*.17)*4);
      const shade=clamp(.71+rough*.32+(k-.54)*.44+(r()-.52)*.21+.22*(b-.48)-sat((.06-crack)*19)*.31,.33,1.28);
      const frost=max(cold*sat(.72+(k-.55)*2+face*.55),smooth((z-650)/750)*(1-f));
      const fog=(1-f)*.29;
      const channel=(rock,green,sand,snow,sky)=>{
        const tone=blend(blend(rock,green,moss),sand,dry);
        return blend(blend(tone,snow,frost)*shade,sky,fog)
      };
      img.data[i]=channel(135,51,218,228,167);
      img.data[i+1]=channel(127,90,161,240,190);
      img.data[i+2]=channel(112,53,94,251,214);
      img.data[i+3]=255*smooth(edge*2)
    }
    if(dry<.6&&edge>.18){
      const count=pines>.4?4:2;
      for(let n=0;n<count;n++){
        const y=top+height*(n===0?.015:r());
        if(abs(u)<.51&&y>h-54||r()>.29+pines*.32)continue;
        pine.push({x,y,size:4+r()*15+9*(y-top)/h,cold:max(cold,smooth((z-1120)/360))})
      }
    }
  }
  g.putImageData(img,0,0);
  for(const {x,y,size,cold} of pine.sort((a,b)=>a.y-b.y)){
    g.globalAlpha=1;
    g.drawImage(scenery.fir,x-size*.37,y-size*.87,size*.74,size);
    g.globalAlpha=cold;
    g.drawImage(scenery.snowFir,x-size*.37,y-size*.87,size*.74,size)
  }
  const biome=habitat[cell(p.x,p.y)];
  return {canvas,cold:biome===6,dry:biome===5}
}
function approachRidge(span,p,distance){
  if(!span.face){
    // Bound texture memory on mountain routes with a chain of short tunnels.
    for(const s of trip.spans)if(s.face&&s.b<trip.d*OPTICAL-600)delete s.face;
    span.face=mountainFace(span)
  }
  const rock=span.face;
  const alpha=smooth((2650-distance)/1630);
  if(alpha<.001)return;
  const s=p.s*distance/(distance+119);
  ctx.save();ctx.globalAlpha*=alpha;
  ctx.drawImage(rock.canvas,p.x-384*s,p.y-256*s,768*s,256*s+1);
  ctx.restore()
}
const boreRadius=3.18,spring=4.16;
function borePath(p,r=boreRadius,path=ctx){
  const {x,y,s}=p,cy=y-s*spring;
  path.moveTo(x-r*s,y+1);path.lineTo(x-r*s,cy);
  path.arc(x,cy,r*s,Math.PI,2*Math.PI);
  path.lineTo(x+r*s,y+1)
}
function tunnelTrim(p,width,color,extra=0){
  ctx.beginPath();borePath(p,boreRadius+extra);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
}
function lining(p,q,color){
  const {x,y,s}=q;
  ctx.beginPath();borePath(p);
  ctx.lineTo(x+boreRadius*s,y+1);
  ctx.arc(x,y-spring*s,boreRadius*s,0,Math.PI,true);
  ctx.lineTo(x-boreRadius*s,y+1);ctx.closePath();ctx.fillStyle=color;ctx.fill()
}
function portalWall(front,mate,rock,id){
  const {x,y,s}=front,left=mate.x;
  const frost=rock.cold;
  const tone=rock.dry?['#deb579','#bf9464','#886848']:frost?['#aebbc1','#899ca8','#515f68']:['#bab9ab','#8c8b7f','#55594f'];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left-13*s,y+1);ctx.lineTo(left-7*s,y-7.8*s);ctx.lineTo(left-5*s,y-9*s);
  ctx.lineTo(x+5*s,y-9*s);ctx.lineTo(x+7*s,y-7.8*s);ctx.lineTo(x+13*s,y+1);
  ctx.closePath();
  for(const p of [front,mate]){borePath(p);ctx.closePath()}
  ctx.clip('evenodd');
  const wide=x-left+26*s;
  ctx.fillStyle=gradient(y-9*s,y,tone);ctx.fillRect(left-13*s,y-9*s,wide,9*s+1);
  for(let j=0;j<15;j++){
    const v=y-.62*s*j;
    for(let k=-13;k<=8;k++){
      ctx.fillStyle='rgba(245,249,248,'+(.03+noise(k,j,1)*.14)+')';
      ctx.fillRect(x+(2*k+(j%2))*s,v-.615*s,1.97*s,.58*s)
    }
  }
  ctx.restore();
  for(const [i,p] of [mate,front].entries()){
    const u=p.x;
    tunnelTrim(p,s*.74,'#575854',.36);
    tunnelTrim(p,s*.58,frost?'#d9e4e7':'#c3bead',.39);
    tunnelTrim(p,max(.6,s*.054),'#f0e9d2',.74);
    for(let j=0;j<19;j++){
      const a=Math.PI*j/18,c=Math.cos(a)*s,v=Math.sin(a)*s;
      shape([u+c*3.31,y-spring*s-v*3.31,u+c*3.87,y-spring*s-v*3.87],'#615e54',true,max(.42,s*.022))
    }
    for(const sign of [-1,1]){
      const edge=u+(sign*3.59-.2)*s;
      box(edge,y-2.3*s,.4*s,2.3*s,'#292e2c');
      for(let j=0;j<4;j++)box(edge,y-(j*.54+.53)*s,.4*s,.28*s,'#ffca50')
    }
    if(s>3){
      box(u-1.81*s,y-8.83*s,3.62*s,.71*s,'#2b444a');
      ctx.fillStyle='#fbf7e0';ctx.textAlign='center';ctx.font='bold '+.47*s+'px Microsoft YaHei';
      ctx.fillText('隧道 '+id+' · '+(i?'右线':'左线'),u,y-8.28*s,3.3*s)
    }
  }
  box(left-5.11*s,y-9.15*s,x-left+10.22*s,.26*s,'#dad6c6');
  ctx.save();ctx.globalAlpha*=settled(frost?1:0);
  box(left-5.11*s,y-9.15*s,x-left+10.22*s,.26*s,'#f6fdff');ctx.restore()
}
// The left bore is visible from the approach only. Its wall masks any
// opposing train and wires as soon as the cab passes into the right bore.
function drawBore(span,point,position,near,w,h){
  const {a,b}=span;
  const z0=max(near,a-position),z1=min(limitZ,b-position);
  if(z1<=z0)return;
  const front=point(z0),back=point(z1),mate=projectSide(front,-trackGap(a));
  const outside=a-position>near;
  if(outside){
    ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);
    for(const p of [front,mate]){borePath(p);ctx.closePath()}
    ctx.clip('evenodd');approachRidge(span,front,z0);ctx.restore();
    ctx.save();ctx.beginPath();borePath(mate);ctx.closePath();ctx.clip();
    ctx.fillStyle=gradient(mate.y-7*mate.s,mate.y,['#090e13','#11181b','#252c30','#42484a']);
    ctx.fillRect(0,0,w,h);
    for(let k=96;k>=0;k-=3){
      const t=point(z0+k),p=projectSide(t,-trackGap(a));
      tunnelTrim(p,max(.4,t.s*.045),'#51514f9c');
      if(!(k%12))for(const sign of [-1,1])box(p.x+(sign*2.94-.1)*t.s,p.y-4*t.s,.17*t.s,.13*t.s,'#ffdc93');
      if(k>0)for(const sign of [-1,1]){
        const q=projectSide(point(z0+k-3),-trackGap(a));
        shape([p.x+sign*.75*p.s,p.y,q.x+sign*.75*q.s,q.y],'#909698',true,max(.4,p.s*.07))
      }
    }
    ctx.restore()
  }
  ctx.save();ctx.beginPath();borePath(front);ctx.closePath();ctx.clip();
  if(b-position>=limitZ){
    ctx.beginPath();borePath(back);ctx.fillStyle='#080e12';ctx.fill()
  }
  const count=Math.ceil(Math.log(z1/z0)*22);
  for(let i=count-1;i>=0;i--){
    const p=point(z0*Math.pow(z1/z0,i/count)),q=point(min(z1,z0*Math.pow(z1/z0,(i+1)/count)*1.009));
    const light=clamp(1-p.z/66,.06,.88)+.6*sat(1-(b-position-p.z)/25)+.37*sat(1-(p.z+position-a)/14);
    const tone=v=>'rgb('+round(9+light*v)+' '+round(15+light*v)+' '+round(22+light*v)+')';
    lining(p,q,gradient(p.y-p.s*7,p.y,[tone(25),tone(72),tone(89),tone(33)]))
  }
  for(let k=Math.floor((position+z1)/3);k*3>position+z0;k--){
    const p=point(k*3-position);
    tunnelTrim(p,max(.48,.048*p.s),'#03090d88');
    if(k%4===0)for(const side of [-1,1]){
      const x=p.x+side*p.s*3.05,y=p.y-p.s*4.03;
      if(p.z<120)mist(x,y,p.s*.88,'rgba(255,210,126,.52)');
      ctx.fillStyle=p.z>130?'#e0c296':'#fff7ce';
      ctx.fillRect(x-.11*p.s,y-.08*p.s,max(.42,.22*p.s),max(.34,.16*p.s))
    }
  }
  for(const side of [-1,1])for(const ht of [.28,.41,1.35,1.4]){
    const pts=[];
    for(let z=z0;z<z1;z=min(z1,z*1.15)){
      const p=point(z);pts.push(p.x+side*3.1*p.s,p.y-ht*p.s)
    }
    pts.push(back.x+side*3.1*back.s,back.y-ht*back.s);
    shape(pts,ht<1?'#ccac6599':'#121d25',true,1.6)
  }
  for(let k=Math.floor((position+z1)/3);k*3>position+z0-3;k--){
    const z=max(z0,k*3-position),end=min(z1,k*3-position+3);
    if(z<end)contactSpan(point(z),point(end),position+z,position+end,true)
  }
  ctx.restore();
  if(outside)portalWall(front,mate,span.face,span.number)
}
