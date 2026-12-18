'use strict';
function flyHeight(d){
  return 10.6*smooth((d-350)/390)*(1-smooth((d-1010)/393))
}
function elevatedAt(m){
  const {home,distance}=yardAt(m);
  return home.elevated?flyHeight(distance):0
}
// Render a rail strip in world space. The sleepers, deck, piers and contact
// wire share its centre line, including on the far side of a grade separation.
function branchingRails(rail,point,ground,m,yard,j){
  const {home,distance:d}=yard;
  const up=home===trip.traffic.start?1:-1;
  for(const b of home.leads){
    const first=b.start+b.split-2;
    if(d<first-3||d>b.reach||m>=trip.traffic.total)continue;
    const z=rail.z;
    const height=dist=>b.over?flyHeight(dist):b.under?-flyHeight(dist):0;
    const sample=t=>{
      const u=m+t,dist=d+up*t;
      const p=projectSide(point(z+t),leadAxis(b,u));
      p.y-=height(dist)*p.s;
      return p
    };
    const a=sample(0),q=sample(3.04);
    if(max(a.x,q.x)<-6*a.s||min(a.x,q.x)>view.width+6*a.s)continue;
    ctx.save();ctx.globalAlpha*=smooth((b.reach-d)/min(126,b.reach*.17));
    const strip=(l,r,y,v,c)=>{
      shape([a.x+l*a.s,a.y-y*a.s,a.x+r*a.s,a.y-v*a.s,
        q.x+r*q.s,q.y-v*q.s,q.x+l*q.s,q.y-y*q.s],c)
    };
    const viaduct=b.over&&height(d)>.14;
    if(viaduct){
      const groundP=projectSide(ground(z),leadAxis(b,m)),far=projectSide(ground(z+3.04),leadAxis(b,m+3.04));
      const shadow=(p,k)=>[p.x+p.s*k,p.y];
      shape([...shadow(groundP,-2.35),...shadow(groundP,3.35),...shadow(far,3.35),...shadow(far,-2.35)],'#14283438');
      if(j%9===0&&height(d)>1.9&&abs(leadAxis(b,m)+spacing/2)>9.1){
        const rise=groundP.y-a.y;
        box(a.x-.84*a.s,a.y,1.68*a.s,rise,'#737c7c');
        box(a.x-.81*a.s,a.y,.94*a.s,rise,'#bcb8a9');
        shape([a.x-2.31*a.s,a.y+.55*a.s,a.x+2.31*a.s,a.y+.55*a.s,
          a.x+.7*a.s,a.y+2.75*a.s,a.x-.7*a.s,a.y+2.75*a.s],'#b4b2a7')
      }
      strip(-2.48,2.48,-1.16,-1.16,'#424d53');
      for(const k of [-1,1]){
        strip(k*2.48,k*2.48,-1.17,.08,'#969b96');
        strip(k*2.48,k*2.48,-.96,-.72,'#4f626b');
        strip(k*2.55,k*2.55,-.14,.29,'#e0d9c5');
        for(const h of [.66,1.18])strip(k*2.43,k*2.43,h,h+.05,'#435b67');
        box(a.x+k*2.43*a.s,a.y-1.24*a.s,.073*a.s,1.24*a.s,'#45545a')
      }
    }
    if(!viaduct||height(d)<2.65){
      strip(-2,2,0,0,'#736e62');
      strip(-1.54,1.54,.02,.02,'#88857b');
      for(let i=0;i<4;i++){
        const t=sample(i*.75);
        shape([t.x-1.23*t.s,t.y,t.x+1.23*t.s,t.y],'#b2ad9e',true,max(.55,.065*t.s))
      }
      for(const k of [-1,1]){
        strip(k*.66,k*.86,.081,.081,'#403c32');
        strip(k*.72,k*.821,.14,.14,'#e1e1d8')
      }
    }
    for(const h of [5.7,6.39])strip(0,0,h,h+.038,'#333f45');
    if(j%10===0&&(!b.under||abs(leadAxis(b,m)+spacing/2)>14)){
      const k=b.side*2.83;
      box(a.x+k*a.s,a.y-7.1*a.s,.155*a.s,7.15*a.s,'#525b5d');
      shape([a.x+k*a.s,a.y-6.85*a.s,a.x,a.y-6.38*a.s,a.x+k*a.s,a.y-5.4*a.s],'#374951',true,max(.8,.061*a.s))
    }
    if(abs(d-first-60)<1.51){
      const x=a.x+b.entry*3.29*a.s,s=a.s;
      box(x-.072*s,a.y-4*s,.14*s,4*s,'#364248');
      box(x-2.35*s,a.y-4.9*s,4.7*s,1.19*s,'#175269');
      ctx.font='bold '+(.74*s)+'px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff';
      ctx.fillText(b.name+'方向',x,a.y-4.02*s,4.4*s);
      disk(x,a.y-3.06*s,.39*s,'#23323c');disk(x,a.y-3.06*s,.245*s,b.service?'#ff6044':'#69eda0')
    }
    ctx.restore()
  }
}
function stationView(rail,q,j,yard,from,position,remain,point,side){
  const {home}=yard,reverse=home.swap;
  const mirror=p=>({...p,x:view.width-p.x});
  ctx.save();
  if(reverse){
    ctx.translate(view.width,0);ctx.scale(-1,1);
    rail=mirror(rail);q=mirror(q);side=-side;
    const original=point;
    point=z=>mirror(original(z))
  }
  if(side<0&&home.large){
    for(let i=home.count-2;i>=0;i--)secondPlatform(rail,q,j,home,i)
  }
  if(side>0)platform(rail,q,j,home.id,from?trip.crowdA:trip.crowdB,from?-position:remain,point);
  ctx.restore()
}
function platformBoard(text,x,y,width,swap){
  ctx.save();ctx.translate(x+width/2,y);if(swap)ctx.scale(-1,1);
  ctx.textAlign='center';ctx.fillText(text,0,0,width);ctx.restore()
}

