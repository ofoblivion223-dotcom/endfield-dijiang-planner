import {loadReleaseData} from '../dps-compare/release-data.mjs';
import {shortlist} from '../dps-compare/shortlist.mjs';
import {evaluateBuilds} from '../dps-compare/evaluate-builds.mjs';
import {validSide,validConditions,defaultConditions} from '../dps-compare/compare-state.mjs';
import {SEARCH_CACHE_VERSION} from './search-cache.mjs';
// A successful validated bundle stays inside the idle worker. No result or
// partially calculated candidate survives cancellation (the page terminates it).
let loadedPromise=null,running=false;
self.onmessage=async({data:{id,target,side,conditions,releaseId,cacheVersion,scope}})=>{
 if(running){postMessage({id,error:'すでに探索中です。再試行してください。',stage:'search'});return}
 running=true;let stage='release';
 try{
  postMessage({id,stage:'release'});
  if(cacheVersion!==SEARCH_CACHE_VERSION)throw Error('計算コードの版が異なります。');
  const data=await (loadedPromise??=loadReleaseData());
  if(data.releaseId!==releaseId)throw Error('データの版が異なります。ページを再読み込みしてください。');
  stage='search';
  if(!validSide(data.bundle,target,side)||!validConditions(conditions)||JSON.stringify(conditions)!==JSON.stringify(defaultConditions())||scope!=='single-gold-max-refinement')throw Error('検索条件を確認してください。');
  const {candidates,counts}=shortlist(data.bundle,side.builds[target],{onProgress:x=>postMessage({id,...x,stage:'shortlist'})});
  if(!candidates.length)throw Error('装備候補がありません。キャラと武器を確認してください。');
  let last=-1;
  const onProgress=(done,total)=>{const n=Math.floor(100*done/total);if(n!==last)postMessage({id,done,total,stage:'evaluate'});last=n};
  onProgress(0,candidates.length);
  const result=await evaluateBuilds(data.bundle,{target,side,candidates,dict:data.skillJP,onProgress});
  postMessage({id,result,counts});
 }catch(e){if(stage==='release')loadedPromise=null;postMessage({id,error:e.message,stage})}
 finally{running=false;}
};
