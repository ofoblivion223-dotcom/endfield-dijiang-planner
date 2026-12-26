/** Common projection for forward/reverse search. Preserve all visible row and proof fields. */
const keepRow=['id','name','kind','detail','measure','element','variant','isPart','confidence','a','b','delta','percent','reason','comparisonKind','comparisonConfidence','ratioProof'];
export function compactComparison(result){
 const issuesA=result.sideA?.issues??[],issuesB=result.sideB?.issues??[];
 const aa=new Set(issuesA),bb=new Set(issuesB),rows=(result.rows??[]).map(row=>Object.fromEntries(keepRow.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])));
 // Source caveats are not automatically blockers. Keep identical and
 // changed caveats separate, and preserve the original per-row reasons
 // (which already resolve actual selected conditions in compareHits).
 return {ok:!!result.ok,reason:result.reason??'',rows,issuesA,issuesB,
  issueDelta:{common:issuesA.filter(x=>bb.has(x)),added:issuesB.filter(x=>!aa.has(x)),removed:issuesA.filter(x=>!bb.has(x))},
  ratioConditions:result.ratioConditions??[]};
}
