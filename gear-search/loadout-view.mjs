/* Presentation only; neither build data nor comparison results are mutated. */
const el=(tag,text,cls)=>{
 const n=document.createElement(tag);
 if(text!=null)n.textContent=text;
 if(cls)n.className=cls;
 return n;
};
export const slotLabels=['手装備','胴装備','補助装備1','補助装備2'];
const order=[1,0,2,3];
export function gearPiece({visual,kind='gear',key,name,slot,detail='',edit,changed=false}) {
 const row=el(edit?'button':'div',null,'gear-piece'+(edit?' loadout-tile':'')+(changed?' gear-piece-changed':''));
 if(edit){
  row.type='button';row.setAttribute('aria-label',slot+' '+name+' を編集');row.onclick=edit;
 }
 row.append(visual(kind,key,kind==='weapon'?'武器':'装備'));
 const words=el('span',null,'gear-piece-text');
 words.append(el('small',slot,'gear-piece-slot'),el('strong',name),el('small',detail,'gear-piece-meta'));
 if(edit)words.append(el('span','変更','change-link'));
 if(changed)words.append(el('small','変更あり','gear-piece-change'));
 row.append(words);
 return row;
}
export function gearLoadout({visual,gearJP,gear,editSlot,changedSlots=[]}){
 const list=el('div',null,'gear-piece-list p-clothes');
 for(const i of order){
  const g=gear[i];
  list.append(gearPiece({visual,key:g?.key,name:g?gearJP(g.key):'未装備',slot:slotLabels[i],detail:g?'精錬 +'+g.tier:'',edit:editSlot?()=>editSlot(i):undefined,changed:changedSlots.includes(i)}));
 }
 return list;
}
export function gearComparison({visual,gearJP,A,B,left='現在 A',right='変更後 B',changedSlots=[]}){
 const pair=el('div',null,'gear-comparison');
 const count=changedSlots.length;
 for(const [title,gear,isNew] of [[left,A,false],[right,B,true]]){
  const card=el('section',null,'gear-build-card'+(isNew?' gear-build-new':''));
  card.append(el('h3',title,'gear-build-title'),gearLoadout({visual,gearJP,gear,changedSlots:isNew?changedSlots:[]}));
  pair.append(card);
 }
 pair.setAttribute('aria-label','装備4部位の比較、'+count+'部位を交換');
 return pair;
}
