/** Fixed-state direct damage comparison. No rotation, no DPS and no
 * invented effect multipliers. Shared Andre's Bench stat sheet, damage
 * calculation, grant evaluator, action data and hit-role vocabulary.
 * A pre-existing buff is an explicit assumption, never a cast we simulate. */
import {analyse, rowId, rowElement, stepHits, actionsFor, sequenceCount,
  stagesArePresses, moveNames, grantModifiers, grantValue, isPassive,
  sourceLabel, termMatches, formatMessage} from './engine/index.js';
import {copy,validateBuild,refreshColumns,jpOp} from './model.mjs';
import {talentGate} from './engine/talents.js';
import {LINK_BONUS} from './engine/simulate.js';

// Source-bound reviewed ratio candidates. Any change in the original
// skill rows, descriptions, variants, terms, talents or potentials
// invalidates the matching fixed-event proof until reviewed again.
const RATIO_PINNED={"Si":{"id":"chr_0036_jsspsi","skill":{"slot":3,"type":"Combo Skill","name":"Fully Envisioned","variant":null,"text":"COMBO TRIGGER: When an enemy's Cryo Infliction or Heat Infliction is consumed or absorbed.\nSKILL DESCRIPTION: Si summons an Ink Lung that deals Cryo DMG. This DMG is based on the highest stacks of Arts Infliction consumed or absorbed from a single target.","terms":["Cryo Infliction","Heat Infliction","Debuff Consumption","Absorb"],"icon":null,"stats":[{"label":"Cooldown","unit":"sec","values":[16.0,16.0,16.0,16.0,16.0,16.0,16.0,16.0,16.0,16.0,16.0,15.0]},{"label":"DMG Multiplier","unit":"frac","values":[3.33,3.67,4.0,4.33,4.67,5.0,5.33,5.67,6.0,6.42,6.92,7.5],"hit":{"role":"hit","sequence":null,"part":null},"element":"Cryo"},{"label":"Multiplier Increase per Stack Consumed or Absorbed","unit":"frac","values":[0.44,0.49,0.53,0.58,0.62,0.67,0.71,0.76,0.8,0.86,0.92,1.0],"hit":{"role":"perStack","sequence":null,"part":null},"element":"Cryo"},{"label":"Stagger","unit":"stagger","values":[10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0]},{"label":"Ultimate Energy Gain","unit":"energy","values":[10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0],"energy":{"role":"base"}}]},"talents":[{"name":"Keen Mind","icon":null,"levels":[{"condition":"Elite 1","terms":[],"text":"Operator Intellect +10."},{"condition":"Elite 2","terms":[],"text":"Operator Intellect +15."},{"condition":"Elite 3","terms":[],"text":"Operator Intellect +15."},{"condition":"Elite 4","terms":[],"text":"Operator Intellect +20."}]},{"name":"Proxy's Patronage","icon":null,"levels":[{"condition":"Elite 1","terms":[],"text":"Ultimate skill No One Spoils the Fun improved: After casting, Team Position 01 operator's combo skill cooldown length -10s."},{"condition":"Elite 2","terms":[],"text":"Ultimate skill No One Spoils the Fun improved: After casting, Team Position 01 operator's combo skill cooldown length -20s."}]},{"name":"Unsoiled Brush","icon":null,"levels":[{"condition":"Elite 2","terms":["Haste"],"text":"When the Inksoul disappears, allied operators gain 15% Haste for 5s."},{"condition":"Elite 3","terms":["Haste"],"text":"When the Inksoul disappears, allied operators gain 30% Haste for 5s."}]},{"name":"Outfitting","icon":null,"levels":[{"condition":"Elite 1","terms":[],"text":"Activate this to let the operator equip blue quality gear"},{"condition":"Elite 2","terms":[],"text":"Activate this to let the operator equip purple quality gear"},{"condition":"Elite 3","terms":[],"text":"Activate this to let the operator equip gold quality gear"}]}],"potentials":[{"rank":1,"terms":["Immobilization"],"text":"Battle skill Brushwork Realm improved: Duration of Immobilization applied +50%; Artful Intent DMG Record Ratio +7% and burst radius +40%.","title":"Spring and Autumn as Ink"},{"rank":2,"terms":["Debuff Consumption","Absorb"],"text":"Combo skill Fully Envisioned improved: When casting, Si gains ATK +[8% + 3%×(Highest stacks of Arts Infliction consumed or absorbed from a single target)] for 10s. This effect cannot stack.","title":"Three Marks Deep in Wood"},{"rank":3,"terms":["Amp"],"text":"Ultimate No One Spoils the Fun improved: DMG Dealt is increased to 1.2 times the original; Amp effect is increased to 1.2 times the original.","title":"Study of Muscles and Bones"},{"rank":4,"terms":[],"text":"Ultimate No One Spoils the Fun improved: Ultimate Energy cost -15%.","title":"Perfectly Composed in Spirit"},{"rank":5,"terms":["Debuff Consumption","Absorb"],"text":"Combo skill Fully Envisioned improved: Length of combo skill cooldown -2s and DMG Dealt is increased to 1.15 times the original. When triggered, treat the combo skill as having consumed or absorbed 1 additional stack of infliction.","title":"Brush Dab in Eye's White"}],"revid":80665},"Typhoeus":{"id":"chr_0034_typhoea","skill":{"slot":3,"type":"Combo Skill","name":"Rampant Thorns","variant":null,"text":"COMBO TRIGGER: When Typhoeus reaches max Signs.\nSKILL DESCRIPTION: Typhoeus converts all her Signs to Hunting Arrows and resets her Aerial Basic Attack (ABATK) attempts.\nTyphoeus focuses her \"Huntress's Gaze\" and launches a barrage at the target that creates a Barrage Array at the target area. Enemies in the Barrage Array take Nature DMG over time, are slowed, and suffer increased Nature Burst DMG Taken.\nEvery 2 Signs convert to 1 Hunting Arrow.","terms":["Sign","Hunting Arrow","Slow","Nature Burst"],"icon":null,"stats":[{"label":"Cooldown","unit":"sec","values":[21.0,21.0,21.0,21.0,21.0,21.0,21.0,21.0,21.0,20.0,20.0,19.0],"sequences":[[21.0,21.0,21.0,21.0,21.0,21.0,21.0,21.0,21.0,20.0,20.0,19.0],[21.0,21.0,21.0,21.0,21.0,21.0,21.0,21.0,21.0,20.0,20.0,19.0]]},{"label":"\"Huntress's Gaze\" Hit DMG","unit":"frac","values":[0.89,0.98,1.07,1.16,1.25,1.34,1.42,1.51,1.6,1.71,1.85,2.0],"hit":{"role":"hit","sequence":1,"part":null},"element":"Nature"},{"label":"Stagger","unit":"stagger","values":[10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0]},{"label":"Ultimate Energy Gain","unit":"energy","values":[10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0,10.0],"energy":{"role":"base"}},{"label":"Area DMG Over Time","unit":"frac","values":[0.45,0.49,0.54,0.58,0.62,0.67,0.71,0.76,0.8,0.86,0.93,1.0],"hit":{"role":"hit","sequence":2,"part":null,"count":null},"element":"Nature"},{"label":"Slow","unit":"frac","values":[0.6,0.6,0.6,0.6,0.6,0.6,0.6,0.6,0.6,0.6,0.6,0.6]},{"label":"Nature Burst DMG Boost","unit":"frac","values":[0.06,0.06,0.06,0.07,0.07,0.07,0.08,0.08,0.08,0.09,0.09,0.1]}]},"talents":[{"name":"Skirmisher","icon":null,"levels":[{"condition":"Elite 1","terms":[],"text":"Operator Agility +10."},{"condition":"Elite 2","terms":[],"text":"Operator Agility +15."},{"condition":"Elite 3","terms":[],"text":"Operator Agility +15."},{"condition":"Elite 4","terms":[],"text":"Operator Agility +20."}]},{"name":"Prey Checklist","icon":null,"levels":[{"condition":"Elite 0","terms":["Nature Burst","Sign","Hunting Arrow"],"text":"Whenever a Nature Burst is triggered on an enemy, Typhoeus gains 1 Sign. DMG dealt by attacks empowered by consuming Hunting Arrows is increased to 1.2 times the original.\nWhen entering battle, Typhoeus immediately gains 1 Sign(s).\nTyphoeus can have up to 4 Hunting Arrows and 8 Signs.\nIf Nature Burst is simultaneously triggered on multiple enemies, this only counts as one instance of Nature Burst when tallying the Signs gained by Typhoeus."},{"condition":"Elite 1","terms":["Nature Burst","Sign","Hunting Arrow"],"text":"Whenever a Nature Burst is triggered on an enemy, Typhoeus gains 1 Sign. DMG dealt by attacks empowered by consuming Hunting Arrows is increased to 1.4 times the original.\nWhen entering battle, Typhoeus immediately gains 2 Sign(s).\nTyphoeus can have up to 4 Hunting Arrows and 8 Signs.\nIf Nature Burst is simultaneously triggered on multiple enemies, this only counts as one instance of Nature Burst when tallying the Signs gained by Typhoeus."},{"condition":"Elite 3","terms":["Nature Burst","Sign","Hunting Arrow"],"text":"Whenever a Nature Burst is triggered on an enemy, Typhoeus gains 1 Sign. DMG dealt by attacks empowered by consuming Hunting Arrows is increased to 1.6 times the original.\nWhen entering battle, Typhoeus immediately gains 4 Sign(s).\nTyphoeus can have up to 4 Hunting Arrows and 8 Signs.\nIf Nature Burst is simultaneously triggered on multiple enemies, this only counts as one instance of Nature Burst when tallying the Signs gained by Typhoeus."}]},{"name":"Huntress's Focus","icon":null,"levels":[{"condition":"Elite 2","terms":[],"text":"When Hovering, Typhoeus activates a Protective Barrier that reduces her DMG Taken by 15% and makes her harder to interrupt while it is active. The Protective Barrier is shattered when Typhoeus takes DMG, and cannot be activated again for 30s afterwards."},{"condition":"Elite 3","terms":[],"text":"When Hovering, Typhoeus activates a Protective Barrier that reduces her DMG Taken by 30% and makes her harder to interrupt while it is active. The Protective Barrier is shattered when Typhoeus takes DMG, and cannot be activated again for 18s afterwards."}]},{"name":"Outfitting","icon":null,"levels":[{"condition":"Elite 1","terms":[],"text":"Activate this to let the operator equip blue quality gear"},{"condition":"Elite 2","terms":[],"text":"Activate this to let the operator equip purple quality gear"},{"condition":"Elite 3","terms":[],"text":"Activate this to let the operator equip gold quality gear"}]}],"potentials":[{"rank":1,"terms":[],"text":"When Hovering, ATK +18% and ABATK DMG Dealt is increased to 1.2 times the original.\nTalent Huntress's Focus improved: Protective Barrier reactivation time -3s.","title":"Samifjod Fletching"},{"rank":2,"terms":[],"text":"Agility +20, Arts Intensity +16.","title":"Huntress's Stride"},{"rank":3,"terms":["Nature Burst"],"text":"Combo skill Rampant Thorns improved: Length of cooldown -2s. Enemies in the Barrage Array suffer Nature Burst DMG Taken +6%.","title":"Thorny Trap"},{"rank":4,"terms":[],"text":"Ultimate Call of Ice Mountain improved: Ultimate Energy cost -15%.","title":"No Escape"},{"rank":5,"terms":["Hunting Arrow"],"text":"Ultimate Call of Ice Mountain improved: Gains Hunting Arrows +1. Ultimate DMG Dealt is increased to 1.2 times the original, while Nature Burst DMG Multiplier of Power Shot is increased to 1.1 times the original.","title":"Fatal Shot"}],"revid":64997}};
import {proveRatio} from './ratio-proof.mjs';
const NO_DIRECT_PINNED={"Akekuri|SQUAD! ON ME!":"SKILL DESCRIPTION: Enters a channeling state and fires 3 Rallying Flares. Each firing recovers some SP.","Antal|Overclocked Moment":"SKILL DESCRIPTION: Applies temporary Electric Amp and Heat Amp to the entire team.","Snowshine|Polar Rescue":"COMBO TRIGGER: After controlled operator gets attacked and drops below 60% HP. \nSKILL DESCRIPTION: Snowshine throws a Snowfield SAR Assistant at the controlled operator. Upon target contact, the Assistant gives massive instant HP Treatment to nearby operators as well as continuous HP Treatment to operators in the area of effect. \nThe attribute of Will increases the amount of HP treatment.","Xaihi|Distributed DoS":"SKILL DESCRIPTION: Summons an Auxiliary Crystal that orbits the controlled operator for a while. \nAfter the controlled operator performs a Final Strike on the enemy, the Auxiliary Crystal will restore the said operator's HP. This effect can trigger 2 times. The attribute of Will increases the amount of HP treatment. \nWhen the controlled operator is already at Max HP when triggering the HP restoration, grant the said operator a temporary Arts Amp as well. This effect cannot stack.","Xaihi|Stack Overflow":"SKILL DESCRIPTION: Applies temporary Cryo Amp and Nature Amp to the entire team. The attribute of Intellect (INT) increases the Amp effect."};

