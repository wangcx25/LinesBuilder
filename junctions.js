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
