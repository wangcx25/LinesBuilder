'use strict';
// World-space slices follow the same rail centres as the sleepers. Connecting
// wires to the previous mast in screen space would cut corners on bends.
function contactSpan(a,b,m,end,inside=false){
  const height=d=>6.48-.31*Math.sin(Math.PI*d/30)**2;
  const color=inside?'#90989a':'#25343c';
  const wire=(u,v,width)=>{
    if(max(a.x,b.x)<-2||min(a.x,b.x)>view.width+2)return;
    shape([a.x,a.y-u*a.s,b.x,b.y-v*b.s],color,true,clamp(a.s*width,.78,2.25))
  };
  wire(5.55,5.55,.022);
  if(inside)return;
  wire(height(m),height(end),.017);
  if(m%6===0&&a.s>4)
    shape([a.x,a.y-height(m)*a.s,a.x,a.y-5.55*a.s],color,true,clamp(a.s*.013,.68,1.5))
}
function cantilever(p,side,reach){
  const {x,y,s}=p,u=x+s*reach*side,top=y-s*7.12;
  box(u-.095*s,top,.19*s,7.12*s,'#48565b');
  box(u-.09*s,top,.052*s,7.12*s,'#a4ada9');
  if(s>5)for(let k=0;k<9;k++)box(u-.047*s,top+(.45+k*.74)*s,.094*s,.44*s,'#303c41');
  const arm=(pts,width)=>shape(pts,'#34444b',true,max(.75,s*width));
  arm([u,top+.38*s,x-.26*s*side,top+.66*s,u,top+2.04*s],.054);
  arm([x+side*s*.94,y-6.04*s,x+side*s*.36,y-5.55*s,x,y-5.55*s],.043);
  if(s>6)for(const k of [.42,.52,.62])box(u-side*k*s-.024*s,top+.28*s,.052*s,.31*s,'#28363e')
}
function contactGrid(rail,q,m,end,yard,fork,supports,inside=false){
  const far=yardAt(end);
  const on=(a,b)=>contactSpan(projectSide(rail,a),projectSide(q,b),m,end,inside);
  // The driver's running track is always x=0. During a platform crossover
  // the two through tracks shift relative to the cab.
  on(0,0);
  on(-spacing-yard.offset,-spacing-far.offset);
  if(abs(yard.offset)>.06||abs(far.offset)>.06)on(-yard.offset,-far.offset);
  if(inside)return;
  if(fork){
    const d=m-fork.m,t=end-fork.m,sense=fork.forward?1:-1;
    if(min(abs(d),abs(t))<switchLength)on(loopAxis(fork,d),loopAxis(fork,t));
    if(max(d*sense,t*sense)>0&&min(d*sense,t*sense)<540)
      on(forkAxis(fork,max(0,d*sense)),forkAxis(fork,max(0,t*sense)))
  }
  if(!supports)return;
  if(fork&&abs(m-fork.m)<switchLength+38){
    // A portal spans the interlocked area. No pole stands between diverging rails.
    const side=fork.side,d=(m-fork.m)*(fork.forward?1:-1);
    const wide=d>0?abs(forkAxis(fork,d)-loopAxis(fork,0)):0;
    const width=wide<11?wide+8.55:8.55;
    const left=rail.x-(spacing+(side<0?width:3.25))*rail.s;
    const right=rail.x+(side>0?width:3.25)*rail.s;
    const {s,y}=rail;
    for(const x of [left,right]){
      box(x-.12*s,y-7.25*s,.24*s,7.25*s,'#405159');
      box(x-.1*s,y-7.25*s,.074*s,7.25*s,'#abb4ad')
    }
    box(left,y-7.25*s,right-left,.23*s,'#425057');
    box(left,y-7.25*s,right-left,.055*s,'#b8c0be');
    const axes=[0,-spacing,loopAxis(fork,m-fork.m)];
    if(d>0&&wide<11)axes.push(forkAxis(fork,d));
    for(const off of axes)box(rail.x+s*(off-.036),y-7.05*s,.072*s,.6*s,'#344850')
  }else{
    const reach=trip.works.height(m)>1.4?2.44:3.25;
    cantilever(rail,1,reach);
    cantilever(projectSide(rail,-spacing),-1,reach)
  }
}
