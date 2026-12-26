/** Fixed-state, positive-denominator direct-damage ratio proof.
 * Caller must explicitly attest source completeness and semantic sameness.
 * This module does not infer attack composition from observed damage.
 *
 * D_A = sum_i n_i product_j f_Aij; D_B = sum_i n_i product_j f_Bij.
 * For equal changed factor dependency vectors, cancel all unchanged
 * factors and the shared n_i. Otherwise use the convex-combination bound
 * min(B_i/A_i) <= D_B/D_A <= max(B_i/A_i).
 * No proof if counts may differ across sides, composition is incomplete,
 * or factors can vary within the selected state. Unknown/negative/zero A
 * coefficients are rejected conservatively. B may be zero.
 *
 * JS canonical decimal numbers are converted to exact rational arithmetic
 * for ordering/bounds and signs. This proves the calculation model as
 * supplied, not precision beyond its source data or live-game accuracy.
 */
const ALLOWED = new Set(['attack','skillMultiplier','dmgBonus','crit','amp','staggered','finisher','link','weaken','susceptibility','dmgTaken','dmgReduction','protect','defense','resistance','multiplicative','level','artsIntensity','expected-crit']);
const CONF = new Set(['confirmed','inferred']);
const HIT_KINDS = new Set(['BA','FS','FIN','DIVE','BS','CS','ULT']);
const SKILLS = new Set(['Basic Attack','Battle Skill','Combo Skill','Ultimate']);
const ELEMENTS = new Set(['Physical','Heat','Cryo','Electric','Nature','Aether']);
const validId = v=>typeof v==='string'&&v.length>0&&v.length<=512;
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b){const t=a%b;a=b;b=t;}return a||1n;};
const rat=(n,d=1n)=>{if(d===0n)throw Error('division-by-zero');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};};
const ONE=rat(1n),ZERO=rat(0n);
function fromNumber(n) {
 if(typeof n!=='number'||!Number.isFinite(n)||n<0)throw Error('invalid-factor');
 const [mant,exp='0']=String(n).toLowerCase().split('e');
 const [whole,frac='']=mant.split('.');
 const digits=BigInt(whole+frac);
 const e=Number(exp)-frac.length;
 return e>=0?rat(digits*10n**BigInt(e)):rat(digits,10n**BigInt(-e));
}
const mul=(a,b)=>rat(a.n*b.n,a.d*b.d);
const div=(a,b)=>rat(a.n*b.d,a.d*b.n);
const cmp=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
const percentRat=r=>rat(100n*(r.n-r.d),r.d);
const fraction=r=>r.n.toString()+'/'+r.d.toString();
// Number(n)/Number(d) can overflow even for a representable quotient.
// Scale exact integer division to 18 significant decimal digits first.
function numberOf(r){
 if(r.n===0n)return 0;
 const neg=r.n<0n,n=neg?-r.n:r.n,d=r.d;
 let shift=18+d.toString().length-n.toString().length;
 let q=shift>=0?n*10n**BigInt(shift)/d:n/(d*10n**BigInt(-shift));
 const v=Number(q.toString()+'e'+(-shift));
 if(!Number.isFinite(v)||v===0)throw Error('unrepresentable-result');
 return neg?-v:v;
}
// Widen approximate endpoints by one adjacent double when necessary.
// Return exact fractions separately so callers can format rigorous bounds.
const f64=new DataView(new ArrayBuffer(8));
function adjacent(x,dir){
 if(x===0)return dir<0?-Number.MIN_VALUE:Number.MIN_VALUE;
 f64.setFloat64(0,x);
 let bits=f64.getBigUint64(0);bits+=(x>0)===(dir>0)?1n:-1n;
 f64.setBigUint64(0,bits);return f64.getFloat64(0);
}
function bound(r,dir){
 const x=numberOf(r);
 const absRat=fromNumber(Math.abs(x)),q=x<0?rat(-absRat.n,absRat.d):absRat;
 // Always widen non-exact, because decimal presentation is not a claim
 // about the binary float representation. Exact integer endpoints remain.
 const y=Number.isSafeInteger(x)&&cmp(q,r)===0?x:adjacent(x,dir);
 if(!Number.isFinite(y))throw Error('unrepresentable-bound');
 return y;
}
function countVariable(v,registry){
 if(!v||!validId(v.id)||!Number.isSafeInteger(v.min)||v.min<0||
    !(v.max===null||Number.isSafeInteger(v.max)&&v.max>=v.min))throw Error('invalid-count-variable');
 const prior=registry.get(v.id);
 if(prior&&(prior.min!==v.min||prior.max!==v.max))throw Error('inconsistent-count-variable');
 registry.set(v.id,{min:v.min,max:v.max});return v;
}
function validateSource(t){
 const s=t.source;
 if(t.sameCondition!==true||t.sameSource!==true||!s||!validId(s.row)||!validId(s.skill)||!validId(s.operator)||!ELEMENTS.has(s.element)||!SKILLS.has(s.skillType)||!HIT_KINDS.has(s.hitKind))
  throw Error('unverified-source-or-condition');
}
function factors(list){
 if(!Array.isArray(list)||!list.length||list.length>ALLOWED.size)throw Error('invalid-factor-list');
 const m=new Map();
 for(const f of list){
  if(!f||!ALLOWED.has(f.id)||m.has(f.id)||!CONF.has(f.confidence))throw Error('unknown-or-duplicate-factor');
  m.set(f.id,fromNumber(f.value));
 }
 // Attack factor and expected crit are explicitly supplied by caller, even
 // if their values are 1, to ensure these dependencies were not forgotten.
 if(!m.has('attack')||!m.has('expected-crit'))throw Error('missing-required-factor');
 // computeDamage supplies non-crit product; double-counting crit is unsafe.
 if(m.has('crit')&&cmp(m.get('crit'),ONE)!==0)throw Error('double-crit');
 return m;
}
function termProof(t,registry){
 if(!t||!validId(t.id))throw Error('invalid-term-id');
 validateSource(t);
 const variable=countVariable(t.variable,registry);
 const a=factors(t.factorsA),b=factors(t.factorsB);
 const keys=[...new Set([...a.keys(),...b.keys()])].sort();
 let ratio=ONE;
 const changed=[];
 for(const key of keys){
  const x=a.get(key)??ONE,y=b.get(key)??ONE;
  if(cmp(x,ZERO)<=0)throw Error('nonpositive-a-factor');
  if(cmp(x,y)!==0){
   if(key==='skillMultiplier'&&t.rankChangeVerified!==true)throw Error('unverified-multiplier-change');
   // Never classify equal total numbers or coincidental numerical ratios
   // as structural equality. Exact same named factor pair is required.
   // Attack is global to this same operator: all other categories may
   // be scoped by element, ability, or hit type. Equal numeric values
   // across two different scoped dependencies do not prove equality.
   const source=t.source;
   const scope=key==='attack'
    ? ['operator',source.operator]
    : ['skill-hit',source.operator,source.skill,source.skillType,source.hitKind,source.element];
   changed.push([key,scope,fraction(x),fraction(y)]);
   ratio=mul(ratio,div(y,x));
  }
 }
 return {id:t.id,variable,ratio,changed};
}
function sign(lo,hi){
 const l=cmp(lo,ONE),h=cmp(hi,ONE);
 return l===0&&h===0?'unchanged':l>0?'increase':h<0?'decrease':
  l===0&&h>0?'nondecrease':l<0&&h===0?'nonincrease':'mixed';
}
export function proveRatio(input){
 try{
  if(!input||input.factorStructure!=='multiplicative-product-v1'||input.complete!==true||input.sameConditions!==true||input.stableCounts!==true||input.stableFactors!==true)
   throw Error('unverified-composition-condition-count-or-factor-state');
  if(!Array.isArray(input.terms)||!input.terms.length||input.terms.length>4096)throw Error('invalid-terms');
  const registry=new Map(),ids=new Set(),all=[];
  for(const t of input.terms){
   const v=termProof(t,registry);
   if(ids.has(v.id))throw Error('duplicate-term-id');ids.add(v.id);
   if(v.variable.max!==0)all.push(v);
  }
  if(!all.length||!all.some(x=>x.variable.min>0))throw Error('positive-denominator-not-guaranteed');
  const first=all[0];
  const exact=all.every(x=>JSON.stringify(x.changed)===JSON.stringify(first.changed));
  let lo=first.ratio,hi=first.ratio;
  for(const x of all){if(cmp(x.ratio,lo)<0)lo=x.ratio;if(cmp(x.ratio,hi)>0)hi=x.ratio;}
  const dependencies=all.map(t=>({id:t.id,variable:t.variable.id,changed:t.changed,ratioFraction:fraction(t.ratio)}));
  if(exact){
   return {kind:'exact',ratio:numberOf(first.ratio),percent:numberOf(percentRat(first.ratio)),
    ratioFraction:fraction(first.ratio),percentFraction:fraction(percentRat(first.ratio)),sign:sign(lo,hi),
    proof:'shared-multiplicative-dependencies',dependencies};
  }
  // Equal numeric ratios with different dependencies are not the structural
  // proof we require. Fail closed instead of showing a disguised exact rate.
  if(cmp(lo,hi)===0)throw Error('coincident-ratio-with-different-dependencies');
  return {kind:'range',minRatio:bound(lo,-1),maxRatio:bound(hi,1),
   minPercent:bound(percentRat(lo),-1),maxPercent:bound(percentRat(hi),1),
   minRatioFraction:fraction(lo),maxRatioFraction:fraction(hi),
   minPercentFraction:fraction(percentRat(lo)),maxPercentFraction:fraction(percentRat(hi)),
   sign:sign(lo,hi),proof:'nonnegative-shared-count-weighted-average',dependencies};
 }catch(e){return {kind:'none',reason:e instanceof Error?e.message:'invalid-proof-input'};}
}
