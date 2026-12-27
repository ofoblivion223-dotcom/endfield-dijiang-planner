const assert=require('node:assert/strict');
const v=require(process.argv[2]||'../schedule-view.js');
const full={name:'指定',freeSlot:false},free={name:'自由',freeSlot:true};
let n=0;
for(const id of ['control','mfg1','growth','reception'])for(let origin=0;origin<24;origin++)for(let t=3;t<=21;t++)for(const [aTeam,bTeam] of [[[full],[free]],[[free],[full]],[[full],[full]],[[],[full]],[[full],[]],[[free],[free]]]){
 const room={id,t,teamA:aTeam,teamB:bTeam,a:{r:12,speed:3},b:{r:16,speed:4}};
 const before=JSON.stringify(room);const pair=v.shifts(room,origin),seg=v.segments(pair),marks=v.boundaryMarkers(pair);
 assert.equal(JSON.stringify(room),before);
 assert.equal(pair[0].label,'A');assert.equal(pair[1].label,'B');assert.deepEqual(pair.map(x=>x.source).sort(),['A','B']);
 assert.equal(seg[0].start,0);assert.equal(seg.at(-1).end,24);
 assert.equal(pair[0].hours+pair[1].hours,24);
 assert.equal(marks.length,2);assert(marks[0].hour<marks[1].hour);
 for(const mark of marks){const shift=pair.find(x=>x.label===mark.label);assert.equal(mark.hour,shift.gameStart);assert.equal(mark.text,v.clock(shift.gameStart));assert(seg.some(x=>x.label===mark.label&&x.start===mark.hour));}
 const gap=marks[1].hour-marks[0].hour;assert.equal(marks[1].secondRow,gap<=4||((marks[0].hour<=2||marks[1].hour>=22)&&gap<=6));assert.equal(marks[0].secondRow,false);
 for(let i=1;i<seg.length;i++)assert.equal(seg[i].start,seg[i-1].end);
 for(const s of pair){
 const start=v.norm(origin+(s.source==='A'?0:t));assert.equal(s.start,start);assert.equal(s.gameStart,v.norm(start-1));assert.equal(s.hours,s.source==='A'?t:24-t);assert.strictEqual(s.team,room['team'+s.source]);assert.equal(seg.filter(x=>x.label===s.label).reduce((sum,x)=>sum+x.end-x.start,0),s.hours);
 }
 if(aTeam.includes(full)&&!bTeam.includes(full))assert.equal(pair[0].source,'A');
 if(bTeam.includes(full)&&!aTeam.includes(full))assert.equal(pair[0].source,'B');
 n++;
}
const sample={id:'mfg1',t:6,teamA:[free],teamB:[full],a:{speed:1},b:{speed:4}};
const pair=v.shifts(sample,12);
assert.equal(pair[0].source,'B');assert.equal(v.timing(pair[0].start,pair[0].hours),'18:00〜翌12:00');
assert.equal(v.timing(pair[0].gameStart,pair[0].hours),'17:00〜翌11:00');
const equal={...sample,teamA:[full],teamB:[full],a:{speed:4},b:{speed:4}};
assert.equal(v.shifts(equal,12)[0].source,'B');
const gameExample={id:'control',t:11,teamA:[free],teamB:[full],a:{r:0},b:{r:48}};
const gamePair=v.shifts(gameExample,18);assert.deepEqual(v.boundaryMarkers(gamePair).map(m=>[m.text,m.label]),[['04:00','A'],['17:00','B']]);
console.log(n+' 通り: 計算区間・チームの不変、実際の境界時刻・24hバー・自由枠・同点を検証 PASS');
