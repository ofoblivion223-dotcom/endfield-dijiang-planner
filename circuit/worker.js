importScripts("solver.js");
self.onmessage=({data})=>{try{const r=CircuitSolver.solve(data.config,{ms:data.ms});if(r.status==="found"&&!CircuitSolver.verify(data.config,r))throw Error("解答の検算に失敗しました。");self.postMessage(r)}catch(e){self.postMessage({status:"error",message:e.message||String(e)})}};
