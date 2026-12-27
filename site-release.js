// Shared display metadata: update these together when preparing a new site version.
// Not a game-data update mechanism. The data version matches the pinned runtime metadata; update only after verification.
(function(){
 'use strict';
 const release=Object.freeze({gameVersion:'Ver.1.7',dataVersion:'1.7.2',date:'2026-12-27'});
 const bind=(selector,value)=>document.querySelectorAll(selector).forEach(el=>{el.textContent=value;});
 bind('[data-game-version]',release.gameVersion);
 bind('[data-data-version]',release.dataVersion);
 document.querySelectorAll('[data-release-date]').forEach(el=>{el.dateTime=release.date;el.textContent=release.date.replaceAll('-','/');});
 const count=document.querySelectorAll('.portalToolGrid .portalTool').length;
 if(count)bind('[data-tool-count]',count+'件');
})();