const TYPES={'Basic Attack':'通常攻撃','Battle Skill':'戦技','Combo Skill':'連携技','Ultimate':'必殺技'};
const LEVELS={'Basic Attack':'basic','Battle Skill':'battle','Combo Skill':'combo','Ultimate':'ultimate'};
const ELEMENTS=['Physical','Heat','Cryo','Electric','Nature','Aether'];
const DAMAGE_STATS=new Set(['attr','attr_pct','atk_pct','atk_attr_factor','atk_flat','crit_rate','crit_dmg','dmg_bonus','skill_multiplier','amp','dmg_taken','susceptibility','res_ignore','extra_hit','hit_link']);
const SUPPORT_STATS=new Set([...DAMAGE_STATS].filter(s=>s!=='skill_multiplier'&&s!=='extra_hit'));
const RESOURCE_STATS=new Set(['ult_energy','ult_cost_pct','sp_return','sp_return_mult','ult_gain_eff','cooldown_flat','cooldown_pct','stagger_flat','stagger_eff']);
const MODES=new Set(['none','self','team','custom']);
const at=(skill,label,level)=>skill.stats.find(x=>x.label===label)?.values?.[level-1]??null;
const numberOr=(x,d)=>typeof x==='number'&&Number.isFinite(x)?x:d;
const integerOrNull=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max?x:null;
const unique=x=>[...new Set(x)];
const modeAllows=(mode,target,owner)=>mode==='custom'||mode==='team'||mode==='self'&&target===owner;
function normalize(c={}){
 const mode=MODES.has(c.mode)?c.mode:'none';
 let targetTerms=Array.isArray(c.targetTerms)?c.targetTerms.filter(x=>typeof x==='string'):[];
 const vulnerable=integerOrNull(c.vulnerable,0,4);
 if(vulnerable===0)targetTerms=targetTerms.filter(x=>x!=='Vulnerable');
 if(vulnerable>0&&!targetTerms.includes('Vulnerable'))targetTerms.push('Vulnerable');
 if(c.staggered&&!targetTerms.includes('Staggered'))targetTerms.push('Staggered');
 return {...c,mode,def:numberOr(c.def,100),resistances:Object.fromEntries(ELEMENTS.map(e=>[e,numberOr(c.resistances?.[e],1)])),
  staggered:!!c.staggered,targetTerms,consumed:Array.isArray(c.consumed)?c.consumed:[],
  made:integerOrNull(c.made,0,4),vulnerable,assumed:c.assumed&&typeof c.assumed==='object'?c.assumed:{},
  finisherMultiplier:numberOr(c.finisherMultiplier,1),sharedUnknownCounts:c.sharedUnknownCounts&&typeof c.sharedUnknownCounts==='object'&&!Array.isArray(c.sharedUnknownCounts)?Object.fromEntries(Object.entries(c.sharedUnknownCounts).filter(([,v])=>v===true)):{ }};
}
export function effectiveHitBundle(bundle){
 const patch=bundle.hitCoverage;
 if(!patch)return bundle;
 const entries=new Map(bundle.effects.entries.map(e=>[e.id,{...e,hitAnnotation:patch.annotations?.[e.id]??null}]));
 for(const row of patch.entries??[])entries.set(row.id,{...row,hitAnnotation:patch.annotations?.[row.id]??row.hitAnnotation??null});
 // Exact reviewed static-only replacement of an overly broad upstream
 // proc. The legacy detailed engine remains untouched. Require all cited
 // additive records and unique matching row descriptors; source drift
 // must fail closed rather than deleting an unrelated row.
 for(const [id,e]of entries){const a=e.hitAnnotation;if(!a?.staticSuppressApply)continue;
  if(!Array.isArray(a.staticSuppressApply)||!a.staticResolvedBy?.length||!a.staticResolvedBy.every(key=>entries.get(key)?.extendsId===id))throw new Error('固定状態の置換定義が不足：'+id);
  const remove=new Set();for(const match of a.staticSuppressApply){const keys=Object.keys(match).filter(k=>k!=='index');if(!keys.length||!Number.isInteger(match.index)||match.index<0)throw new Error('置換対象が未指定：'+id);const hits=e.apply.filter(x=>keys.every(k=>x[k]===match[k]));if(hits.length!==1||hits[0]!==e.apply[match.index]||remove.has(hits[0]))throw new Error('置換対象の効果が一致しない：'+id);remove.add(hits[0]);}
  entries.set(id,{...e,apply:e.apply.filter(r=>!remove.has(r))});
 }
 return {...bundle,effects:{...bundle.effects,entries:[...entries.values()],covered:unique([...bundle.effects.covered,...(patch.covered??[])])}};
}
// New layout coverage is proved for each original unlocked talent/potential row,
// not granted by adding an operator name to the registry. A matching unknown
// row must carry an explicit unresolved note; it is still handled below.
function missingSourceRows(bundle,owner,build){
 const op=bundle.operators[owner];
 const layout=bundle.effects.entries.filter(e=>e.operator===owner);
 const gate=build.talentNodes?talentGate(op,build.talentNodes):()=>true;
 const clean=t=>String(t??'').trim().replace(/\s+/g,' ');
 const required=[];
 for(const talent of op.talents??[])for(const row of talent.levels??[]){
  if(/\bequip\b.*\bgear\b/i.test(row.text)&&talent.name==='Outfitting')continue;
  const elite=Number(/Elite (\d+)/.exec(row.condition)?.[1]??0);
  if(elite>build.elite||!gate(talent.name,elite))continue;
  required.push({kind:'talent',name:talent.name,condition:row.condition,text:row.text,elite});
 }
 for(const row of op.potentials??[])if(row.rank<=build.potential)required.push({kind:'potential',name:row.title,rank:row.rank,text:row.text});
 return required.filter(src=>!layout.some(e=>e.source.kind===src.kind&&e.source.name===src.name&&
   (src.kind==='potential'?e.requires?.potential===src.rank:e.source.condition===src.condition&&(e.requires?.elite??0)===src.elite)&&
   (clean(e.seen)===clean(src.text)&&clean(e.text)===clean(src.text))&&!e.stale&&
   ((Array.isArray(e.apply)&&e.apply.length>0)||e.unmodeled||e.modifies||(e.grants??[]).length>0)));
}
// Shared legacy effectModifiers currently includes triggered multipliers even
// without activation; do not feed those to the fixed-state damage engine.
// The original full registry is still used to expose prior assumptions and
// selectively withhold affected attacks when the user explicitly selects one.
function unsupportedFilter(a){
 if(a.hitKinds&&(!Array.isArray(a.hitKinds)||!a.hitKinds.length||a.stat!=='dmg_bonus'||a.hitKinds.some(k=>!['BA','FS','FIN','DIVE','BS','CS','ULT'].includes(k))))return true;
 if((a.skill||a.skillType)&&!['dmg_bonus','crit_dmg','skill_multiplier'].includes(a.stat))return true;
 if(a.element&&!['dmg_bonus','amp','dmg_taken','susceptibility','res_ignore'].includes(a.stat))return true;
 if(a.skill&&(a.element||a.staggered||a.skillType)&&a.stat==='dmg_bonus')return true;
 if(a.skill&&a.skillType&&a.stat==='crit_dmg')return true;
 if(a.staggered&&a.stat!=='dmg_bonus')return true;
 return false;
}
function unsupportedPassive(a){
 if(!isPassive(a)||!DAMAGE_STATS.has(a.stat))return false;
 if(a.hitRecipientDifferentElement||a.hitRequiresTargetVulnerable)return true;
 // The shared sheet ignores these filters for most stat types. Strip the
 // unsupported row, then mark only its intended damage scope unavailable.
 if(a.target!=='self')return true;
 if(a.targetHas&&a.stat!=='skill_multiplier')return true;
 if(unsupportedFilter(a))return true;
 if(['amp','dmg_taken','susceptibility','res_ignore','extra_hit'].includes(a.stat))return true;
 return false;
}
function staticDamageBundle(bundle){
 return {...bundle,effects:{...bundle.effects,entries:bundle.effects.entries.map(e=>({...e,apply:e.apply.filter(a=>(a.stat!=='skill_multiplier'||isPassive(a))&&!unsupportedPassive(a))}))}};
}
function enemyBundle(bundle,c){
 const key='__single_hit_comparison_dummy__';
 return {bundle:{...bundle,enemies:{...bundle.enemies,[key]:{key,name:'固定条件',def:[c.def],resistances:c.resistances,resistanceConfidence:'confirmed',finisherMultiplier:c.finisherMultiplier}}},dummy:{enemyKey:key,tier:0,staggered:c.staggered,crit:false,assume:{},targetTerms:c.targetTerms}};
}
function isTargetHas(c,wanted){return c.targetTerms.some(term=>termMatches(term,wanted));}
function stanceOf(key,analysis){
 if(key==='Arcane')return analysis.sheet.attributes.INT>=analysis.sheet.attributes.WIL?'Array Arcana: INT':'Array Arcana: WILL';
 return null;
}
function chosenSkills(analysis,stance){return analysis.operator.skills.filter(s=>s.variant==null||s.variant===stance);}
function supportReceives(target,owner,apply){
 if(apply.target==='enemy'||apply.target==='team')return 1;
 if(apply.target==='others')return target===owner?0:1;
 if(apply.target==='spender')return 1; // explicit consumer condition, unavailable below
 if(apply.target==='controlled'||apply.target==='recipient')return 1; // prior effect explicitly on selected damage dealer
 if(target===owner)return 1;
 return apply.teamShare??0;
}
function getSelected(c,owner,id){
 const n=c.assumed?.[owner]?.[id];
 // Preserve the original boolean on/off API, but never silently convert
 // arbitrary strings, fractional stack counts or negative counts into a
 // plausible-looking valid effect. Upper bounds remain effect-specific.
 if(n==null||n===false)return 0;
 if(n===true)return 1;
 if(!Number.isSafeInteger(n)||n<0)throw Error('先行発動条件の回数が無効です：'+owner+' / '+id);
 return n;
}
function optionLabel(effect,apply){return (apply.name??sourceLabel(effect))+' / '+(apply.trigger??'条件付き');}
function conditionKey(effect,apply){
 // Group id retains choice when a talent's rank changes. Split trigger
 // clauses, including the two independently stacking effects on a weapon.
 return `${apply.hitOptionGroup??effect.group}::${apply.trigger??'stack'}::${apply.name??''}`;
}
function grantKey(skill,grant){return `grant::${skill.name}::${skill.type}::${grant.move??''}`;}
function activeEntry(owner,effect,apply,stacks,scale,id){
 return {id,label:sourceLabel(effect),owner,stat:apply.stat,value:apply.value*stacks*scale,element:apply.element??null,
  source:effect.source.kind,condition:apply.trigger??null,stacks,max:apply.stacks?.max??1,skillType:apply.skillType??null,skill:apply.skill??null,target:apply.target,name:apply.name??null,confidence:effect.confidence};
}
function pushOption(map,owner,id,o){
 const key=owner+'\0'+id,old=map.get(key);
 if(!old){map.set(key,{...o,owner,id});return;}
 old.max=Math.max(old.max,o.max);
 if(o.disabled){old.disabled=true;old.reason=unique([old.reason,o.reason].filter(Boolean)).join(' / ');}
}
function makeGrantEffect(owner,skill,grant,value){
 const apply={stat:grant.stat,unit:'frac',value,rawValue:value*100,target:grant.target==='enemy'?'enemy':grant.target==='controlled'?'self':'team',trigger:null,element:grant.element,name:grant.term};
 return {id:`grant.${owner}.${skill.name}.${grant.term}`,operator:owner,item:skill.name,source:{kind:'skill',name:skill.name,condition:grant.term},group:`grant.${owner}.${grant.term}`,groupMode:'highest',tier:1,requires:{},stale:false,text:skill.text,confidence:'inferred',apply:[apply]};
}
function knownUnknownScope(effect,key){
 const structured=effect.hitScope??effect.hitAnnotation;
 if(structured?.impact){
  if(['runtime-only','out-of-scope-single-target','form-selection'].includes(structured.impact))return {...structured,condition:'outside'};
  if(structured.condition==='ult-active-or-previous-ult')return {...structured,condition:'arcaneUltimate'};
  if(structured.condition==='prior-application-at-least-two-stacks')return {...structured,condition:'outside'}; // static checkbox explicitly states >=2 application happened
  return structured;
 }
 const id=effect.id;
 if(['xaihi.talent.freeze-protocol.e3','xaihi.potential.mapping-node.p3','xaihi.potential.grayscale-release.p4','gear-set.tide-surge.tide-surge'].includes(id))return {condition:'outside'};
 if(id==='arcane.talent.tactical-planning.e0')return {condition:'outside'}; 
 if(id==='arcane.talent.tactical-planning.e2')return {kind:'ULT',condition:'arcaneUltimate'}; 
 if(id==='arcane.potential.watcher-of-the-sea.p1')return {condition:'outside'};
 if(id==='arcane.potential.homeward-glance.p5')return {kind:'ULT',condition:'arcaneUltimate'};
 if(id==='argent-flow.potential.wildswept-storm.p1'||id==='argent-flow.potential.invitation-to-celestial-lights.p5')return {condition:'outside'};
 return {};
}
function relevantScope(issue,row,c,scope={}){
 if(scope.condition==='outside'||scope.outside)return false;
 if(scope.aggregateOnly&&(row.isPart||row.innerPart))return false;
 const kinds=Array.isArray(scope.kind)?scope.kind:scope.kind?[scope.kind]:null;
 if(kinds&&!kinds.includes(row.kind)&&!(row.includesFS&&kinds.includes('FS')))return false;
 if(scope.skillType&&scope.skillType!==row.type)return false;
 if(scope.skill&&scope.skill!==row.skillName&&!row.parts?.some(p=>p.id.startsWith(scope.skill)))return false;
 if(scope.instanceLabel){const labels=Array.isArray(scope.instanceLabel)?scope.instanceLabel:[scope.instanceLabel];if(!row.parts?.some(p=>labels.includes(p.id)))return false;}
 if(scope.element&&scope.element!=='Arts'&&scope.element!==row.element&&!row.elements?.includes(scope.element))return false;
 if(scope.element==='Arts'&&row.elements?.every(e=>e==='Physical'))return false;
 if(scope.condition==='preactive'){
   if(scope.term)return c.mode!=='none'&&isTargetHas(c,scope.term);
   return c.mode!=='none';
 }
 return true;
}
function issue(owner,message,scope={},blocks=true){return {owner,message,scope,blocks};}
/** Collect explicitly selected prior-state effects. Selection is shared
 * A/B, but ownership, set completion, tiers, limits and value come from
 * each side. A stale selected effect on an absent actor never enters. */
