import {calculate} from './model.mjs';
let bundle;
self.onmessage=({data:m})=>{
 if(m.type==='init'){bundle=m.bundle;return;}
 if(m.type!=='calculate')return;
 try{
  const now=performance.now();
  const ra=calculate(bundle,m.preset,m.A);
  const rb=JSON.stringify(m.A)===JSON.stringify(m.B)?ra:calculate(bundle,m.preset,m.B);
  self.postMessage({id:m.id,ra,rb,elapsed:performance.now()-now});
 }catch(e){self.postMessage({id:m.id,error:String(e?.message??e)});}
};
