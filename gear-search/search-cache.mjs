/** Session-only bounded LRU. Cache the exact successful JSON answer, never
 * mutable engine objects; misses do not share data across versions or screens.
 * Canonical keys include every input and explicitly reject unsupported values. */
export const SEARCH_CACHE_VERSION='phase9.1-20261227';
export function searchKey(kind,releaseId,inputs){
 if(typeof releaseId!=='string'||!releaseId)throw Error('データ版がありません');
 const encode=value=>{
  if(value===null)return 'null';
  if(value===undefined)return 'u'; // not equivalent to null or absent
  if(typeof value==='number'){
   if(!Number.isFinite(value))throw Error('不正な検索値');
   return Object.is(value,-0)?'-0':String(value);
  }
  if(typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
  if(Array.isArray(value))return '['+Array.from(value,encode).join(',')+']';
  if(typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null))return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+encode(value[k])).join(',')+'}';
  throw Error('不正な検索形式');
 };
 return encode({cacheVersion:SEARCH_CACHE_VERSION,kind,releaseId,inputs});
}
export function createSearchCache({maxEntries=3,maxBytes=8*1024*1024}={}){
 if(!Number.isInteger(maxEntries)||maxEntries<1||!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('不正なキャッシュ上限');
 const entries=new Map();let bytes=0;
 const remove=key=>{const item=entries.get(key);if(item){entries.delete(key);bytes-=item.bytes;}};
 function get(key){
  const item=entries.get(key);if(!item)return undefined;
  entries.delete(key);entries.set(key,item);return JSON.parse(item.payload);
 }
 function set(key,value){
  if(typeof key!=='string'||value===undefined)return false;
  let payload;try{payload=JSON.stringify(value)}catch{return false}
  if(payload===undefined)return false;
  // Conservative JS string estimate (UTF-16, plus keys), not a claim of exact
  // heap consumption. Include a fixed entry overhead; only few entries allowed.
  const size=(payload.length+key.length)*2+256;
  if(size>maxBytes)return false;
  remove(key);
  while(entries.size>=maxEntries||bytes+size>maxBytes)remove(entries.keys().next().value);
  entries.set(key,{payload,bytes:size});bytes+=size;
  return true;
 }
 return {get,set,clear(){entries.clear();bytes=0},info(){return {entries:entries.size,estimatedBytes:bytes,maxEntries,maxBytes}}};
}
