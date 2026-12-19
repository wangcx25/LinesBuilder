'use strict';
// The survey pin is a virtual intersection. The actual points are tangent
// to the existing track, potentially at different chainages on all three arms.
const throatLimit=1.05;
function armAt(line,at,step){
  const origin=line.points[at],p=line.points[at+step];
  const heading=p?azimuth(origin,p):azimuth(line.points[at-step]||origin,origin);
  const sites=[];
  for(let i=at+step;line.points[i+step];i+=step){
    const q=line.points[i],d=abs(q.len-origin.len);
    if(d>throatLimit||line.reserved?.some(([a,b])=>q.len>=a-.08&&q.len<=b+.08))break;
    if(d<.105||[2,3,9].includes(q.t)||q.len<.8&&line.a>=0||line.len-q.len<.8&&line.b>=0)continue;
    sites.push({i,p:q,d,outer:line.points[i+step],h:azimuth(line.points[i-step],line.points[i+step])})
  }
  return {heading,sites,to:step<0?line.a:line.b}
}
function withinRadius(p,q,r){
  const area2=abs((q.x-p.x)*(r.y-q.y)-(q.y-p.y)*(r.x-q.x));
  return area2<1e-10||distanceXY(p,q)*distanceXY(q,r)*distanceXY(r,p)>=2*area2*(minimumRadius-1e-6)
}
function armCurve(main,spur,side){
  const angle=abs(signedAngle(spur.heading-main.heading));
  const need=(minimumRadius+.05)*unit/Math.tan(angle*.5);
  const result={angle,side,to:main.to,need,open:false};
  if(need>throatLimit)return {...result,reason:'夹角过小'};
  // Round upwards to real survey samples. Check the approach tangents too,
  // since the parent itself may curve between the pin and the turnout.
  for(const a of main.sites){
    if(a.d<need)continue;
    for(const b of spur.sites){
      if(b.d<need||abs(a.d-b.d)>.13)continue;
      const curve=railwayCurve([a.p,b.p],null,null,[a.h+Math.PI,b.h]);
      if(curve.problem)continue;
      const points=curve.points;
      if(points.length<2||!withinRadius(a.outer,points[0],points[1])||
          !withinRadius(points.at(-2),points.at(-1),b.outer))continue;
      let len=0;
      for(let i=0;i<points.length;i++){
        const p=points[i];
        if(i)len+=distanceXY(points[i-1],p)*unit;
        p.len=len;p.h=altitude(p.x,p.y);p.t=terrain(p.x,p.y)
      }
      if(len<=0||len>a.d+b.d+.005||points.some(p=>[2,3,9].includes(p.t)))continue;
      return {...result,open:true,at:a.i,end:b.i,main:a.d,spur:b.d,len,points,radius:curve.tightest}
    }
  }
  return {...result,reason:'弯道净空不足'}
}
function junctionLayout(parent,at,branch,mask=3){
  const spur=armAt(branch,branch.points.length-1,-1);
  const sides=[-1,1].map(side=>armAt(parent,at,side));
  const links=sides.map((arm,i)=>armCurve(arm,spur,i?1:-1));
  for(const [i,c] of links.entries()){
    c.feasible=c.open;
    if(c.feasible&&!(mask&(1<<i))){c.open=false;c.reason='未选建'}
  }
  const open=links.filter(l=>l.open);
  const spread=open.reduce((n,l)=>n+l.main,0);
  const throat=max(0,...open.map(l=>l.spur)),cut=open.length?min(...open.map(l=>l.spur)):0;
  const handed=Math.sign(Math.sin(spur.heading-sides[1].heading))||1;
  return {links,spread,throat,cut,handed,heading:spur.heading,arms:sides.map(x=>x.heading),town:branch.a}
}
function proposedSwitch(l){
  return l.layout??=junctionLayout(anchor.line,anchor.at,l,anchor.mask)
}
function reserveSwitch(s,parent,branch){
  const plan=s.layout=junctionLayout(parent,s.at,branch,s.mask);
  const [a,b]=plan.links;
  (parent.reserved??=[]).push([s.len-(a.open?a.main:0),s.len+(b.open?b.main:0)]);
  branch.reserved=[[branch.len-plan.throat,branch.len]];
  branch.layout=plan;
  branch.drawUntil=branch.len-plan.cut
}
function selectDirection(i){
  if(!anchor||!route||route.b>=0)return;
  const plan=proposedSwitch(route),link=plan.links[i];
  if(!link.feasible){toast(link.reason+'，请调整接轨位置或支线走向');return}
  undo.push({anchor,nodes:route.nodes});
  anchor={...anchor,mask:(anchor.mask??3)^(1<<i)};
  revise(route.nodes,false)
}
function junctionText(layout,edit=false){
  const {links,spread,town}=layout;
  const rows=links.map((c,i)=>{
    const name=towns[town].name+' ↔ '+endpoint(c.to).name;
    const status=round(c.angle*180/Math.PI)+'° · '+(c.open?(edit?'已选建':'可通行'):c.reason);
    const cls=c.open?'pass':c.feasible?'omit':'blocked';
    if(edit)return '<button class="dirOption '+cls+'" data-action="direction-'+i+'" aria-pressed="'+c.open+'" '+(!c.feasible?'disabled':'')+'><span>'+(c.open?'☑ ':c.feasible?'☐ ':'× ')+name+'</span><b>'+status+'</b></button>';
    return '<div class="'+cls+'"><span>'+name+'</span><b>'+status+'</b></div>'
  });
  return '<section class="directions"><strong>主线直通 · '+(!links.some(c=>c.open)?(links.some(c=>c.feasible)?'请勾选方向':'支线无法接轨'):links.every(c=>c.open)?'分合间距 '+round(spread*1000)+' 米':links.every(c=>c.feasible)?(edit?'已选建一侧':'已建一侧'):'仅一侧可接轨')+'</strong>'+rows.join('')+'</section>'
}
// Traversal is a function of both the incoming and outgoing arm. The two
// parent arms are always connected. No U-turn at an unstaffed junction.
function movement(prev,next){
  const home=switches[~next.a],layout=home.layout;
  const arm=(e,dir)=>e.rail===home.parent?Math.sign(e.to-e.from)*dir:0;
  const from=arm(prev,-1),to=arm(next,1);
  if(from===to)return null;
  const link=side=>layout.links[side>0?1:0];
  const through=!!(from&&to),arc=through?null:link(from||to);
  if(arc&&!arc.open)return null;
  return {home,layout,from,to,arc,delta:arc?arc.len-arc.main-arc.spur:0,
    inAt:arc?(from?arc.at:arc.end):prev.to,outAt:arc?(to?arc.at:arc.end):next.from}
}
// Distances are route km, not visual metres. A two-way connection only
// produces a turnout at an end that actually has a third route.
function describePass(move,start){
  const {home,layout,from,to,arc}=move;
  const other=layout.links.find(l=>l!==arc&&l.side!==from&&l.side!==to);
  const link=side=>layout.links[side>0?1:0];
  const both=layout.links.every(l=>l.open);
  let entry=null,exit=null,side,otherId;
  if(!arc){
    const a=link(from),b=link(to);
    if(a.open)entry=start-a.main;
    if(b.open)exit=start+b.main;
    side=layout.handed*to;otherId=layout.town
  }else{
    const tail=layout.throat-arc.spur;
    if(from||both)entry=start-(from?0:tail);
    if(to||both)exit=start+arc.len+(to?0:tail);
    side=layout.handed*(from||-to);otherId=other.to
  }
  if(entry==null&&exit==null)return null;
  const d=((entry??exit)+(exit??entry))*.5;
  // The angle between the diverging tracks is the supplement of the
  // approach angle. Keep both tips independent on asymmetric junctions.
  const bend=c=>Math.PI-c.angle;
  // Looking from the spur, compare the two actual connecting curves
  // at equal distance from their common throat, before either straightens.
  let splitAngle=0;
  if(arc&&both){
    const depth=min(arc.len,other.len)*.75;
    const heading=c=>azimuth(c.points.at(-1),along(c,c.len-depth));
    splitAngle=abs(signedAngle(heading(arc)-heading(other)))
  }
  const entryAngle=arc?(from?bend(arc):splitAngle):bend(link(from));
  const exitAngle=arc?(to?bend(arc):splitAngle):bend(link(to));
  return {id:home.id,name:home.name,d,entry,exit,entryAngle,exitAngle,side,dest:endpoint(otherId).name,
    move:!arc?'直行':from?'转线':'汇入'}
}
function assembleJourney(path,rails){
  const moves=path.map((e,i)=>i?movement(path[i-1],e):null);
  const points=[],pieces=[],forks=[],lengths=terrainNames.map(()=>0);
  let len=0;
  function add(p){
    if(points.length){
      const d=distanceXY(points.at(-1),p)*unit;
      if(d<1e-9)return;
      len+=d;lengths[p.t]+=d
    }
    points.push({...p,len})
  }
  for(const [i,e] of path.entries()){
    const turn=moves[i];
    if(turn){
      const fork=describePass(turn,len);
      if(fork)forks.push(fork);
      if(turn.arc){
        const pts=turn.arc.points;
        for(const p of turn.from?pts:pts.slice().reverse())add(p)
      }
    }
    const from=turn?.outAt??e.from,to=moves[i+1]?.inAt??e.to;
    const start=len,step=Math.sign(to-from);
    for(let k=from;;k+=step){
      add(rails[e.rail].points[k]);
      if(k===to)break
    }
    pieces.push({...e,start,from,to,len:len-start})
  }
  return {a:path[0].a,b:path.at(-1).b,len,lengths,points,pieces,forks,nodes:[]}
}


