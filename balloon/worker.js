importScripts("solver.js");
self.onmessage=({data})=>{
  try{self.postMessage(BalloonSolver.solve(data.config,{limit:data.limit,ms:data.ms}));}
  catch(e){self.postMessage({status:"error",message:String(e.message||e),solutions:[],complete:false});}
};
