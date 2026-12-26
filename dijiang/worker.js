importScripts('solver.js');
onmessage=e=>{try{const out=DijiangSolver.optimize(e.data,p=>postMessage({progress:p}));postMessage({result:out})}catch(err){postMessage({error:String(err)})}};
