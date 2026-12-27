import {searchGear} from '../dps-compare/gear-search.mjs';
import {createRankingContext,rankCandidates} from '../dps-compare/gear-ranking.mjs';
import {rankGearPurpose,getPurposeOptions} from '../dps-compare/gear-purpose.mjs';
import {loadReleaseData} from '../dps-compare/release-data.mjs';
import {validSide,validConditions} from '../dps-compare/compare-state.mjs';
import {SEARCH_CACHE_VERSION} from './search-cache.mjs';
let cache=null,searchCalls=0;
const LIMIT=40;
function emitRank(id,revision,settings){
 if(!cache||cache.id!==id)throw Error('再集計用の探索結果がありません');
 // All calculations were completed once by searchGear. This callback only
 // reclassifies persisted candidate comparisons; it never calls compareHits.
 const {result,context,snapshot}=cache;
 const p=rankGearPurpose(context,result.candidates??[],{...settings,baselineComparison:result.baseline,ranking:cache.ranking,baselinePerformance:result.baselinePerformance??result.performance??result.candidates?.[0]?.performance?.A});
 const groups={};const totals={};
 for(const k of ['within','outside','blocked','nonImproving']){const a=Array.isArray(p[k])?p[k]:[];totals[k]=a.length;groups[k]=a.slice(0,LIMIT)}
 // Small, already computed one-slot searches can show actual alternate-purpose counts.
 const alternatives=[];
 if(settings.purpose==='recommend'&&totals.within===0&&result.candidates.length<=350){
  for(const purpose of ['ultimate','basic','battle','combo']){
   const opts=getPurposeOptions(context,result.baseline,purpose);
   for(const opt of opts){
    const r=rankGearPurpose(context,result.candidates,{...settings,purpose,rowId:opt.rowId,baselineComparison:result.baseline,ranking:cache.ranking,baselinePerformance:result.baselinePerformance??result.performance??result.candidates?.[0]?.performance?.A});
    if(r.within.length||r.outside.length)alternatives.push({purpose,rowId:opt.rowId,name:opt.name,measure:opt.measure,whole:opt.whole,within:r.within.length,outside:r.outside.length});
   }
  }
 }
 const payload={alternatives,status:result.status,counts:result.counts,slotCounts:result.slotCounts??[],issues:result.issues??[],snapshot,reference:p.reference,summary:p.summary,purpose:p.purpose,maintenance:p.maintenance,selectedRowId:p.selectedRowId,reason:p.reason,requiresSelection:p.requiresSelection,groups,totals,settings,searchCalls,processed:result.counts?.processed??0};
 self.postMessage({type:'result',id,revision,result:payload});
}
self.onmessage=async({data})=>{
 const {id,target,side,conditions,mode,slot,settings,revision=0,releaseId}=data;
 let stage=data.type==='rank'?'rank':'release';
 try{
 if(data.cacheVersion!==SEARCH_CACHE_VERSION){stage='release';throw Error('画面と探索Workerの計算コードの版が一致しません。ページを再読み込みしてください。')}
 if(stage==='rank'){emitRank(id,revision,settings);return}
 cache=null;
 const loaded=await loadReleaseData();
 if(loaded.releaseId!==releaseId)throw Error('画面と探索Workerのデータ版が一致しません。ページを再読み込みしてください。');
 const {bundle}=loaded;
 stage='search';
 if(!validSide(bundle,target,side)||!validConditions(conditions))throw Error('編成・装備または比較条件が無効です。');
 searchCalls++;
 const result=await searchGear(bundle,{target,side,conditions,mode,slot,onProgress:p=>self.postMessage({type:'progress',id,...p})});
 if(!result.ok)throw Error(result.reason??'探索失敗');
 const context=createRankingContext(result.baseline);
 cache={id,result,context,ranking:rankCandidates(context,result.candidates??[]),snapshot:{target,side,conditions,mode,slot}};
 stage='rank';emitRank(id,revision,settings);
 }catch(e){self.postMessage({type:'error',id,revision,stage,message:e instanceof Error?e.message:String(e)})}
};