// Prior-proc inputs do not override the required action/source. Match
// against exact published descriptions and existing typed rows, never
// against weapon type or element alone. Absence of a defined action excludes
// it for that build; ambiguous application/consumption is only withheld
// when the user actually requests the prior proc.
function priorCapability(effect,apply,analysis,stance,target,memo=null){
 if(!['weapon','gear-set'].includes(effect.source.kind))return 'yes';
 const trigger=apply.trigger??'';
 const skills=chosenSkills(analysis,stance);
 const talentText=analysis.effects.active.filter(e=>['talent','potential'].includes(e.source.kind)).map(e=>e.text??'').join('\n');
 // Capability depends on the pinned skill/active talent descriptions,
 // stance, requested trigger and receiver. These inputs are constant for
 // many gear candidates; no sheet values or condition selections are cached.
 const memoKey=memo?JSON.stringify([analysis.operator.key,stance,target,trigger,talentText]):null;
 if(memo?.has(memoKey))return memo.get(memoKey);
 const skillText=s=>(s.text??'').split('SKILL DESCRIPTION:').at(-1);
 const status=/\b(Arts Reaction|Arts Burst|Physical Status|Combustion|Combusted|Corrosion|Solidification|Electrification|Nature Burst|Cryo Burst|Heat Burst|Electric Burst)\b/i;
 const infliction=/\b(Heat|Cryo|Electric|Nature) Infliction\b/i;
 const explicitApply=(text,term)=>{
  const sentences=text.split(/[.\n]/).filter(line=>!/(?:\b(?:do|does|did) not|\bnever|\bnot to)\s+appl|\b(?:enemy|target|ally|teammate)\s+(?:then\s+)?applies\b|\b(?:while|after|when)\s+(?:receiving|being applied|\w+\s+applies)\b/i.test(line));
  if(term==='Lifted')return sentences.some(t=>/\b(?:forcibly )?lifts? (?:the |a |an |nearby )?(?:target|enemy|enemies)\b|\bappl(?:y|ies|ying)\b[^.\n]{0,60}\bLift(?:ed)?\b|\bdeal(?:s|ing)?\s+Physical\s+DMG\s+and\s+Lift\b/i.test(t));
  const q=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return sentences.some(t=>new RegExp('\\b(?:appl(?:y|ies|ying)|inflict(?:s|ing)?|grant(?:s|ing)?)\\b[^.\\n]{0,80}\\b'+q+'\\b','i').test(t)||/ Infliction$/.test(term)&&new RegExp('\\b(?:deal(?:s|ing)?)\\b[^.\\n]{0,80}\\bDMG\\s+and\\s+'+q+'\\b','i').test(t));
 };
 const results=trigger.split('|').map(t=>{
  const [verb,arg0='']=t.trim().split(':');
  const [arg,skillType]=arg0.split('@');
  const relevant=skills.filter(s=>skillType==null||s.type===skillType);
  if(verb==='cast')return skills.some(s=>s.type===arg||s.name===arg)?'yes':'no';
  if(verb==='skill_hit'||verb==='crit'&&arg){return skills.some(s=>(s.type===arg||s.name===arg)&&s.stats.some(r=>r.hit))?'yes':'no';}
  if(verb==='sp_recovered'){
   return skills.filter(s=>s.type!=='Basic Attack').some(s=>s.stats.some(r=>r.sp?.kind==='recovery')||/\b(?:recover(?:s|ing)?|return(?:s|ing)?|grant(?:s|ing)?)\b[^.\n]{0,60}\bSP\b/i.test(skillText(s)))?'yes':/\bSP\b/i.test(talentText)?'unknown':'no';
  }
  if(verb==='treatment'){
   const texts=relevant.map(skillText),isSelf=target===analysis.operator.key;
   const heal=t=>/\b(?:HP Treatment|heal(?:s|ing)?|restores? (?:some )?HP)\b/i.test(t);
   const others=/\b(?:nearby operators?|allies|teammates?|team|controlled operator|another operator|all operators)\b/i;
   const self=/\b(?:self|herself|himself|entire team|whole team|all operators|controlled operator)\b/i;
   if(arg==='other'&&isSelf)return 'no';
   return texts.some(t=>heal(t)&&(isSelf?self.test(t):others.test(t)))?'yes':texts.some(heal)||/\b(?:HP Treatment|heal|recover HP)\b/i.test(talentText)?'unknown':'no';
  }
  if(verb==='grants'&&arg){
   return relevant.some(s=>(s.grants??[]).some(g=>g.term===arg&&['team','controlled'].includes(g.target)))?'yes':relevant.some(s=>skillText(s).includes(arg))||talentText.includes(arg)?'unknown':'no';
  }
  if(verb==='applies'&&arg){
   const texts=relevant.map(skillText);
   const aliases=arg==='Arts Infliction'?['Heat Infliction','Cryo Infliction','Electric Infliction','Nature Infliction']:['Vulnerability','Vulnerable'].includes(arg)?['Vulnerability','Vulnerable']:['Combusted','Combustion'].includes(arg)?['Combusted','Combustion']:arg==='Lift'?['Lifted']:[arg];
   if(texts.some(t=>aliases.some(term=>explicitApply(t,term))))return 'yes';
   // Independent upstream measurement #60: Chen Qianyu's Lift on a
   // fresh target applies Vulnerable and activates the set. Do not infer
   // the same from every character's unmeasured conditional move.
   if(['Vulnerable','Vulnerability'].includes(arg)&&analysis.operator.key==='Chen Qianyu'&&texts.some(t=>explicitApply(t,'Lifted')))return 'yes';
   // Reactions can be caused by an explicit Infliction even if the
   // description does not list the resulting reaction. Selection asserts
   // the required previous enemy state, not that every cast reacts.
   if(['Arts Reaction','Arts Burst'].includes(arg)&&texts.some(t=>infliction.test(t)&&explicitApply(t,t.match(infliction)[0])))return 'yes';
   if(/^(Heat|Cryo|Electric|Nature) Burst$/.test(arg)&&texts.some(t=>explicitApply(t,arg.replace(' Burst',' Infliction'))))return 'yes';
   if(arg==='Physical Status'&&texts.some(t=>['Vulnerability','Vulnerable','Lifted','Knock Down','Breach','Crush'].some(term=>explicitApply(t,term))))return 'yes';
   const mention=['Lifted','Lift'].includes(arg)?/\blift(?:s|ed|ing)?\b/i:new RegExp(arg.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
   const possible=(['Vulnerable','Vulnerability'].includes(arg)&&texts.some(t=>explicitApply(t,'Lifted')||explicitApply(t,'Knock Down')))||texts.some(t=>mention.test(t)||aliases.some(term=>t.includes(term)))||mention.test(talentText)||aliases.some(term=>talentText.includes(term))||status.test(arg)&&texts.some(t=>infliction.test(t));
   return possible||status.test(arg)?'unknown':'no';
  }
  if(verb==='consumes'&&arg){
   const match=arg==='Arts Reaction'?/\b(?:Arts Reaction|Combustion|Corrosion|Solidification|Electrification)\b/i:new RegExp(arg.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
   if(relevant.some(s=>skillText(s).split(/[.\n]/).some(line=>{
    if(!/\bconsum(?:e|es|ed|ing)\b/i.test(line))return false;
    if(match.test(line))return true;
    if(!['Combustion','Corrosion','Solidification','Electrification'].includes(arg)||!/\bArts Reaction\b/i.test(line))return false;
    // A generic noun after an explicit enumerated condition does not
    // grant capability to consume other named reactions.
    const named=['Combustion','Corrosion','Solidification','Electrification'].filter(x=>new RegExp('\\b'+x+'\\b','i').test(line));
    return named.length===0;
   })))return 'yes';
   return relevant.some(s=>match.test(skillText(s)))||match.test(talentText)?'unknown':'no';
  }
  // HP, reception, kill, prior critical hit and other explicit states
  // can be directly asserted by the user; no source-cast inference here.
  return 'yes';
 });
 const capability=results.includes('yes')?'yes':results.includes('unknown')?'unknown':'no';
 if(memo)memo.set(memoKey,capability);
 return capability;
}
// Resolve only explicit reviewed source formulas. Never pass a coefficient
// to assumeEffects as if it were a finished value (the shared evaluator's
// perAttribute context is the receiver, not the prior effect's applier).
function resolvePriorValue(apply,analysis,build){
 let value=apply.value;
 const usesSourceAttribute=apply.hitSourceAttribute!=null;
 if(usesSourceAttribute){
  const {attribute,coefficient}=apply.hitSourceAttribute;
  const points=analysis.sheet.attributes[attribute];
  if(!['STR','AGL','INT','WIL'].includes(attribute)||!Number.isFinite(coefficient)||!Number.isFinite(points))return {error:'付与者の属性依存倍率の定義を確認できません'};
  value=points*coefficient;
 }
 if(apply.valueFrom){
  const q=apply.valueFrom;
  const candidates=analysis.effects.active.filter(e=>e.group===q.group);
  if(!candidates.length)return {error:'発動条件を満たさない（参照する素質未解放）'};
  const lines=candidates.flatMap(e=>e.stale||e.unmodeled?[]:e.apply.filter(a=>a.stat===q.stat&&a.element===apply.element&&a.target==='self'));
  if(lines.length!==1||!Number.isFinite(lines[0].value)||!Number.isFinite(q.factor))return {error:'参照する素質の効果量を確定できません'};
  value=lines[0].value*q.factor;
 }
 for(const [mod,op] of [[apply.hitPotentialMultiplier,'mult'],[apply.hitPotentialAdd,'add']])if(mod){
  if(!Number.isInteger(mod.rank)||mod.rank<1||mod.rank>5||!Number.isFinite(mod.value))return {error:'潜在の倍率定義を確認できません'};
  if(build.potential>=mod.rank)value=op==='mult'?value*mod.value:value+mod.value;
 }
 if(!Number.isFinite(value))return {error:'発動効果量を確定できません'};
 return {value,usesSourceAttribute};
}
function collectStanding(bundle,team,target,analyses,builds,c,capabilityMemo=null){
 const available=new Map(),active=[],standing=[],issues=[];
 for(const owner of team){
  const analysis=analyses[owner],stance=stanceOf(owner,analysis);
  if(!analysis)continue;
  const allowed=modeAllows(c.mode,target,owner);
  for(const effect of analysis.effects.active){
   for(let i=0;i<effect.apply.length;i++){
    const apply=effect.apply[i];
    if(!DAMAGE_STATS.has(apply.stat))continue;
    const scale=supportReceives(target,owner,apply);
    if(scale<=0)continue;
    const passive=isPassive(apply);
    if(passive){
     if(unsupportedPassive(apply)){issues.push(issue(owner,sourceLabel(effect)+'：常時効果の対象・条件・区分が未対応',{skill:apply.skill,skillType:apply.skillType,element:apply.element}));continue;}
     if(owner===target&&apply.target==='self'){active.push({...activeEntry(owner,effect,apply,1,1,effect.group),confidence:effect.hitAnnotation?.passiveConfidence??effect.confidence});continue;}
     if(owner===target){issues.push(issue(owner,sourceLabel(effect)+' 常時味方効果の適用範囲が未検証。'));continue;}
     standing.push({effect,apply,source:owner,receiver:target,stacks:1,scale,index:i,id:effect.group,shared:true});
     continue;
    }
    const castSkill=effect.source.kind==='skill'&&analysis.operator.skills.find(s=>s.name===effect.source.name&&apply.trigger?.startsWith('cast:'+s.type));
    const controlledStrikePair=effect.id==='weapon.sundered-prince.crusher-princely-deterrence'&&apply.stat==='atk_pct'&&apply.trigger==='final_strike'&&effect.apply.filter(a=>a.stat==='atk_pct'&&a.trigger==='final_strike').length===2;
    const id=castSkill?grantKey(castSkill,{}):conditionKey(effect,apply),max=apply.stat==='hit_link'||controlledStrikePair?2:apply.stacks?.max??1;
    let disabled=false,reason='';
    if(!SUPPORT_STATS.has(apply.stat)){disabled=true;reason='追加ヒット・技倍率の動的効果は固定状態では未対応';}
    if(unsupportedFilter(apply)){disabled=true;reason='攻撃種別・属性で変化する効果の適用範囲は固定状態では未対応';}
    if(apply.target==='spender'){disabled=true;reason='消費役の条件が必要なため未対応';}
    if(apply.perAttribute?.length&&!apply.hitSourceAttribute){disabled=true;reason='発動時の属性値を固定する条件が未対応';}
    if(effect.modifies||analysis.effects.active.some(x=>x.modifies&&((x.modifies.effect===effect.source.name)||(x.modifies.effect===apply.name)))){disabled=true;reason='効果を変更する潜在等の組合せが未検証';}
    if(effect.stale){disabled=true;reason='データ更新に未追従';}
    if(effect.unmodeled&&knownUnknownScope(effect,owner).condition!=='outside'){
     const residual=knownUnknownScope(effect,owner),kinds=Array.isArray(residual.kind)?residual.kind:[residual.kind];
     const separate=apply.hitKinds&&residual.propagateSelected===true&&kinds.every(k=>k&&!apply.hitKinds.includes(k));
     if(!separate){disabled=true;reason=effect.unmodeled;}
    }
    if(effect.confidence==='unknown'){disabled=true;reason='発動効果の計算根拠が未確定';}
    if(apply.hitOwnerAttributeCompare){
     const q=apply.hitOwnerAttributeCompare,attrs=analysis.sheet.attributes;
     const valid=['INT','WIL'].includes(q.left)&&['INT','WIL'].includes(q.right)&&q.left!==q.right&&['>','>='].includes(q.op);
     if(!valid||!Number.isFinite(attrs[q.left])||!Number.isFinite(attrs[q.right])){disabled=true;reason='発動時の属性比較条件が未確定';}
     else if(!(q.op==='>'?attrs[q.left]>attrs[q.right]:attrs[q.left]>=attrs[q.right])){disabled=true;reason='戦闘前の属性条件を満たさない（'+q.left+' '+q.op+' '+q.right+'）';}
    }
    if(apply.trigger?.startsWith('target_has:')&&!isTargetHas(c,apply.trigger.slice('target_has:'.length))){disabled=true;reason='対象の状態条件を満たさない';}
    const resolved=resolvePriorValue(apply,analysis,builds[owner]);
    if(resolved.error){disabled=true;reason=resolved.error;}
    const capability=priorCapability(effect,apply,analysis,stance,target,capabilityMemo);
    if(apply.hitRecipientDifferentElement){
     const a=analysis.operator.element,z=analyses[target].operator.element;
     if(!ELEMENTS.includes(a)||!ELEMENTS.includes(z)){disabled=true;reason='発動者または付与先の固有属性を確認できません';}
     else if(a===z){disabled=true;reason='属性が同じため付与条件を満たさない';}
    }
    const targetState=apply.hitRequiresTargetVulnerable===true;
    if(targetState){
     if(apply.stat!=='dmg_bonus'||apply.target!=='self'||apply.trigger!=='target_has:Vulnerable'){disabled=true;reason='敵のクラッシュ状態による直接効果の定義を確認できません';}
     if(!isTargetHas(c,'Vulnerable'))continue;
    }
    if(capability==='no'){disabled=true;reason='選択した装備者は発動条件を満たさない（技に該当の付与・消費・回復がない）';}
    else if(capability==='unknown'){disabled=true;reason='この装備者が該当効果を発動できる条件が未検証';}
    if(!targetState)pushOption(available,owner,id,{label:optionLabel(effect,apply),max,source:effect.source.kind,condition:((effect.hitAnnotation?.conditionLabel??(effect.id==='gear-set.tide-surge.tide-surge'?'自身が敵のアーツ付着段階を2以上にして発動中':apply.trigger??'スタック'))+(apply.targetHas?'（発動時の対象状態：'+apply.targetHas.join(' / ')+'）':'')+(apply.controlled?'（付与者を操作中の発動）':'')+(apply.target==='controlled'?'（選択した火力対象を操作中、本人が付与先）':apply.target==='recipient'?'（選択した火力対象本人が付与先）':'')+(apply.minSelectedStacks?'（追加効果は'+apply.minSelectedStacks+'段階以上）':'')+(apply.selectedStacksOffset?'（表示段階−'+apply.selectedStacksOffset+'＝実際の先行回数）':'')+(apply.hitSourceAttribute?'（付与時の'+apply.hitSourceAttribute.attribute+'は育成・装備・常時効果のみ）':'')+(apply.stat==='hit_link'?'（1＝単独リンク、2＝複数または不明・保留）':'')+(apply.hitRecipientDifferentElement?'（選択した付与先の固有属性は発動者と異なる）':'')+(controlledStrikePair?'（1＝非操作時の重攻撃後、2＝操作時の重攻撃後）':'')+(apply.hitOwnerAttributeCompare?'（発動者は戦闘前の'+apply.hitOwnerAttributeCompare.left+' '+apply.hitOwnerAttributeCompare.op+' '+apply.hitOwnerAttributeCompare.right+'）':'')),kind:owner===target?'self':'support',disabled,reason});
    const n=targetState?1:getSelected(c,owner,id);
    if(!targetState&&!allowed||!n)continue;
    if(disabled){if(!reason.includes('満たさない'))issues.push(issue(owner,optionLabel(effect,apply)+'：'+reason,{skill:apply.skill,skillType:apply.skillType,element:apply.element}));continue;}
    if(controlledStrikePair&&n>2){issues.push(issue(owner,'重攻撃時の操作状態が未検証'));continue;}
    if(controlledStrikePair&&apply.controlled&&n!==2)continue;
    if(apply.stat==='hit_link'&&n!==1){issues.push(issue(owner,'複数または不明の先行リンク段階は固定状態比較では未対応',{kind:['BS','ULT']}));continue;}
    if(apply.maxKnownSelected!=null&&(!Number.isInteger(apply.maxKnownSelected)||n>apply.maxKnownSelected)){issues.push(issue(owner,optionLabel(effect,apply)+'：選択した先行回数・複数対象の効果量は未検証',{skill:apply.skill,skillType:apply.skillType,element:apply.element}));continue;}
    if(n<(apply.minSelectedStacks??1))continue;
    const stacks=controlledStrikePair||apply.stackMultiplier===false?1:Math.max(0,Math.min(n,max)-(apply.selectedStacksOffset??0));
    if(stacks===0)continue;
    // A prior skill boost and a potential modifier refer to the same
    // selected cast state, not two independent buffs.
    const mods=castSkill?grantModifiers(analysis.effects.active.flatMap(e=>e.grants??[]),castSkill,apply.name):[];
    const value=mods.reduce((sum,m)=>sum*(m.multiplier??1),resolved.value)+mods.reduce((sum,m)=>sum+(m.add??0),0);
    standing.push({effect,apply:{...apply,value,...(resolved.usesSourceAttribute?{perAttribute:undefined}: {})},source:owner,receiver:apply.target==='enemy'?'enemy':target,stacks,scale,index:i,id,shared:apply.target!=='self'||apply.teamShare!=null,usesSourceAttribute:resolved.usesSourceAttribute});
   }
  }
  const skills=chosenSkills(analysis,stance);
  for(const skill of skills)for(const grant of skill.grants??[]){
   if(!SUPPORT_STATS.has(grant.stat)||!(grant.target==='team'||grant.target==='enemy'||grant.target==='controlled'))continue;
   const id=grantKey(skill,grant);let disabled=false,reason='';
   const priorSpecial=owner==='Purrchena'&&skill.type==='Ultimate'&&grant.term==='Arts Susceptibility'&&grant.uncounted==='chance';
   if(grant.uncounted&&!priorSpecial){disabled=true;reason=grant.uncounted;}
   if(grant.rows.some(r=>r.per==='Vulnerable')&&c.vulnerable==null){disabled=true;reason='クラッシュ段階数が必要';}
   const requiredMade=grant.rows.filter(r=>r.made!=null).map(r=>r.made);
   if(requiredMade.length&&!requiredMade.includes(c.made)){disabled=true;reason='この効果に必要な発動個数：'+requiredMade.join(' / ');}
   if(grant.rows.some(r=>at(skill,r.row,builds[owner].skills[LEVELS[skill.type]])==null)){disabled=true;reason='倍率の出典データが不足';}
   pushOption(available,owner,id,{label:`${skill.name} / ${(skill.grants??[]).map(g=>g.term).join('・')}`,max:1,source:'skill',condition:(priorSpecial?'既に特賞を引き、敵にそのアーツ脆弱が発動中（必殺発動だけでは無効）':grant.on?'既に対象本人に発動中：'+(grant.on.strike??'指定攻撃')+' ×'+(grant.on.times??'規定回数')+'、'+(grant.on.window??'効果時間内'):'技の効果が既に発動中')+(grant.target==='controlled'?'（選択した火力対象を操作中、本人が付与先）':'')+(grant.rows.some(r=>r.per&&r.per!=='Vulnerable')?'（付与時の属性値は育成・装備・常時効果のみ）':''),kind:owner===target?'self':'support',disabled,reason});
   if(!allowed||!getSelected(c,owner,id))continue;
   if(disabled){issues.push(issue(owner,skill.name+' / '+grant.term+'：'+reason,{element:grant.element==='Arts'?undefined:grant.element}));continue;}
   const level=builds[owner].skills[LEVELS[skill.type]];
   const mods=grantModifiers(analysis.effects.active.flatMap(e=>e.grants??[]),skill,grant.term);
   const ctx={made:c.made,vulnerable:c.vulnerable??0,attributes:analysis.sheet.attributes};
   // Gilberta P2 doubles only the per-Vulnerability component, with
   // one extra stack up to four. Preserve the base component exactly.
   const vulnMods=mods.filter(m=>m.perVulnerabilityMultiplier!=null||m.vulnerabilityOffset!=null||m.vulnerabilityCap!=null);
   let base=grantValue(skill,grant,level,ctx);
   if(vulnMods.length){
    if(vulnMods.length!==1||!grant.rows.some(r=>r.per==='Vulnerable')||c.vulnerable==null){issues.push(issue(owner,grant.term+'：クラッシュ補正条件が未確定',{element:grant.element}));continue;}
    const m=vulnMods[0],vulnRows=grant.rows.filter(r=>r.per==='Vulnerable');
    const adj=Math.min(m.vulnerabilityCap??4,Math.max(0,c.vulnerable+(m.vulnerabilityOffset??0)));
    base=grantValue(skill,{...grant,rows:grant.rows.filter(r=>r.per!=='Vulnerable')},level,ctx)+grantValue(skill,{...grant,rows:vulnRows},level,{...ctx,vulnerable:adj})*(m.perVulnerabilityMultiplier??1);
   }
   const value=mods.reduce((sum,mod)=>sum*(mod.multiplier??1),base)+mods.reduce((sum,mod)=>sum+(mod.add??0),0);
   if(!Number.isFinite(value)){issues.push(issue(owner,grant.term+'：バフ倍率を確定できない'));continue;}
   const effect=makeGrantEffect(owner,skill,grant,value);
   standing.push({effect,apply:effect.apply[0],source:owner,receiver:grant.target==='enemy'?'enemy':target,stacks:1,scale:1,index:0,id,shared:true,grant:true,usesSourceAttribute:grant.rows.some(r=>r.per&&r.per!=='Vulnerable')});
  }
 }
 // Same shared nonstacking effect has one instance. Without timestamps,
 // unequal strengths cannot be resolved safely; no arbitrary max.
 const mutuallyUncertain=new Map();
 for(const row of standing)if(row.apply.hitExclusiveGroup){const key=row.source+'#'+row.apply.hitExclusiveGroup;const rows=mutuallyUncertain.get(key)??[];rows.push(row);mutuallyUncertain.set(key,rows);}
 const excluded=new Set();
 for(const row of standing)if(row.apply.requiresPriorGroup){
  const count=standing.filter(r=>r!==row&&r.source===row.source&&r.effect.group===row.apply.requiresPriorGroup).reduce((n,r)=>Math.max(n,r.stacks),0);
  if(count<(row.apply.requiresPriorMin??1)){excluded.add(row);issues.push(issue(row.source,sourceLabel(row.effect)+'：対応する先行効果の有効段階が未入力、同時成立条件は未確認',{element:row.apply.element,skillType:row.apply.skillType,skill:row.apply.skill}));}
 }
 for(const rows of mutuallyUncertain.values())if(new Set(rows.map(r=>r.id)).size>1)for(const r of rows){excluded.add(r);issues.push(issue(r.source,sourceLabel(r.effect)+'：複数の先行発動条件を同時に成立させる再発動間隔・排他仕様は未検証',{element:r.apply.element,skillType:r.apply.skillType,skill:r.apply.skill}));}
 const dedup=new Map();
 for(const row of standing){
  if(excluded.has(row))continue;
  const k=row.shared?row.effect.id+'#'+row.index:row.source+'#'+row.effect.id+'#'+row.index;
  const old=dedup.get(k);
  if(!old){dedup.set(k,row);continue;}
  if(old.source!==row.source&&((old.apply.stacks?.max??1)>1||(row.apply.stacks?.max??1)>1)){
   issues.push(issue(row.source,sourceLabel(row.effect)+'：複数の付与者が選択された。同名効果の合計有効段階・更新順が未確定',{skill:row.apply.skill,skillType:row.apply.skillType,element:row.apply.element}));continue;
  }
  if(Math.abs(old.apply.value*old.stacks*old.scale-row.apply.value*row.stacks*row.scale)>1e-12){
   issues.push(issue(row.source,sourceLabel(row.effect)+'：同名効果を複数発動。更新順が不明なので効果量保留',{skill:row.apply.skill,skillType:row.apply.skillType,element:row.apply.element}));continue;
  }
 }
 const liino=[...dedup.values()].filter(r=>r.source==='Liino');
 if(liino.some(r=>r.effect.source.name==='Dazzling Focus')&&liino.some(r=>r.effect.source.name==='Dawnstar Concerto')){
  issues.push(issue('Liino','Vocalist Stance と Cosmovoice Stance は排他。どちらか一つを選択してください。'));
 }
 const attrChange=[...dedup.values()].some(r=>r.apply.stat==='attr'||r.apply.stat==='attr_pct');
 const sourceAttributeChanges=new Set();
 for(const owner of team){
  if(!modeAllows(c.mode,target,owner))continue;
  const source=analyses[owner];
  for(const e of source.effects.active)for(const a of e.apply){
   if(isPassive(a)||!['attr','attr_pct'].includes(a.stat)||!getSelected(c,owner,conditionKey(e,a)))continue;
   if(a.target==='self'||a.target==='controlled')sourceAttributeChanges.add(owner);
   else if(a.target==='team'||a.target==='others')for(const k of team)if(a.target==='team'||k!==owner)sourceAttributeChanges.add(k);
  }
 }
 // If any source-attribute effect is concurrently selected, the prior
 // historical attribute at buff application is not established. Scope the
 // uncertainty to that buff's actual damage category.
 for(const r of dedup.values())if(r.usesSourceAttribute&&(r.source===target&&attrChange||sourceAttributeChanges.has(r.source)))issues.push(issue(r.source,sourceLabel(r.effect)+'：付与時点の属性値・発動順が未確定',{element:r.apply.element,skillType:r.apply.skillType,skill:r.apply.skill}));

 const rows=[...dedup.values()],linkRows=rows.filter(r=>r.apply.stat==='hit_link');
 let linkCount=0;
 if(linkRows.length){
  // Only one explicitly selected known prior Link is supported. This is
  // a conditional damage state, not a generated/refreshing Link timeline.
  if(linkRows.length!==1||linkRows[0].apply.value!==1||linkRows[0].stacks!==1||linkRows[0].scale!==1)issues.push(issue(target,'先行リンクの有効段階が未確定',{kind:['BS','ULT']}));
  else linkCount=1;
 }
 const external=rows.filter(r=>r.apply.stat!=='hit_link');
 for(const r of rows)active.push(activeEntry(r.source,r.effect,r.apply,r.stacks,r.scale,r.id));
 return {available:[...available.values()],active,external,issues,linkCount};
}

function collectUnresolved(team,target,analyses,c,standing,bundle,builds){
 const issues=[...standing.issues];
 const options=standing.available;
 for(const owner of team){
  const side=analyses[owner];
  const teammate=owner!==target;
  for(const u of side.unaccounted){
   // The records have the original scope metadata; process them below.
   if(u.code==='unmodeled'||u.code==='staleLayout')continue;
   const affects=!teammate||modeAllows(c.mode,target,owner);
   if(u.code==='noLayout'){
    for(const miss of missingSourceRows(bundle,owner,builds[owner]))issues.push(issue(owner,`未定義：${miss.name} (${miss.condition??'P'+miss.rank})`,{},affects));
    continue;
   }
   issues.push(issue(owner,formatMessage(u),{},affects));
  }
  for(const effect of side.effects.active){
   if(!effect.unmodeled&&!effect.stale){
    // An unknown-confidence permanent multiplier cannot be silently called
    // verified. Restrict withholding to the affected attack type(s).
    if(effect.confidence==='unknown'&&owner===target&&effect.hitAnnotation?.passiveConfidence!=='inferred'){
     for(const a of effect.apply.filter(a=>isPassive(a)&&DAMAGE_STATS.has(a.stat))){
      issues.push(issue(owner,sourceLabel(effect)+'：常時効果の適用区分の根拠が未確定',{skillType:a.skillType,skill:a.skill,element:a.element}));
     }
    }
    continue;
   }
   const scope=effect.stale?{}:knownUnknownScope(effect,owner);
   const message=sourceLabel(effect)+'：'+(effect.unmodeled??'データ更新に未追従')+(scope.note?' / '+scope.note:'');
   let blocks=!teammate||modeAllows(c.mode,target,owner);
   if(scope.impact==='runtime-only'||scope.condition==='outside')blocks=false;
   if(teammate&&['self','position01'].includes(scope.target))blocks=false;
   if(!teammate&&scope.target==='others')blocks=false;
   // Prior-state conditions are not selected by default. Their documented
   // uncertainty is still shown as an option and not called a zero effect.
   const prior=['preactive','prior-stance-proc','self-hp-above-80','previous-combo','previous-consumption'].includes(scope.condition);
   if(prior){
    const id='unknown::'+effect.group;
    if(!scope.propagateSelected)options.push({id,owner,label:sourceLabel(effect),max:1,kind:teammate?'support':'self',source:effect.source.kind,condition:scope.note??scope.condition,disabled:false,reason:'選択した場合は未検証の効果がある攻撃を保留'});
    const linked=scope.propagateSelected&&effect.apply.some(a=>a.hitKinds&&getSelected(c,owner,conditionKey(effect,a))>0);
    blocks=blocks&&c.mode!=='none'&&Boolean(linked||getSelected(c,owner,id)||scope.effect&&isTargetHas(c,scope.effect));
   }
   if(scope.condition==='target-mark'){
    const marked=c.targetTerms.some(t=>termMatches(t,scope.term??'Razor Clawmark'))||standing.external.some(r=>r.apply.name===scope.term||r.apply.name==='Razor Clawmark');
    blocks=blocks&&marked;
   }
   if(scope.condition==='cryo-susceptibility'){
    blocks=blocks&&(standing.external.some(r=>r.apply.stat==='susceptibility'&&['Cryo','Arts',undefined].includes(r.apply.element))||isTargetHas(c,'Cryo Susceptibility'));
   }
   if(scope.condition==='artful-intent-release')blocks=false; // separate fixed-damage trace, not direct attack
   // An unresolved stance-specific support buff only affects the attack if
   // its explicitly selected unknown effect might be active. Its own
   // direct ultimate is withheld below.
   if(scope.condition==='arcaneUltimate'){
    const id='unknown::'+effect.group+'::prior-ult';
    options.push({id,owner,label:sourceLabel(effect)+'（必殺技発動後）',max:1,kind:teammate?'support':'self',source:effect.source.kind,condition:'以前の必殺技による形態別の効果',disabled:false,reason:'選択すると未検証の効果範囲を保留'});
    if(teammate){blocks=c.mode!=='none'&&modeAllows(c.mode,target,owner)&&getSelected(c,owner,id)>0;}
    if(c.mode!=='none'&&getSelected(c,owner,id)>0){
      issues.push(issue(owner,message,{element:'Arts'},true));
    }
   }
   issues.push(issue(owner,message,{...scope,condition:prior?'selected-unknown':scope.condition},blocks));
  }
  for(const warning of side.sheet.warnings??[])issues.push(issue(owner,formatMessage(warning),{},!teammate));
 }
 return issues;
}
const rowLabels={
 BA:'通常攻撃 1セット', FS:'重攻撃（最終段）', FIN:'ブレイクフィニッシャー',DIVE:'落下攻撃',
 BS:'戦技',CS:'連携技',ULT:'必殺技'
};
const partName=(r)=>r.hit?.part==='chain'?'第'+r.hit.sequence+'段':r.label;
/** Multiplier rows with no explicit count and multiple timestamps already
 * describe a whole segment in upstream data. Never divide these by count
 * as if motion timing established equal damage of each visual hit. */
function fixedHitKind(skill,row){
 const type=row.dealtAs??skill.type;
 if(type==='Basic Attack'){
  if(row.hit?.part==='finisher')return 'FIN';if(row.hit?.part==='dive')return 'DIVE';
  if(row.hit?.part==='chain'){
   const chain=skill.stats.filter(r=>r.hit?.part==='chain'&&(r.move??null)===(row.move??null));
   return row.hit.sequence===Math.max(...chain.map(r=>r.hit.sequence??0))?'FS':'BA';
  }
  return null;
 }
 return type==='Battle Skill'?'BS':type==='Combo Skill'?'CS':type==='Ultimate'?'ULT':null;
}
function damagePart(hit,skill,analysis,c,operator,target){
 const row=hit.row;
 const hitKind=fixedHitKind(skill,row);
 analysis=c.scopedAnalyses?.[hitKind]??analysis;
 const data=analysis.skills.find(r=>r.id===rowId(skill,row.label));
 if(!data)return {label:partName(row),value:null,reason:'倍率行が見つかりません'};
 let count=hit.count;
 let reason='';
 if(row.hit?.role==='perStack'){
  // Only two explicitly documented per-consumed-stack skills. Generic
  // count fields may refer to a different stock, don't reuse them blindly.
  if((target==='Last Rite'&&skill.type==='Combo Skill'&&c.made>=3&&c.made<=4)||
     (target==='Si'&&skill.type==='Combo Skill'&&c.made>=1&&c.made<=4))count=c.made;
  else{count=null;reason='この技の消費・吸収したスタック数を指定する必要があります';}
 }
 if(row.hit?.count===null){count=null;reason='1回の技で発生するヒット数は未確定';}
 let base=data.result.damage;
 let usedLink=false,linkUncertain=false;
 if(c.linkCount&&['Battle Skill','Ultimate'].includes(skill.type)&&row.dealtAs!=='Basic Attack'){
  // Shared timeline consumes Link once on a real BS/ULT, not a
  // transformed move or second phase. Restrict direct comparison to
  // ordinary, clearly identified immediate direct damage rows.
  linkUncertain=Boolean(c.linkUncertainAction||skill.variant||skill.moves||stagesArePresses(skill)||row.dealtAs&&row.dealtAs!==skill.type||row.hit?.role!=='hit'||row.hit?.when);
  if(!linkUncertain){const bonus=LINK_BONUS[skill.type==='Battle Skill'?'BS':'ULT'][c.linkCount-1];base*=1+bonus;usedLink=true;}
 }
 const rate=Math.min(1,Math.max(0,analysis.sheet.critRate));
 const expected=base*(1+rate*data.critDmg);
 const confidence=usedLink?'inferred':data.result.confidence;
 if(linkUncertain){reason='この派生技・追加攻撃でリンクが消費されるか未検証';base=null;}
 if(confidence==='unknown'||data.result.confidence==='unknown'){reason='計算式の根拠が未確定';base=null;}
 const unit=base==null||!Number.isFinite(expected)?null:expected;
 const value=count==null||unit==null?null:unit*count;
 const factors=unit==null?null:[...data.result.factors.map(f=>({id:f.id,value:f.value,confidence:f.confidence??'unknown'}))];
 if(factors){if(!factors.some(f=>f.id==='attack'))factors.push({id:'attack',value:analysis.sheet.attack,confidence:'confirmed'});factors.push({id:'expected-crit',value:1+rate*data.critDmg,confidence:'confirmed'});if(usedLink)factors.push({id:'link',value:1+LINK_BONUS[skill.type==='Battle Skill'?'BS':'ULT'][c.linkCount-1],confidence:'inferred'});}
 const proofUnit=factors?{factors,source:{row:row.label,skill:skill.name,operator:target,element:rowElement(row,operator),skillType:row.dealtAs??skill.type,hitKind},rawMultiplier:data.multiplier,skillMultiplier:data.skillMultiplier}:null;
 const grouped=row.hit?.count==null&&Array.isArray(row.hit?.at)&&row.hit.at.length>1;
 return {id:row.label,label:partName(row),element:rowElement(row,operator),count:count??null,
  unit:unit,nonCrit:base,critRate:rate,critDmg:data.critDmg,
  unitLabel:grouped?'1段合計':row.hit?.role==='perStack'?'1スタック分':'1ヒット分',
  value,reason,confidence,proofUnit};
}
function groupRows(operator,analysis,c,target){
 const stance=stanceOf(target,analysis);
 // Stance needs base build, not temporary battle attribute buffs. Parent
 // passes base stance to the function explicitly below.
 const selected=chosenSkills(analysis,c.baseStance??stance);
 const result=[];
 function add(skill,kind,sequence,move,label,sideRows,reason,extra={}){
   const id=[kind,skill.variant??'',skill.name,sequence??'',move??'',extra.suffix??''].join('|');
   const elements=unique(sideRows.map(r=>r.element).filter(Boolean));
   const fixedReasons=sideRows.filter(r=>r.value==null).map(r=>r.reason).filter(Boolean);
   let total=sideRows.length&&sideRows.every(r=>r.value!=null)?sideRows.reduce((n,r)=>n+r.value,0):null;
   if(reason)total=null;
   const why=unique([reason,...fixedReasons].filter(Boolean)).join(' / ');
   const confidence=sideRows.some(r=>r.confidence==='unknown')||why?'unknown':sideRows.some(r=>r.confidence==='inferred')?'inferred':'confirmed';
   result.push({id,name:label,kind,type:skill.type,skillName:skill.name,variant:skill.variant??null,
    detail:skill.name+(sequence!=null?' 第'+sequence+'段':'')+(move?' / '+move:''),element:elements.length===1?elements[0]:null,elements,
    value:total,parts:sideRows,reason:why,confidence,...extra});
 }
 for(const skill of selected){
  const type=skill.type;
  const level=analysis.skills.find(r=>r.type===type);
  if(type==='Basic Attack'){
   const chain=skill.stats.filter(r=>r.hit?.part==='chain');
   let last=Math.max(0,...chain.map(r=>r.hit.sequence??0));
   const pieces=chain.map(row=>damagePart({row,count:row.hit.count===undefined?1:row.hit.count},skill,analysis,c,operator,target));
   if(pieces.length){
    add(skill,'BA',null,null,rowLabels.BA,pieces,'',{measure:'通常攻撃の全段合計',includesFS:true});
    chain.forEach((row,i)=>{
      const kind=row.hit.sequence===last?'FS':'BA';
      add(skill,kind,row.hit.sequence,null,kind==='FS'?rowLabels.FS:'通常攻撃 第'+row.hit.sequence+'段',[pieces[i]],'',{measure:pieces[i].unitLabel==='1段合計'?'1段合計':'1段',suffix:'segment',isPart:kind!=='FS'});
    });
   }
   for(const [part,kind] of [['finisher','FIN'],['dive','DIVE']]){
    const rows=skill.stats.filter(r=>r.hit?.part===part);
    if(rows.length)add(skill,kind,null,null,rowLabels[kind],rows.map(row=>damagePart({row,count:row.hit.count===undefined?1:row.hit.count},skill,analysis,c,operator,target)),
     kind==='FIN'&&!c.staggered?'ブレイク状態でのみ使用可能':'',{measure:'技1回'});
   }
   continue;
  }
  const kind=type==='Battle Skill'?'BS':type==='Combo Skill'?'CS':'ULT';
  const plain=skill.stats.filter(r=>r.hit&&r.move==null);
  const moves=unique(skill.stats.filter(r=>r.hit&&r.move!=null).map(r=>r.move));
  const n=sequenceCount(skill);
  const namedBranchOnly=(target==='Laevatain'&&kind==='BS')||(target==='Argent Flow'&&kind==='BS');
  const specialPress=!namedBranchOnly&&stagesArePresses(skill)&&n>=2;
  // Do not force a synthetic count when the action is a stock-dependent
  // move chain, a barrage, or has unspecified conditional rows.
  const evaluateGroup=(sequence,move,label)=>{
    const zhuangForm=target==='Zhuang Fangyi'&&['BS','CS'].includes(kind)&&sequence!=null;
    const matchesForm=r=>!zhuangForm||r.label.startsWith('During Ultimate:')===(sequence===2);
    const raw=skill.stats.filter(r=>r.hit&&(r.move??null)===(move??null)&&matchesForm(r)&&(zhuangForm||!specialPress||sequence==null||r.hit.sequence===sequence||r.hit.sequence==null&&sequence===1));
    const context={move,consumed:new Set(c.consumed),targetHas:t=>isTargetHas(c,t),made:undefined};
    if(target==='Laevatain'&&kind==='BS'&&c.made===4)context.consumed.add('Melting Flame');
    let reason='';
    const stockDependent=Boolean(skill.moves);
    if(stockDependent){reason='発動する段数・消費条件が未確定';}
    if(skill.barrage?.stack)reason='技の途中で会心条件が変化するため固定値では技1回を算出不可';
    const zhuangComboPhase=zhuangForm&&kind==='CS'&&sequence===2;
    const phaseRows=zhuangComboPhase?raw.filter(r=>r.label==='During Ultimate: DMG Multiplier'&&r.hit.role==='conditional'):[];
    const unknownConditional=raw.filter(r=>r.hit.role==='conditional'&&!phaseRows.includes(r)&&(!r.hit.when||r.hit.when.startsWith('stacks:')));
    if(unknownConditional.length)reason=unique([reason,'追加ヒットの成立条件が未確定'].filter(Boolean)).join(' / ');
    if(raw.some(r=>r.hit.role==='delayed'))reason=unique([reason,'遅延ダメージの発生回数・時点は未確定'].filter(Boolean)).join(' / ');
    if(target==='Last Rite'&&kind==='CS'){
     if(!(c.made>=3&&c.made<=4))reason='寒冷付着3〜4スタックを消費する条件を指定してください';
     else if(analysis.effects.active.some(e=>e.group==='last-rite.talent.hypothermia'))reason='連携技は付着消費で寒冷脆弱を付与。途中の効果発動時点は未検証のため、技1回合計は保留（内訳は事前状態の各倍率）。';
    }
    if(target==='Si'&&kind==='CS'&&!(c.made>=1&&c.made<=4))reason='寒冷／灼熱付着を消費・吸収した1〜4スタックを指定してください';
    if(target==='Last Rite'&&kind==='BS')reason='戦技のダメージは次の重攻撃で生じるため、発動時の技1回合計ではありません';
    if(target==='Si'&&kind==='BS')reason='画意の記録・固定ダメージは戦闘中のダメージ履歴が必要';
    if(target==='Liino'&&kind==='BS')reason='歌唱状態の追加攻撃の回数は継続時間・行動で変化';
    // The upstream exporter classifies some mutually exclusive or
    // separate timed branches as unconditional hits. Do not sum these.
    // Each retained numeric inner row is the explicitly named branch/unit,
    // not a guaranteed hit from pressing the button.
    let branchReason={
     Purrchena:{BS:'盾を上げた後の再発動による頭突き。初回戦技には発生しません',CS:'くじの結果は排他。ボム、工作品、治療の確率や回数は未確定',ULT:'3個のくじの結果・命中回数が不定。各品の単独ダメージのみ'},
     Wulfgard:{BS:'追加射撃は燃焼または感電を消費した場合だけ。初動と追加分の成立・効果発動順は未確定'},
     Arclight:{BS:'追加攻撃は感電を消費した場合だけ。初動と追加分の成立・効果発動順は未確定'},
     Ardelia:{CS:'着弾と時間差爆発は別時点。途中の腐食による効果変化は未検証',ULT:'ランダム方向への攻撃、単一敵の命中回数が不定'},
     Avywenna:{BS:'回収した通常・強化槍の本数と命中回数が不定。各槍の単独倍率のみ'},
     'Argent Flow':{ULT:'突進は敵の種類・早期終了で命中回数が変化し、倍率行が接触1回分か総量か未確認。後続斬撃・突きは独立した固定ダメージのみ。'},
     Catcher:{BS:'盾を上げて被弾した場合だけ反撃'},
     Snowshine:{BS:'盾を上げて被弾した場合だけ反撃',ULT:'着地と雪域の継続ダメージは別時点。命中回数と途中状態が不定'},
     Typhoeus:{BS:'浮遊中の別攻撃・矢による反応は戦技初動と別。通常の空中攻撃の単位のみ',CS:'持続ダメージの命中回数・時点が不定',ULT:'着弾後の5回の空中攻撃で発生する追撃は別行動'},
     'Zhuang Fangyi':{BS:'雷撃本数・消費状態Lv・最終雷撃の6倍および必殺変化が不定。技1回合計保留',CS:'通常時と必殺中の攻撃は排他。状態未指定のため合計保留',ULT:'必殺中に変化した通常攻撃の倍率であり必殺発動自体の合計ではない'},
     Kay:{BS:'ホットエッジの消費数と戦技直前の回収による支援効果は未確定。技合計保留'},
     Liino:{ULT:'歌の周期攻撃・終了時の追加攻撃は終了条件と時間次第。技合計保留'},
    }[target]?.[kind];
    if(target==='Typhoeus'&&kind==='CS'&&raw.length===1&&raw[0].label.includes('Huntress'))branchReason=null;
    if(zhuangForm&&kind==='CS'&&raw.length===1&&(raw[0].label==='DMG Multiplier'||phaseRows.length===1))branchReason=null;
    if(target==='Laevatain'&&kind==='BS')branchReason='継続攻撃・追加攻撃の実発生回数や時点は固定状態で未確定。劫火4を指定した追加攻撃は単独行。';
    if(branchReason)reason=unique([reason,branchReason].filter(Boolean)).join(' / ');
    const liinoVocal=target==='Liino'&&c.mode!=='none'&&getSelected(c,target,'grant::Dazzling Focus::Battle Skill::')>0;
    const liinoCosmo=target==='Liino'&&c.mode!=='none'&&getSelected(c,target,'grant::Dawnstar Concerto::Ultimate::')>0;
    if(target==='Liino'&&kind==='CS'&&!liinoVocal)reason='連携技の発動には歌唱状態の事前発動が必要です';
    if(target==='Arcane'&&kind==='CS')reason='拘束終了時の爆発・追加爆発は別時点のダメージ';
    const hits=stepHits(skill,{kind,sequence:zhuangForm?null:sequence},context).filter(h=>matchesForm(h.row));
    for(const r of phaseRows)hits.push({row:r,count:r.hit.count??1});
    const multiple=hits.length>1||hits.some(h=>h.count>1||h.count==null||h.row.hit?.at?.length>1);
    const canAffectElement=element=>!element||element==='Arts'&&hits.some(h=>rowElement(h.row,operator)!=='Physical')||hits.some(h=>rowElement(h.row,operator)===element);
    const grantChanges=(skill.grants??[]).some(g=>DAMAGE_STATS.has(g.stat)&&canAffectElement(g.element));
    const castChanges=(skill.boosts??[]).some(g=>g.when==='cast'&&DAMAGE_STATS.has(g.stat));
    const effectsChange=(c.originalActive??analysis.effects.active).some(e=>e.apply.some(a=>{
     if(isPassive(a)||!DAMAGE_STATS.has(a.stat)||!canAffectElement(a.element)||a.target==='others'||a.target==='spender')return false;
     return (a.trigger??'').split('|').some(t=>{
      const trigger=t.trim(), [kind,...args]=trigger.split(':'), value=args.join(':').split('@')[0];
      if(kind==='cast'||kind==='skill_hit')return !value||value===skill.type||value===skill.name;
      if(kind==='applies'||kind==='consumes')return (skill.terms??[]).some(term=>termMatches(term,value));
      return kind==='crit';
     });
    }));
    if(multiple&&(grantChanges||castChanges||effectsChange))reason=unique([reason,'技の途中で自身の効果が変化し得るため、合計は保留（内訳は指定済みの固定状態）。'].filter(Boolean)).join(' / ');
    const parts=hits.map(hit=>{
     const p=damagePart(hit,skill,analysis,{...c,linkUncertainAction:Boolean(branchReason||stockDependent||target==='Last Rite'&&kind==='BS'||target==='Si'&&kind==='BS'||target==='Liino'&&['BS','ULT'].includes(kind))},operator,target);
     if(target==='Argent Flow'&&kind==='ULT'&&p.id==='Charge DMG Multiplier')return {...p,value:null,unit:null,nonCrit:null,confidence:'unknown',reason:'突進の倍率行が接触1回分か総量か未確認'};
     if(target==='Liino'&&kind==='BS'&&p.id==='First ATK Multiplier'&&(liinoVocal||liinoCosmo))return {...p,value:null,unit:null,nonCrit:null,proofUnit:null,reason:'歌唱状態では戦技は状態終了操作に置き換わり、この初撃は発生しません'};
     if(target==='Liino'&&kind==='ULT'&&p.id==='DMG Multiplier per Beat'&&liinoCosmo&&p.unit!=null)return {...p,unitLabel:'1拍分（終演の追加攻撃は別）',reason:'総拍数と終演の追加攻撃は未確定'};
     if(target==='Liino'&&((kind==='CS'&&!liinoVocal)||(kind==='BS'&&p.id==='Additional ATK DMG Multiplier'&&!liinoVocal)||(kind==='ULT'&&(p.id!=='DMG Multiplier per Beat'||!liinoCosmo))))return {...p,value:null,unit:null,reason:'該当の歌唱状態と攻撃の発生時点を確定できません'};
     if(target==='Kay' &&kind==='BS'&&p.id==='Bonus DMG Multiplier per Hot Edgy Naives')return {...p,count:null,value:null,unitLabel:'1スタック分',reason:'消費したホットエッジ数が必要'};
     if((target==='Purrchena'&&['BS','CS','ULT'].includes(kind))||(['Catcher','Snowshine'].includes(target)&&kind==='BS')||(['Arclight','Wulfgard'].includes(target)&&kind==='BS'&&p.id.includes('Additional'))||(['Avywenna','Typhoeus','Zhuang Fangyi'].includes(target)&&branchReason))return {...p,unitLabel:p.unitLabel+'（該当条件で発生する場合）'};
     return p;
    });
    // Rows with unresolved conditions are shown with withheld damage, not
    // invisibly removed. Their per-instance multiplier may still be useful.
    for(const r of unknownConditional){const p=damagePart({row:r,count:r.hit.count===undefined?1:r.hit.count},skill,analysis,c,operator,target);parts.push({...p,value:null,reason:'発動条件未確定'});}
    for(const r of raw.filter(r=>r.hit.role==='delayed')){const p=damagePart({row:r,count:r.hit.count===undefined?1:r.hit.count},skill,analysis,c,operator,target);parts.push({...p,value:null,reason:'遅延攻撃の発動時点未確定'});}
    // Melting Flame is an explicit 0..4 pre-cast count, not an assumed
    // universal consumption. Keep the unavailable extra row visible.
    if(target==='Laevatain'&&kind==='BS'&&c.made!==4)for(const r of raw.filter(r=>r.hit?.when==='consumes:Melting Flame')){const p=damagePart({row:r,count:1},skill,analysis,c,operator,target);parts.push({...p,value:null,unit:null,reason:c.made==null?'事前の劫火4段階を指定してください':'劫火4段階に達していないため発動しません'});}
    if(!parts.length)reason=reason||'直接ダメージを与えない技、または直接倍率の記載なし';
    const enhanced=Boolean(skill.enhancedBasic&&move===skill.enhancedBasic.move);
    let ratioCandidate=null;
    if(target==='Si'&&kind==='CS'&&sequence==null&&move==null&&c.made==null){
     ratioCandidate={id:'Si:Fully Envisioned:shared-highest-infliction-v1',label:'最高消費・吸収段階がA/Bで同じ（1〜4）',description:'同じ寒冷または灼熱付着の消費・吸収条件、同じ最高段階1〜4、同じ敵・固定状態で発動した素の連携技1回。反応・画意・SP・発動頻度は除外。',terms:[{row:'DMG Multiplier',variable:{id:'fixed-one',min:1,max:1}},{row:'Multiplier Increase per Stack Consumed or Absorbed',variable:{id:'shared-highest-infliction-stacks',min:1,max:4}}]};
    }else if(target==='Typhoeus'&&kind==='CS'&&sequence===2&&move==null){
     ratioCandidate={id:'Typhoeus:Rampant Thorns:shared-array-ticks-v1',label:'陣内持続の命中回数と状態がA/Bで同じ',description:'初撃を除く陣内持続部分のみ。敵は生存し同じ範囲内にいて、同じ1回以上の命中数、同じ形態・付着・効果状態が全持続中変わらない。反応と追撃は除外。',terms:[{row:'Area DMG Over Time',variable:{id:'shared-array-contact-count',min:1,max:null}}]};
    }
    if(ratioCandidate){
     const pinned=RATIO_PINNED[target];const actual={id:operator.id,revid:operator.revid,skill,talents:operator.talents,potentials:operator.potentials};
     const rawComplete=raw.length===ratioCandidate.terms.length&&raw.every(r=>ratioCandidate.terms.some(t=>t.row===r.label));
     ratioCandidate.blockers=[];
     if(canonical(actual)!==canonical(pinned)||!rawComplete)ratioCandidate.blockers.push('原文・倍率行・潜在／素質の構造が検証版と一致しません');
     if(stockDependent||skill.barrage||grantChanges||castChanges||effectsChange||unknownConditional.length||raw.some(r=>r.hit.role==='delayed'))ratioCandidate.blockers.push('技途中の効果・追加攻撃・形態の不変性を証明できません');
     if(parts.length!==ratioCandidate.terms.length||parts.some(p=>!p.proofUnit||p.unit==null||p.confidence==='unknown'))ratioCandidate.blockers.push('全構成要素の単位倍率が確認できません');
    }
    add(skill,kind,sequence,move,label,parts,reason,{...(enhanced?{kind:'BA',includesFS:true}:{}) ,...(ratioCandidate?{ratioCandidate}:{}),...(!parts.length&&NO_DIRECT_PINNED[target+'|'+skill.name]===skill.text&&!skill.stats.some(r=>r.hit)?{notApplicable:true}:{}),measure:enhanced?'必殺形態中の強化通常攻撃1セット（必殺発動そのものではない）':target==='Argent Flow'&&move==='Bolt Rush'?'連携後の派生戦技1回（成立時）':target==='Typhoeus'&&kind==='CS'&&sequence===1?'初撃のみ（持続部は別）':zhuangForm?'形態別の固定ダメージ（通常時・必殺中は排他）':'条件固定の技1回（直接ダメージ）'});
    // Expose established individual rows even when full action total is
    // unknowable. E.g. Last Rite's Mirage is a separate prior-state attack,
    // not an automatic hit at the battle-skill button press.
    if(parts.length>1||reason){
     parts.forEach((p,i)=>{
      const rawRow=raw.find(r=>r.label===p.id);
      let fail=p.reason||'';
      const perStack=rawRow?.hit?.role==='perStack'||p.unitLabel==='1スタック分'||p.unitLabel==='1拍分（終演の追加攻撃は別）';
      if(perStack)fail='';
      const per=p.value==null&&!perStack?null:p.unit;
      const one={...p,value:per,count:1};
      if(skill.barrage?.stack)one.value=null,fail=fail||'そのヒットでの会心率が未確定';
      add(skill,kind,sequence,move,label+'：'+p.label,[one],fail,{...(enhanced?{kind:fixedHitKind(skill,rawRow)||'BA'}:{}),measure:target==='Laevatain'&&kind==='BS'&&rawRow?.hit?.when==='consumes:Melting Flame'?'劫火4消費時の1ヒット（耐性無視は別途先行条件）':p.unitLabel,suffix:'part:'+p.id,isPart:true});
     });
    }
  };
  const label=rowLabels[kind];
  if(skill.enhancedBasic&&kind==='ULT'&&!plain.length)add(skill,kind,null,null,'必殺技発動',[],'形態を変化させる発動には直接ダメージ行がありません',{measure:'発動時の直接ダメージ'});
  if(plain.length||!moves.length){
   if(specialPress){
    const names=moveNames(skill,n);
    for(let i=1;i<=n;i++)evaluateGroup(i,null,target==='Zhuang Fangyi'&&['BS','CS'].includes(kind)?label+(i===1?'（通常時）':'（必殺中）'):label+' 第'+i+'段'+(names?.[i-1]?' '+names[i-1]:''));
   } else evaluateGroup(null,null,namedBranchOnly?label+'（通常時）':label);
  }
  for(const move of moves)evaluateGroup(null,move,skill.enhancedBasic?.move===move?'必殺形態中の強化通常攻撃':target==='Laevatain'&&move==='During Ultimate'?'戦技（必殺中）':label+'：'+move);
 }
 return result;
}
/** Public function: one side's direct-hit table. */
export function evaluateHits(bundle,target,side,conditions={}){
 return evaluatePreparedHits(bundle,target,side,conditions);
}
// The optional prepared tables contain ONLY bundle-wide definitions, never
// target/gear/condition-dependent state. A new enemy is bound for every side.
function evaluatePreparedHits(bundle,target,side,conditions={},prepare=null,sideCache=null){
 try{
  const c=normalize(conditions);
  const prepared=prepare?.();
  bundle=prepared?.effective??effectiveHitBundle(bundle);
  const team=side?.team;
  const builds=copy(side?.builds??{});
  if(!Array.isArray(team)||team.length<1||team.length>4||new Set(team).size!==team.length||!team.includes(target))return {ok:false,reason:'対象キャラを含む1〜4人の編成を選んでください',rows:[],issues:[],available:[],active:[]};
  for(const k of team){
   if(!bundle.operators[k]||!validateBuild(bundle,k,builds[k]))return {ok:false,reason:jpOp(k)+' の育成設定を確認してください',rows:[],issues:[],available:[],active:[]};
   refreshColumns(builds[k],bundle);
  }
  const env=enemyBundle(bundle,c);
  // The initial analysis uses the normalized enemy and build only. It has
  // no selected standing effects. A search-bound side can reuse that exact
  // calculation between off/on states if (and only if) the entire enemy
  // input is unchanged. The cache is private to this immutable side.
  const initialKey=sideCache?JSON.stringify([env.bundle.enemies[env.dummy.enemyKey],env.dummy]):null;
  let naked=sideCache?.key===initialKey?sideCache.naked:null;
  if(!naked){
   naked=Object.fromEntries(team.map(k=>[k,analyse(builds[k],prepared?{...prepared.forBuild(builds[k],false),enemies:env.bundle.enemies}:env.bundle,env.dummy)]));
   if(sideCache){sideCache.key=initialKey;sideCache.naked=freezeTree(naked);}
  }
  const standing=collectStanding(env.bundle,team,target,naked,builds,c,prepared?.capabilityMemo);
  const baseStance=stanceOf(target,naked[target]);
  const terms=unique([...env.dummy.targetTerms,...standing.external.filter(r=>r.apply.stat==='susceptibility'&&r.apply.element&&r.apply.value>0).map(r=>r.apply.element+' Susceptibility')]);
  const staticBundle=prepared?{...prepared.forBuild(builds[target],true),enemies:env.bundle.enemies}:staticDamageBundle(env.bundle),dummy={...env.dummy,targetTerms:terms};
  const common=standing.external.filter(r=>!r.apply.hitKinds);
  const ready=analyse(builds[target],staticBundle,dummy,common);
  const scopedAnalyses={};
  if(common.length!==standing.external.length)for(const kind of ['BA','FS','FIN','DIVE','BS','CS','ULT']){
   const matching=standing.external.filter(r=>r.apply.hitKinds?.includes(kind));if(matching.length)scopedAnalyses[kind]=analyse(builds[target],staticBundle,dummy,[...common,...matching]);
  }
  const issues=collectUnresolved(team,target,naked,c,standing,env.bundle,builds);
  const rows=groupRows(ready.operator,ready,{...c,baseStance,originalActive:naked[target].effects.active,linkCount:standing.linkCount,scopedAnalyses},target);
  for(const row of rows){
   const reasons=issues.filter(i=>i.blocks&&relevantScope(i,row,c,i.scope)).map(i=>jpOp(i.owner)+' '+i.message);
   if(reasons.length){
    if(row.ratioCandidate)row.ratioCandidate.blockers.push('関連する未対応効果があります：'+reasons.join(' / '));
    row.value=null;row.reason=unique([row.reason,...reasons].filter(Boolean)).join(' / ');row.confidence='unknown';
    row.parts=row.parts.map((p,index)=>{
     // The P1 Final Strike exception affects only the last segment of the
     // aggregate basic chain; retain earlier independent hits.
     const partRow={...row,elements:[p.element],element:p.element,kind:row.includesFS&&index===row.parts.length-1?'FS':row.kind,includesFS:false,parts:[p],innerPart:true};
     const affected=issues.filter(i=>i.blocks&&relevantScope(i,partRow,c,i.scope));
     return affected.length?{...p,value:null,unit:null,nonCrit:null,proofUnit:null,confidence:'unknown',reason:unique([p.reason,...affected.map(i=>i.message)].filter(Boolean)).join(' / ')}:p;
    });
   } else if((row.value!=null||row.ratioCandidate)&&(standing.external.some(x=>x.effect.confidence==='inferred'&&DAMAGE_STATS.has(x.apply.stat))||ready.effects.active.some(x=>(x.confidence==='inferred'||x.hitAnnotation?.passiveConfidence==='inferred')&&x.apply.some(a=>isPassive(a)&&DAMAGE_STATS.has(a.stat))))){if(row.value!=null)row.confidence='inferred';if(row.ratioCandidate)for(const p of row.parts)if(p.proofUnit)for(const f of p.proofUnit.factors)if(f.confidence==='confirmed')f.confidence='inferred';}
  }
  return {ok:true,rows,issues:unique(issues.map(i=>jpOp(i.owner)+'：'+i.message)),
   active:standing.active,available:standing.available,stance:baseStance,stats:ready.sheet,
   ratioEvidence:{activeEffects:naked[target].effects.active.map(e=>({...e,scope:knownUnknownScope(e,target)})),hasStanding:standing.external.length>0||standing.linkCount>0},
   note:'指定時点の固定状態での直接ダメージ。条件付き効果なしは事前発動バフを除外する設定で、対象状態で変わる技の固有倍率は別。技途中で効果が変わる未検証の合計、反応、SP・必殺チャージ・時間差、他キャラの攻撃は含まない。'};
 }catch(e){return {ok:false,reason:'固定状態の計算エラー：'+e.message,rows:[],issues:[],active:[],available:[]};}
}
const canonical=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);

// Restrict ratio-only proofs to one of the reviewed semantic source
// structures, with identical occurrence conditions explicitly asserted by
// the user. No proof is inferred from numeric equality or A=B.
const PROOF_GEAR_STATS=new Set(['Agility','All Skill DMG','Arts DMG','Arts Intensity','Attack','Basic Attack DMG Bonus','Battle Skill DMG Bonus','Combo Skill DMG Bonus','Critical Rate','Cryo & Electric DMG','DMG Bonus vs. Staggered','Final DMG Reduction','HP','Heat & Nature DMG','Intellect','Main Attribute','Physical DMG Bonus','Secondary Attribute','Strength','Treatment Bonus','Ultimate DMG Bonus','Ultimate Gain Efficiency','Will']);
const DOT_SAFE_STATS=new Set(['Agility','Arts DMG','Attack','Cryo & Electric DMG','Heat & Nature DMG','Intellect','Main Attribute','Physical DMG Bonus','Secondary Attribute','Strength','Will']);
function priorActionIrrelevant(a,type,element){
 if(!DAMAGE_STATS.has(a.stat))return true;
 if(isPassive(a))return !unsupportedPassive(a);
 if(a.element&&a.element!==element&&a.element!=='Arts')return true;
 // Only literal different-skill triggers are known not to change the
 // fixed unit in the current Combo cast. Unclassified state/crit/etc.
 // procs are not optimistically treated as irrelevant.
 const triggers=(a.trigger??'').split('|');
 return triggers.length>0&&triggers.every(t=>{
  const m=/^(?:cast|skill_hit):((?:Battle|Combo) Skill|Ultimate)(?:@\d+)?$/.exec(t.trim());return m&&m[1]!==type;
 });
}
function checkedGearChanges(bundle,a,b,dot){
 for(let i=0;i<Math.max(a.gear.length,b.gear.length);i++){
  const x=a.gear[i],y=b.gear[i];if(canonical(x)===canonical(y))continue;
  if(dot&&x?.key!==y?.key)return false;
  for(const g of [x,y])if(g){const piece=bundle.gear.pieces[g.key];if(!piece||piece.stats.some(s=>!(dot?DOT_SAFE_STATS:PROOF_GEAR_STATS).has(s.stat)))return false;}
 }
 return true;
}
function comparableProofBuilds(bundle,target,A,B,sideA,sideB){
 const dot=target==='Typhoeus',a=A.builds[target],b=B.builds[target];
 if(canonical(A.team)!==canonical(B.team))return '同じ編成と味方条件が必要です';
 for(const key of A.team)if(key!==target&&canonical(A.builds[key])!==canonical(B.builds[key]))return '味方の育成・装備は共通に固定してください';
 const trim=build=>{
  const q=copy(build);delete q.provenance;delete q.gear;
  if(!dot){for(const k of ['weaponKey','weaponLevel','weaponBreakthrough','weaponPotential','essence','weaponColumns'])delete q[k];delete q.skills.combo;}
  return q;
 };
 if(canonical(trim(a))!==canonical(trim(b)))return 'この比較で共有できるのは同じレベル・昇進・潜在・形態での装備条件（スーは連携技レベルも可）です';
 if(a.potential>=2&&target==='Si')return '潜在2の発動時攻撃力・潜在5の消費段階補正が未確認です';
 if(dot&&a.potential!==0)return '浮遊時の潜在効果を確定できないため、持続部分の比較は潜在0のみです';
 if(!checkedGearChanges(bundle,a,b,dot))return '装備変更が発生回数または攻撃区分に影響しないことを確認できません';
 const ae=sideA.ratioEvidence.activeEffects,be=sideB.ratioEvidence.activeEffects;
 for(const e of [...ae,...be])if(e.stale||e.apply.some(q=>!priorActionIrrelevant(q,'Combo Skill',dot?'Nature':'Cryo')))return 'コンボ／持続中に発生し得る効果・発動順の不変性を確認できません';
 // Even a stat-only swap must not introduce a novel unresolved effect.
 const am=new Map(ae.map(e=>[e.id,e])),bm=new Map(be.map(e=>[e.id,e]));
 for(const id of new Set([...am.keys(),...bm.keys()])){
  const ea=am.get(id),eb=bm.get(id);
  if(canonical(ea)===canonical(eb))continue;
  for(const e of [ea,eb])if(e){
   if(!['weapon','gear-set'].includes(e.source.kind)||e.stale||e.unmodeled||e.confidence==='unknown'||e.modifies||(e.grants??[]).length)return '変更された効果の構成・発動条件が完全には確認できません';
   if(e.apply.some(q=>q.target!=='self'||!priorActionIrrelevant(q,'Combo Skill',dot?'Nature':'Cryo')||!isPassive(q)&&!DAMAGE_STATS.has(q.stat)))return '武器・装備効果の変化を固定単発へ限定できません';
  }
 }
 return null;
}
function candidateSpec(aRow,bRow){return aRow?.ratioCandidate??bRow?.ratioCandidate??null;}
function ratioForRow(bundle,target,A,B,sideA,sideB,aRow,bRow,conditions){
 const spec=candidateSpec(aRow,bRow);
 if(!spec)return {proof:{kind:'none',reason:aRow?.value!=null&&bRow?.value!=null?'絶対値を比較できるため未知発生数の証明は不要です':'この行に確認済みの共通発生数・構造条件はありません'},condition:null};
 const c=normalize(conditions),selected=c.sharedUnknownCounts[spec.id]===true;
 const unavailable=reason=>({proof:{kind:'none',reason},condition:{id:spec.id,rowId:aRow?.id??bRow.id,label:spec.label,description:spec.description,available:false,selected,reason}});
 if(!aRow?.ratioCandidate||!bRow?.ratioCandidate||aRow.id!==bRow.id||aRow.ratioCandidate.id!==bRow.ratioCandidate.id||aRow.variant!==bRow.variant)return unavailable('A/Bで同じ技・形態・構成要素を確認できません');
 const blocks=unique([...aRow.ratioCandidate.blockers,...bRow.ratioCandidate.blockers]);if(blocks.length)return unavailable(blocks.join(' / '));
 if(c.mode!=='none'||c.staggered||c.targetTerms.length||c.consumed.length||c.vulnerable>0||sideA.ratioEvidence.hasStanding||sideB.ratioEvidence.hasStanding)return unavailable('条件付き効果なし・付着/異常なしの同一固定状態で指定してください（発動に必要な先行消費条件は共有条件で別途仮定）');
 const buildReason=comparableProofBuilds(bundle,target,A,B,sideA,sideB);if(buildReason)return unavailable(buildReason);
 const terms=[];
 for(const t of spec.terms){
  const pa=aRow.parts.find(x=>x.id===t.row),pb=bRow.parts.find(x=>x.id===t.row);const fa=pa?.proofUnit,fb=pb?.proofUnit;
  if(!fa||!fb||canonical(fa.source)!==canonical(fb.source)||pa.unit==null||pb.unit==null||pa.confidence==='unknown'||pb.confidence==='unknown')return unavailable('各単位の式・同じ攻撃区分を確認できません');
  if(target==='Typhoeus'&&(pa.critRate!==pb.critRate||pa.critDmg!==pb.critDmg||sideA.stats.artsIntensity!==sideB.stats.artsIntensity))return unavailable('持続部の会心・反応区分を実測していないため、該当補正が異なる比較は保留します');
  const skill=bundle.operators[target].skills.find(x=>x.name===fa.source.skill),raw=skill?.stats.find(x=>x.label===t.row);
  const rankChangeVerified=target==='Si'&&fa.skillMultiplier===fb.skillMultiplier&&raw?.values[A.builds[target].skills.combo-1]===fa.rawMultiplier&&raw?.values[B.builds[target].skills.combo-1]===fb.rawMultiplier;
  terms.push({id:t.row,variable:t.variable,source:fa.source,sameSource:true,sameCondition:true,factorsA:fa.factors,factorsB:fb.factors,rankChangeVerified});
 }
 const result=proveRatio({factorStructure:'multiplicative-product-v1',complete:true,sameConditions:true,stableCounts:true,stableFactors:true,terms});
 if(result.kind==='none')return unavailable('構造式の証明が成立しません：'+result.reason);
 const condition={id:spec.id,rowId:aRow.id,label:spec.label,description:spec.description,available:true,selected,reason:selected?'指定された共通発生数で比較':'同じ発生数・状態を明示選択した場合のみ比較可能'};
 const proofConfidence=terms.some(t=>[...t.factorsA,...t.factorsB].some(f=>f.confidence==='inferred'))?'inferred':'confirmed';
 return {condition,proof:selected?{...result,confidence:proofConfidence,conditionId:spec.id,assumptions:spec.description,absoluteUnknown:true}:{kind:'none',reason:condition.reason}};
}
function classifyComparison(aRow,bRow,a,b,proof){
 if(a!=null&&b!=null)return a===0?'partial':'total';
 if(proof.kind==='exact')return 'ratio-only';if(proof.kind==='range')return 'range';
 if(!aRow||!bRow)return 'none';
 const outside=r=>r.notApplicable===true||r.reason==='形態を変化させる発動には直接ダメージ行がありません';
 if(outside(aRow)&&outside(bRow))return 'outside';
 if(aRow.reason==='ブレイク状態でのみ使用可能'||bRow.reason==='ブレイク状態でのみ使用可能')return 'none';
 const partsA=aRow.parts??[],partsB=bRow.parts??[];
 if(partsA.some(p=>p.unit!=null&&partsB.some(q=>q.id===p.id&&q.unit!=null&&q.element===p.element&&q.unitLabel===p.unitLabel)))return 'partial';
 return 'none';
}
export function compareHits(bundle,{target,A,B,conditions={}}){
 const sideA=evaluateHits(bundle,target,A,conditions),sideB=evaluateHits(bundle,target,B,conditions);
 return compareEvaluatedHits(bundle,target,A,B,conditions,sideA,sideB);
}
function compareEvaluatedHits(bundle,target,A,B,conditions,sideA,sideB){
 if(!sideA.ok||!sideB.ok)return {ok:false,reason:[sideA.reason,sideB.reason].filter(Boolean).join(' / '),rows:[],sideA,sideB};
 const aMap=new Map(sideA.rows.map(r=>[r.id,r])),bMap=new Map(sideB.rows.map(r=>[r.id,r]));
 const keys=unique([...aMap.keys(),...bMap.keys()]);
 const identical=JSON.stringify(A)===JSON.stringify(B);
 const ratioConditions=[];
 const rows=keys.map(id=>{
  const aRow=aMap.get(id),bRow=bMap.get(id),row=aRow??bRow;
  const a=aRow?.value??null,b=bRow?.value??null,delta=a!=null&&b!=null?b-a:null;
  let percent=a!=null&&b!=null&&a!==0?(b-a)/a*100:null;
  let reason=unique([aRow?.reason,bRow?.reason].filter(Boolean)).join(' / ');
  if(!aRow||!bRow)reason='形態・段階が異なるため割合比較なし。'+(reason?' '+reason:'');
  else if(a!=null&&b!=null&&a===0)reason=reason||'現在Aが0のため増減率は計算できません';
  else if(delta===0)reason=reason||(identical?'設定が同じ': '指定条件・この技の直接ダメージで反映される変化なし。SP・発動回数・効果時間等は詳細計算で確認。');
  else if(delta!=null&&Math.round(a)===Math.round(b))reason=reason||'表示桁未満の差';
  const {proof:ratioProof,condition}=ratioForRow(bundle,target,A,B,sideA,sideB,aRow,bRow,conditions);if(condition)ratioConditions.push(condition);
  const comparisonKind=classifyComparison(aRow,bRow,a,b,ratioProof);
  const confidence=aRow?.confidence==='unknown'||bRow?.confidence==='unknown'?'unknown':aRow?.confidence==='inferred'||bRow?.confidence==='inferred'?'inferred':'confirmed';
  const comparisonConfidence=comparisonKind==='total'?confidence:['ratio-only','range'].includes(comparisonKind)?ratioProof.confidence??'inferred':comparisonKind==='partial'?(a!=null&&b!=null?confidence:'inferred'):'unknown';
  return {id,name:row.name,kind:row.kind,detail:row.detail,measure:row.measure,element:row.element,variant:row.variant,isPart:!!row.isPart,
   confidence:aRow?.confidence==='unknown'||bRow?.confidence==='unknown'?'unknown':aRow?.confidence==='inferred'||bRow?.confidence==='inferred'?'inferred':'confirmed',
   a,b,delta,percent,reason,comparisonKind,comparisonConfidence,ratioProof,partsA:aRow?.parts??[],partsB:bRow?.parts??[]};
 });
 return {ok:true,rows,sideA,sideB,ratioConditions,note:sideA.note};
}


/** An immutable, search-local calculation context. No process-wide WeakMap
 * and no invalidation guess based on mutable object identity. JSON game
 * data is cloned exactly once when a search starts. All candidate evaluations
 * use this isolated snapshot, even when the search yields to other callers.
 * The direct evaluateHits / compareHits API still accepts fresh/mutable data.
 */
function freezeTree(value) {
 if (value && typeof value === 'object' && !Object.isFrozen(value)) {
  Object.freeze(value);
  for (const child of Object.values(value)) freezeTree(child);
 }
 return value;
}
export function createHitSearchSession(sourceBundle) {
 const bundle=freezeTree(structuredClone(sourceBundle));
 let prepared;
 const prepare=()=>{
  if(!prepared){
   const effective=freezeTree(effectiveHitBundle(bundle)),staticBundle=freezeTree(staticDamageBundle(effective));
   const projections=new Map();
   // analyse() only resolves owned records (engine/effects.js: owns).
   // Keep every set entry, the exact equipped weapon, and every operator
   // entry of the requested owner, preserving original order and covered
   // metadata. This is a lossless superset of activeEffects' own filter.
   // Standing/unknown-effect audits below still receive the full registry.
   function forBuild(build,staticOnly){
    const key=JSON.stringify([build.operatorKey,build.weaponKey,staticOnly]);
    if(!projections.has(key)){
     const source=staticOnly?staticBundle:effective;
     const entries=source.effects.entries.filter(e=>e.source.kind==='gear-set'||(e.source.kind==='weapon'?e.item===build.weaponKey:e.operator===build.operatorKey));
     projections.set(key,freezeTree({...source,effects:{...source.effects,entries}}));
    }
    return projections.get(key);
   }
   prepared={effective,static:staticBundle,forBuild,capabilityMemo:new Map()};
  }
  return prepared;
 };
 const evaluate=(target,side,conditions)=>evaluatePreparedHits(bundle,target,side,conditions,prepare);
 /** Exact repeated evaluations of one fixed candidate. The caller can't
  * mutate or replace the snapshotted build and no result is shared with a
  * second candidate. Only the initial, no-standing-effect analysis is cached.
  * All selected assumptions, unknown-effect handling and final sheets/hits
  * are rebuilt by the same evaluation code for each condition. */
 function forSide(target,sourceSide){
  const side=freezeTree(structuredClone(sourceSide)),cache={};
  return conditions=>evaluatePreparedHits(bundle,target,side,conditions,prepare,cache);
 }
 /** One evaluation of A for this target/build/condition tuple. B remains
  * freshly evaluated each time, including form changes or a changed effect.
  * The returned A evidence is read-only so it cannot poison the search.
  */
 function fixedComparator({target,A,conditions={}}) {
  const a=freezeTree(structuredClone(A));
  const c=freezeTree(structuredClone(conditions));
  const sideA=freezeTree(evaluate(target,a,c));
  return B=>compareEvaluatedHits(bundle,target,a,B,c,sideA,evaluate(target,B,c));
 }
 return {bundle,fixedComparator,evaluate,forSide};
}