// Overlay the measured track and the individual turnout tips at map scale.
// The enlarged diagram in the inspector remains legible at overview zoom.
function drawInterchange(c,plan,X,Y,preview=false,mini=false){
  c.save();c.lineJoin=c.lineCap='round';
  for(const link of plan.links){
    if(!link.open)continue;
    c.beginPath();
    for(const p of link.points)c.lineTo(X(p.x),Y(p.y));
    c.strokeStyle='#092e39';c.lineWidth=mini?3:preview?7:6;c.stroke();
    c.strokeStyle=preview?'#ffcc50':'#79ffdc';c.lineWidth=mini?1.6:3;c.stroke();
    for(const p of [link.points[0],link.points.at(-1)]){
      c.beginPath();c.arc(X(p.x),Y(p.y),mini?2.1:3.9,0,7);
      c.fillStyle=preview?'#ffd05b':'#eaffee';c.fill();
      c.strokeStyle='#103e47';c.lineWidth=1.5;c.stroke()
    }
  }
  c.restore()
}
function blockedOffset(plan,i){
  const h=plan.heading+signedAngle(plan.arms[i]-plan.heading)*.5;
  return [16*Math.cos(h),16*Math.sin(h)]
}
function traceJunction(c,p,X,Y,mini=false){
  const plan=p.layout;
  drawInterchange(c,plan,X,Y,false,mini);
  if(mini)return;
  const x=X(p.x),y=Y(p.y);
  for(const [i,l] of plan.links.entries())if(!l.open){
    const [dx,dy]=blockedOffset(plan,i),u=x+dx,v=y+dy;
    c.save();c.fillStyle=l.feasible?'#6c7976':'#a13329';c.strokeStyle='#fff4dd';c.lineWidth=1.5;
    c.beginPath();c.arc(u,v,7,0,7);c.fill();c.stroke();
    c.beginPath();c.moveTo(u-2.8,v-2.8);c.lineTo(u+2.8,v+2.8);
    c.moveTo(u-2.8,v+2.8);c.lineTo(u+2.8,v-2.8);c.stroke();c.restore()
  }
}
function junctionDiagram(plan){
  const point=(h,r)=>[150+r*Math.cos(h),75+r*Math.sin(h)];
  const ray=(h,label,i)=>{
    const [x,y]=point(h,55),[u,v]=point(h,68);
    const near=i===2&&plan.links.some(l=>l.angle<.51);
    const align=u<124?'end':u>176?'start':'middle';
    const tip=point(h,i===2?37:0);
    return '<path d="M'+tip+' L'+x+','+y+'" stroke="#a5bfc2" stroke-width="5"/>'+
      '<text x="'+clamp(u,70,230)+'" y="'+clamp(v+4+(near?(v<75?20:-20):0),13,145)+'" text-anchor="'+align+'">'+label+'</text>'
  };
  const arms=[...plan.arms,plan.heading];
  const rays=arms.map((h,i)=>ray(h,endpoint(i===2?plan.town:plan.links[i].to).name,i)).join('');
  const arcs=plan.links.map((l,i)=>{
    const h=arms[i],a=point(h,37),b=point(plan.heading,37);
    if(l.open)return '<path d="M'+a+' Q150,75 '+b+'" stroke="#63efd0" stroke-width="5" fill="none"/>';
    const [x,y]=point(h+signedAngle(plan.heading-h)/2,28);
    return '<circle cx="'+x+'" cy="'+y+'" r="8" fill="'+(l.feasible?'#75898c':'#cc5037')+'"/><text x="'+x+'" y="'+(y+4)+'" text-anchor="middle">×</text>'
  }).join('');
  return '<svg class="junctionPlan" viewBox="0 0 300 152" aria-label="道岔方向示意图">'+rays+arcs+'</svg>'
}
function inspectSwitch(s){
  setMode(0);
  const p=s.layout;
  info.classList.remove('guide');
  info.innerHTML=closeButton+'<h3>'+s.name+' · 互通方向</h3>'+junctionDiagram(p)+junctionText(p)+
    p.links.filter(l=>l.open).map(l=>row(endpoint(l.to).name+'方向联络线',round(l.len*1000)+' 米')).join('')+
    '<p class="note">青色为可通方向，灰叉为未选建，红叉为无法接轨。</p>'
}

function hitSwitch(x,y){
  const near=p=>Math.hypot(p.x-x,p.y-y)*scale<14;
  return switches.find(s=>near(s)||s.layout.links.some((l,i)=>{
    if(l.open)return l.points.some(near);
    const [dx,dy]=blockedOffset(s.layout,i);
    return Math.hypot((x-s.x)*scale-dx,(y-s.y)*scale-dy)<=9
  }))
}
