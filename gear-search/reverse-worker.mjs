import {searchReverseGear} from '../dps-compare/gear-reverse.mjs';
import {loadReleaseData} from '../dps-compare/release-data.mjs';
import {validConditions} from '../dps-compare/compare-state.mjs';
import {SEARCH_CACHE_VERSION} from './search-cache.mjs';
self.onmessage=async({data})=>{
 const {id,gearKey,conditions,maintenance,releaseId}=data;
 let stage='release';
 try{
 if(data.cacheVersion!==SEARCH_CACHE_VERSION)throw Error('画面と逆引きWorkerの計算コードの版が一致しません。ページを再読み込みしてください。');
 const loaded=await loadReleaseData();
 if(loaded.releaseId!==releaseId)throw Error('画面と逆引きWorkerのデータ版が一致しません。ページを再読み込みしてください。');
 const {bundle,templates}=loaded;
 stage='search';
 if(!validConditions(conditions))throw Error('比較条件が無効です。');
 const result=await searchReverseGear(bundle,{gearKey,templates:templates.templates,conditions,purpose:'recommend',maintenance,onProgress:p=>self.postMessage({id,type:'progress',...p})});
 if(!result.ok)throw Error(result.reason??'逆引きに失敗しました');
 self.postMessage({id,type:'result',result});
 }catch(e){self.postMessage({id,type:'error',stage,message:e instanceof Error?e.message:String(e)})}
}
