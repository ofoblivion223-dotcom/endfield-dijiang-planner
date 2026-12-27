(function(global){
 'use strict';
 const TYPES={all:'すべて',zipline:'ジップライン・電柱',activity:'超域活性点',factory:'工業・図面',event:'イベント・探索',growth:'育成・装備',combat:'ガチャ・編成',resources:'資源・商店',other:'その他'};
 const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replaceAll('北部封鎖地域','北部封鎖区域').replace(/ver\s*\.\s*/g,'ver');
 function search(videos,category='all',query=''){
  const words=norm(query).trim().split(/[\s、,]+/).filter(Boolean);
  return videos.filter(v=>(category==='all'||v.categories.includes(category))&&words.every(word=>norm([v.title,...v.categories.map(c=>TYPES[c]),v.version?'Ver'+v.version:''].join(' ')).includes(word)));
 }
 function count(videos,category){return category==='all'?videos.length:videos.filter(v=>v.categories.includes(category)).length}
 function initialCategory(queryString){const key=new URLSearchParams(queryString).get('category');return Object.prototype.hasOwnProperty.call(TYPES,key)?key:'all'}
 if(typeof module!=='undefined')module.exports={TYPES,search,count,initialCategory};
 if(typeof document==='undefined')return;
 function el(name,text,cls){const x=document.createElement(name);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
 function card(v,prefix=''){
  const a=el('a',undefined,'videoCard');
  a.href='https://www.youtube.com/watch?v='+encodeURIComponent(v.id);a.target='_blank';a.rel='noopener noreferrer';
  const thumb=el('div',undefined,'videoThumb'),img=el('img');img.src=prefix+v.thumbnail;img.alt='';img.loading='lazy';img.decoding='async';img.width=320;img.height=180;
  const placeholder=el('span','サムネイルを表示できません','videoThumbFallback');placeholder.hidden=true;
  img.addEventListener('error',()=>{img.hidden=true;placeholder.hidden=false},{once:true});
  thumb.append(img,placeholder,el('span',v.duration,'videoDuration'));
  const copy=el('div',undefined,'videoCardCopy'),title=el('h3',v.title,'videoCardTitle'),tags=el('div',undefined,'videoCardTags');
  for(const c of v.categories)if(TYPES[c])tags.append(el('span',TYPES[c]));
  if(v.version)tags.append(el('span','Ver '+v.version));
  copy.append(title,tags);a.append(thumb,copy);return a;
 }
 const catalog=global.EndfieldVideoCatalog,items=(catalog?.videos||[]).filter(v=>/^[A-Za-z0-9_-]{11}$/.test(v.id)&&Array.isArray(v.categories)&&v.thumbnail==='thumbnails/'+v.id+'.jpg');
 const preview=document.getElementById('homeVideoPreview');
 if(preview&&items.length){preview.replaceChildren(...items.slice(0,3).map(v=>card(v,'videos/')));preview.hidden=false}
 const grid=document.getElementById('videoGrid');if(!grid)return;
 const input=document.getElementById('videoSearch'),categories=document.getElementById('videoCategories'),label=document.getElementById('videoCount'),empty=document.getElementById('videoEmpty'),updated=document.getElementById('videoUpdated');
 if(!items.length){label.textContent='動画一覧を読み込めませんでした。';updated.append(el('span','YouTubeチャンネルから動画をご確認ください。'));return}
 const requested=initialCategory(global.location?.search||'');
 let category=count(items,requested)?requested:'all';
 const buttons=[];
 for(const [key,name] of Object.entries(TYPES)){
  const n=count(items,key);if(!n&&key!=='all')continue;
  const b=el('button');b.type='button';b.setAttribute('aria-pressed',String(key===category));b.append(el('span',name),el('small',String(n)));
  b.addEventListener('click',()=>{category=key;render()});categories.append(b);buttons.push([key,b]);
 }
 function render(){
  const visible=search(items,category,input.value);
  for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===category));
  label.textContent=visible.length+' / '+items.length+' 本';
  grid.replaceChildren(...visible.map(v=>card(v)));empty.hidden=visible.length!==0;
 }
 input.addEventListener('input',render);
 document.getElementById('videoReset').addEventListener('click',()=>{category='all';input.value='';render();input.focus()});
 updated.textContent='動画一覧の更新日：'+catalog.updated+' ／ 通常の公開動画のみ掲載（Shorts・ライブ配信は除外）。カテゴリーは動画タイトルをもとに分類し、複数カテゴリーに表示されることがあります。';
 render();
})(typeof window==='undefined'?globalThis:window);
