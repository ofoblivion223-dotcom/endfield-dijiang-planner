// Presentation-only mapping. Never modifies the solver result or physical timeline.
(function(global){
 const norm=h=>((h%24)+24)%24;
 const clock=h=>String(norm(h)).padStart(2,'0')+':00';
 const timing=(start,h)=>clock(start)+'〜'+(norm(start)+h>=24?'翌':'')+clock(start+h);
 function shifts(room,origin){
  const pair=['A','B'].map((source,i)=>{
   const team=room['team'+source],v=i?room.b:room.a;
   const required=team.filter(o=>!o.freeSlot).length;
   return {source,start:norm(origin+(i?room.t:0)),hours:i?24-room.t:room.t,team,v,required,
    primary:room.id==='control'?Number(v?.r)||0:Number(v?.speed)||0};
  });
  // A is the main crew, not necessarily the crew active at pickup time.
  // Never move a crew or its assigned interval: relabel only.
  const key=s=>[s.required>0?1:0,s.team.length>0?1:0,s.primary,s.hours,s.required];
  const a=key(pair[0]),b=key(pair[1]);
  for(let i=0;i<a.length;i++){if(a[i]===b[i])continue;if(b[i]>a[i])pair.reverse();break;}
  return pair.map((s,i)=>({...s,label:i?'B':'A',gameStart:norm(s.start-1)}));
 }
 function segments(ordered){
  const out=[];
  for(const s of ordered){
   let first=Math.min(s.hours,24-s.gameStart);
   if(first>0)out.push({start:s.gameStart,end:s.gameStart+first,label:s.label});
   if(s.hours>first)out.push({start:0,end:s.hours-first,label:s.label});
  }
  return out.sort((a,b)=>a.start-b.start);
 }
 // Start markers are the two actual in-game boundary positions, not a new schedule.
 // Close marks use separate label rows so the time remains legible on narrow cards.
 function boundaryMarkers(ordered){
  const starts=ordered.map(s=>({hour:norm(s.gameStart),label:s.label})).sort((a,b)=>a.hour-b.hour);
  const gap=starts[1].hour-starts[0].hour,nearEdge=starts[0].hour<=2||starts[1].hour>=22;
  const stagger=gap<=4||(nearEdge&&gap<=6);
  return starts.map((s,i)=>({...s,text:clock(s.hour),secondRow:stagger&&i===1,anchor:s.hour<=2?'left':s.hour>=22?'right':'center'}));
 }
 const api={norm,clock,timing,shifts,segments,boundaryMarkers};
 if(typeof module!=='undefined')module.exports=api;else global.DijiangShiftView=api;
})(typeof self==='undefined'?globalThis:self);