// Two turnout toes flank the map junction. The connecting track rejoins
// the through line, while the third arm continues towards its own destination.
const switchLength=216;
function loopAxis(f,d){
  return (f.side>0?0:-spacing)+f.side*5.6*smooth((switchLength-abs(d))/168)
}
function forkAxis(f,d){
  return loopAxis(f,0)+f.side*(.00118*d*d+7*smooth(d/168))
}
function switchStage(f,m){
  const d=m-f.m;
  return d< -90?'分岔':d<46?f.move:'汇合'
}
function countrySwitch(f,m,point,position,j){
  const sense=f.forward?1:-1,d=(m-f.m)*sense,side=f.side;
  if(j%10===0&&d>82&&d<540){
    const p=projectSide(point(m-position),forkAxis(f,d));
    cantilever(p,side,3.25)
  }
  for(const dir of [-1,1])if(j===round((f.m+dir*(switchLength-8))/3)){
    const p=projectSide(point(m-position),-spacing/2-side*4.66);
    const {x,y,s}=p;
    box(x-.47*s,y-.39*s,.94*s,.42*s,'#3b4749');
    box(x-.47*s,y-.44*s,.94*s,.13*s,'#e8b347');
    if(dir>0){
      box(x-.069*s,y-2.3*s,.138*s,2.3*s,'#536462');
      box(x-.72*s,y-2.7*s,1.44*s,1.16*s,'#f1ecd7');
      box(x-.65*s,y-2.63*s,1.3*s,1.02*s,'#175165');
      ctx.save();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold '+.54*s+'px "Microsoft YaHei",sans-serif';
      ctx.fillText('汇合',x,y-1.93*s);ctx.restore()
    }
  }
  if(j===round((f.m-switchLength-68)/3)){
    const k=-side;
    const p=projectSide(point(m-position),k*7.45-spacing/2);
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.s,p.s);
    const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
    for(const x of [-2.5,2.5]){
      rect(x-.09,-5.4,.18,5.4,'#394851');rect(x-.08,-5.4,.07,5.4,'#a6b4b4')
    }
    rect(-3.55,-5.77,7.1,3.54,'#153548');rect(-3.46,-5.68,6.92,3.36,'#f5f3dc');
    rect(-3.37,-5.59,6.74,3.18,'#135368');rect(-3.37,-5.59,6.74,1.35,'#0b374a');
    ctx.textAlign='center';ctx.fillStyle='#ffe4a0';ctx.font='bold .91px "Microsoft YaHei",sans-serif';
    ctx.fillText(f.name+' · '+f.move,0,-4.56,6.2);
    ctx.font='bold 1.02px "Microsoft YaHei",sans-serif';ctx.fillStyle='#fff';
    ctx.fillText('↑  '+towns[trip.l.b].name+'方向',0,-2.97,6.23);
    rect(-3.24,-2.12,6.48,1.22,'#ede7cc');ctx.fillStyle='#183d4d';
    ctx.font='bold .8px "Microsoft YaHei",sans-serif';
    ctx.fillText((side>0?'右':'左')+(f.forward?'岔  ':'线来向  ')+f.dest,0,-1.23,6.05);
    ctx.restore()
  }
  if(j===round((f.m-switchLength-29)/3)){
    const p=projectSide(point(m-position),3.38);
    const {x,y,s}=p;
    box(x-.11*s,y-5.7*s,.22*s,5.7*s,'#425665');
    box(x-.62*s,y-6.4*s,1.24*s,2.78*s,'#1b2c31');
    for(let i=0;i<3;i++)disk(x,y-(5.99-i*.94)*s,.32*s,i===0?'#67ffb2':i===1&&f.move==='转线'?'#ffda4c':'#0b1418');
    box(x-.53*s,y-3.34*s,1.06*s,.85*s,'#fbe4a2');
    ctx.save();ctx.textAlign='center';ctx.fillStyle='#1a3038';ctx.font='bold '+.61*s+'px sans-serif';
    ctx.fillText(String(-f.id).padStart(2,'0'),x,y-2.68*s);ctx.restore()
  }
}
