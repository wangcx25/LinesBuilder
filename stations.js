'use strict';
// The stop is the midpoint of a straight 1.2 km platform alignment.
// Angles are clockwise from map east. A is positive, B is negative.
const stationHalf=6;
let pendingAxes={};
const axisAngle=r=>r>=0&&r<Math.PI?r:((r%Math.PI)+Math.PI)%Math.PI;
const azimuth=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const compass=r=>['东','东南','南','西南','西','西北','北','东北'][(round(r*4/Math.PI)+8)%8];
const axisLabel=r=>compass(r)+'—'+compass(r+Math.PI);
function suggestedAxis(id){
  const t=towns[id];
  let distance=Infinity,result=0;
  for(const p of towns)if(p!==t){
    const d=Math.hypot(p.x-t.x,p.y-t.y);
    if(d<distance){result=axisAngle(azimuth(t,p));distance=d}
  }
  return result
}
function platformEnd(id,targets){
  if(id<0)return null;
  const t=towns[id];
  const next=targets.find(p=>Math.hypot(p.x-t.x,p.y-t.y)>stationHalf+.01)||targets.at(-1);
  const heading=azimuth(t,next);
  const axis=state.axes?.[id]??pendingAxes[id]??axisAngle(heading);
  const sign=Math.cos(heading-axis)>=0?1:-1;
  const dx=sign*Math.cos(axis),dy=sign*Math.sin(axis);
  return {id,axis,sign,heading,letter:sign>0?'A':'B',dx,dy,x:t.x+stationHalf*dx,y:t.y+stationHalf*dy}
}
// v0.12 import only. Recreate the old positions before converting switch indices.
function alignThroat(points,end,fromStart){
  if(!end)return;
  const t=towns[end.id],step=fromStart?1:-1,start=fromStart?0:points.length-1;
  const first=points[start].segment;
  let span=16;
  for(let j=start+step;points[j];j+=step){
    const p=points[j],s=Math.hypot(p.x-t.x,p.y-t.y);
    if(s>=span)break;
    if(!points[j+step]||(fromStart?points[j+step]:p).segment!==first){
      span=min(span,max(stationHalf+.5,s));break
    }
  }
  for(let j=start+step;points[j];j+=step){
    const p=points[j],x=p.x-t.x,y=p.y-t.y,s=Math.hypot(x,y);
    if(s>=span)break;
    const u=sat((s-stationHalf)/(span-stationHalf)),w=u*u*(3-2*u);
    const extra=max(0,s-stationHalf),cosine=clamp((x*end.dx+y*end.dy)/max(.0001,s),0,1);
    const r=s-(1-cosine)*(extra-3*(1-Math.exp(-extra/3)));
    p.x=t.x+end.dx*r*(1-w)+x*w;
    p.y=t.y+end.dy*r*(1-w)+y*w
  }
}
function rememberEnds(l){
  for(const end of Object.values(l.ends))state.axes[end.id]=end.axis
}
function refreshRails(){
  state.axes??={};
  tracks=state.lines.map((s,k)=>{
    s.order??=k+1;
    const l=restoreRail(s,k);rememberEnds(l);return l
  });
  rebuildNetwork();state.alignment=13;
  for(const id of state.stations)state.axes[id]??=suggestedAxis(id)
}
// A station's role is a property of the outward physical track. Services
// sharing the same first section through a Y junction use a single entry.
function physicalRail(l,id){
  if(l.sections)return physicalRail(id===l.a?l.sections[0]:l.sections.at(-1),id);
  const part=l.pieces&&(l.a===id?l.pieces[0]:l.pieces.at(-1));
  if(part)return allRails()[part.rail];
  return allRails().find(t=>t.a===l.a&&t.b===l.b||t.a===l.b&&t.b===l.a)||l
}
function builtOrder(l){
  if(l.b<0)return state.spurs?.[~l.b]?.order??Infinity;
  return existing(l.a,l.b)?.order??(tracks.indexOf(l)<0?Infinity:tracks.indexOf(l)+1)
}
function stationAccess(l,id){
  const rail=physicalRail(l,id),end=rail.ends[id];
  const lines=allRails().filter(t=>t.ends[id]?.sign===end.sign).sort((a,b)=>builtOrder(a)-builtOrder(b));
  const main=lines[0]||rail;
  return {rail,end,lines,main,branch:main!==rail}
}
function transferAt(a,b){
  if(!a||!b||a.b!==b.a)return null;
  const id=a.b,entry=stationAccess(a.sections?.at(-1)||a,id),exit=stationAccess(b.sections?.[0]||b,id);
  const reverse=entry.end.sign===exit.end.sign;
  const link=!reverse&&(entry.branch||exit.branch);
  const delta=exit.end.heading-entry.end.heading-Math.PI;
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  return {id,entry,exit,reverse,link,turn,action:reverse?'换端':link?'联络线':'直通'}
}
// A run ends only at a passenger stop. Through stations are measured points
// within the same run, so speed, scenery, braking and the clock stay continuous.
function serviceRuns(segments,pass=[]){
  if(!pass.length)return segments;
  const result=[];
  let first=0;
  for(let i=1;i<=segments.length;i++){
    if(i<segments.length&&pass.includes(i)&&!transferAt(segments[i-1],segments[i]).reverse)continue;
    const sections=segments.slice(first,i);first=i;
    if(sections.length===1){result.push(sections[0]);continue}
    let len=0;
    const points=[],via=[],forks=[],lengths=terrainNames.map(()=>0);
    for(const [j,l] of sections.entries()){
      if(j)via.push({id:l.a,d:len,before:sections[j-1],after:l});
      for(let k=j?1:0;k<l.points.length;k++){
        const p=l.points[k];points.push({...p,len:len+p.len})
      }
      for(const f of l.forks||[])forks.push({...f,d:f.d+len,entry:f.entry==null?null:f.entry+len,exit:f.exit==null?null:f.exit+len});
      l.lengths.forEach((v,k)=>lengths[k]+=v);len+=l.len
    }
    result.push({a:sections[0].a,b:sections.at(-1).b,sections,len,via,forks,points,lengths})
  }
  return result
}
function transferList(legs,pass=[]){
  const rows=[];
  for(let i=1;i<legs.length;i++){
    const {id,entry,exit,action,reverse}=transferAt(legs[i-1],legs[i]);
    const through=pass.includes(i);
    rows.push('<div><span>'+towns[id].name+'　'+entry.end.letter+'进 '+exit.end.letter+'出 · '+action+'</span>'+
      btn(reverse?'必须停靠':through?'通过不停':'停靠','through-'+i,through,reverse)+'</div>')
  }
  return rows.length?'<div class="transfers via"><small>点击中途站右侧按钮切换停靠或通过</small>'+rows.join('')+'</div>':''
}
function axisFor(id){
  return state.axes?.[id]??pendingAxes[id]??route?.ends?.[id]?.axis??suggestedAxis(id)
}
function axisEditor(id){
  const r=axisFor(id),fixed=has(id),end=route?.ends?.[id];
  const meta=end?end.letter+'端 · '+(stationAccess(route,id).branch?'支线':'主线'):axisLabel(r);
  const arrow=(dir,op)=>btn(dir,op+'Axis-'+id).replace('<button ','<button aria-label="'+(op==='left'?'逆':'顺')+'时针旋转'+towns[id].name+'站 15 度" ');
  return '<div class="axisRow"><i style="--axis:'+r+'rad"></i><span>'+towns[id].name+'　'+meta+'<small> A 向'+compass(r)+' · B 向'+compass(r+Math.PI)+'</small></span>'+
    (fixed?'':arrow('↶','left')+arrow('↷','right')+btn('自动','autoAxis-'+id,false,pendingAxes[id]==null))+'</div>'
}
function changeAxis(id,step){
  if(has(id))return;
  if(step)pendingAxes[id]=axisAngle(axisFor(id)+step*Math.PI/12);
  else delete pendingAxes[id];
  if(route)route=survey(...sel,route.nodes);
  panel()
}
function endsInfo(id){
  const axis=axisFor(id);
  const lines=allRails().filter(l=>l.ends[id]).sort((a,b)=>builtOrder(a)-builtOrder(b));
  const rows=[1,-1].map(sign=>{
    const list=lines.filter(l=>l.ends[id].sign===sign);
    const names=list.map((l,i)=>'<span class="'+(i?'minor':'major')+'">'+(i?'支线':'主线')+' · '+endpoint(l.a===id?l.b:l.a).name+'</span>');
    return '<div><b>'+(sign>0?'A':'B')+'端 · '+compass(axis+(sign<0?Math.PI:0))+'</b><section>'+(names.join('')||'空闲')+'</section></div>'
  });
  return '<div class="endsInfo">'+rows.join('')+'</div>'
}
function stationMark(c,x,y,size,axis,focus,selected,mini=false){
  const h=mini?2:clamp(size*.51,4,8),ink='#112e39',fill=focus?'#ffcc57':'#ecf6df';
  c.save();c.translate(x,y);c.rotate(axis);
  c.lineJoin='round';
  c.fillStyle=ink;c.strokeStyle=focus?'#fff4c4':'#bee2da';c.lineWidth=mini?.7:1.1;
  c.beginPath();c.roundRect(-size,-h,size*2,2*h,mini?1:2);c.fill();c.stroke();
  c.fillStyle=fill;
  for(const sign of [-1,1])c.fillRect(-size+1,sign*h*.52-.62,2*size-2,1.24);
  if(!mini){
    c.fillStyle=focus?'#ffdf85':'#44c5b0';c.fillRect(-size*.7,-1.25,size*1.4,2.5);
    if(focus)for(const sign of [-1,1]){
      c.save();c.translate(sign*(size+5),0);c.rotate(-axis);
      c.fillStyle=sign===selected?'#ffd76d':ink;c.strokeStyle='#fff1c5';c.lineWidth=1.2;
      c.beginPath();c.arc(0,0,7.4,0,7);c.fill();c.stroke();
      c.font='bold 10px Arial';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=sign===selected?ink:'#fff6d8';c.fillText(sign>0?'A':'B',0,.7);c.restore()
    }
  }
  c.restore()
}

function accessSummary(l){
  const desc=id=>{
    const a=stationAccess(l,id);
    return towns[id].name+' '+a.end.letter+'端 · '+(a.branch?'支线':'主线')
  };
  return '<div class="transfers">'+desc(l.a)+'<br>'+desc(l.b)+'</div>'
}
