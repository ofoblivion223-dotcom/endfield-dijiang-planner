/* Issue #17: inspect real browser DOM and HTTP on a local static preview. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const cfg=JSON.parse(fs.readFileSync(path.join(__dirname,'seo-pages.json'),'utf8'));
const BASE=(process.env.BASE_URL||'http://127.0.0.1:8170/').replace(/\/?$/,'/');
const out=path.resolve(process.env.QA_OUTPUT||'qa-seo');fs.mkdirSync(out,{recursive:true});
const records=[],hrefs=new Set(),publicPaths=cfg.pages.map(p=>'/'+p.path);
const origin=new URL(cfg.siteUrl).origin,localOrigin=new URL(BASE).origin;
assert.equal(new Set(cfg.pages.map(x=>x.title)).size,cfg.pages.length,'titles unique');
assert.equal(new Set(cfg.pages.map(x=>x.description)).size,cfg.pages.length,'descriptions unique');
function save(name,data){fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2)+'\n')}
function sameArr(a,b){assert.deepEqual(a,b)}
function canon(p){return new URL(p,cfg.siteUrl).href}
(async()=>{
const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
try{
 const ctx=await b.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'});const p=await ctx.newPage();
 let jsErr=[],badHTTP=[];p.on('pageerror',e=>jsErr.push(e.message));p.on('response',r=>{if(r.url().startsWith(BASE)&&r.status()>=400)badHTTP.push(r.status()+' '+r.url())});
 for(const item of cfg.pages){
  const response=await p.goto(new URL(item.path,BASE).href,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200,item.path);
  if(item.path==='dps-lab/')await p.waitForFunction(()=>document.getElementById('root')?.innerText.length>100&&!document.getElementById('root')?.innerText.includes('読み込み中…'),{timeout:30000});
  if(item.path==='gear-search/')await p.locator('#p-example').waitFor({timeout:30000});
  if(item.path==='dps-compare/')await p.locator('#workspace').waitFor({state:'visible',timeout:30000});
  const v=await p.evaluate(()=>{
   const meta=(attr,key)=>[...document.querySelectorAll('meta['+attr+'="'+key+'"]')].map(x=>x.content);
   return {title:document.title, titles:document.querySelectorAll('title').length,desc:meta('name','description'),
   canonical:[...document.querySelectorAll('link[rel=canonical]')].map(e=>e.href),
   og:Object.fromEntries(['title','description','type','url','site_name','locale','image','image:type','image:width','image:height','image:alt'].map(k=>[k,meta('property','og:'+k)])),
   card:Object.fromEntries(['card','title','description','image','image:alt'].map(k=>[k,meta('name','twitter:'+k)])),
   robots:meta('name','robots'),lang:document.documentElement.lang,
   h1:[...document.querySelectorAll('h1')].map(x=>x.textContent.trim()),
   headingOutline:[...document.querySelectorAll('main h1, main h2, main h3,main h4,main h5,main h6')].map(x=>[x.tagName,x.textContent.trim()]),
   json:[...document.querySelectorAll('script[type="application/ld+json"]')].map(x=>JSON.parse(x.textContent)),
   links:[...document.querySelectorAll('a[href]')].map(a=>a.href)};
  });
  assert.equal(v.titles,1,item.path);assert.equal(v.title,item.title,item.path);sameArr(v.desc,[item.description]);sameArr(v.canonical,[canon(item.path)]);
  sameArr(v.og.title,[item.title]);sameArr(v.og.description,[item.description]);sameArr(v.og.type,['website']);sameArr(v.og.url,[canon(item.path)]);
  sameArr(v.og.image,[canon(cfg.image.path)]);sameArr(v.og['image:width'],[String(cfg.image.width)]);sameArr(v.og['image:height'],[String(cfg.image.height)]);
  sameArr(v.card.card,['summary']);sameArr(v.card.title,[item.title]);sameArr(v.card.description,[item.description]);sameArr(v.card.image,[canon(cfg.image.path)]);
  assert.equal(v.lang,'ja');assert(!v.robots.some(x=>/noindex/i.test(x)),item.path+' noindex');assert.equal(v.h1.length,1,item.path+' h1 count: '+JSON.stringify(v.h1));
  for(let i=1;i<v.headingOutline.length;i++)assert(Number(v.headingOutline[i][0][1])<=Number(v.headingOutline[i-1][0][1])+1,item.path+' skipped heading '+JSON.stringify(v.headingOutline[i]));
  assert.equal(v.json.length,1);assert.equal(v.json[0]['@context'],'https://schema.org');
  const graphs=v.json[0]['@graph']||[v.json[0]];
  assert(graphs.some(x=>x['@type']===item.type&&x.url===canon(item.path)),item.path+' structured data');
  assert(!JSON.stringify(v.json).match(/aggregateRating|reviewCount|ratingValue/));
  if(item.path){const bc=graphs.find(x=>x['@type']==='BreadcrumbList');assert(bc);sameArr(bc.itemListElement.map(x=>x.item),[cfg.siteUrl,canon(item.path)]);}
  const internalVideos=v.links.filter(x=>new URL(x).origin===localOrigin&&new URL(x).pathname==='/videos/');
  assert.equal(internalVideos.length,item.path===''?1:0,item.path+' video link scope');
  for(const url of v.links){const u=new URL(url);if(u.origin!==localOrigin)continue;u.hash='';hrefs.add(u.href);}
  records.push({path:item.path||'/',title:v.title,description:v.desc[0],canonical:v.canonical[0],h1:v.h1[0],types:graphs.map(x=>x['@type']),headingOutline:v.headingOutline});
  save('pages',records);console.log('PASS',item.path||'/',v.title,'H1',v.h1[0]);
 }
 // Use the actual static server to verify canonical route paths and referenced images.
 const bad=[];for(const url of hrefs){const r=await ctx.request.get(url,{timeout:15000});if(!r.ok())bad.push([url,r.status()]);await r.dispose();}
 assert.deepEqual(bad,[],'internal link errors');
 const img=await ctx.request.get(new URL(cfg.image.path,BASE).href);assert(img.ok());assert.match(img.headers()['content-type'],/image\/webp/);
 const dim=await p.evaluate(async src=>{const im=new Image();im.src=src;await im.decode();return [im.naturalWidth,im.naturalHeight]},new URL(cfg.image.path,BASE).href);sameArr(dim,[cfg.image.width,cfg.image.height]);
 const robot=await ctx.request.get(new URL('robots.txt',BASE).href);assert(robot.ok());assert.match(await robot.text(),new RegExp('Sitemap: '+canon('sitemap.xml').replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
 const xml=await ctx.request.get(new URL('sitemap.xml',BASE).href);assert(xml.ok());const text=await xml.text();const got=await p.evaluate(s=>{let d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw new Error('XML parse error');return [...d.querySelectorAll('url')].map(x=>({loc:x.querySelector('loc').textContent,lastmod:x.querySelector('lastmod').textContent}));},text);
 sameArr(got,cfg.pages.map(x=>({loc:canon(x.path),lastmod:x.lastmod})));
 await p.goto(new URL('mobile-video-qa.html',BASE).href);assert.match(await p.locator('meta[name=robots]').getAttribute('content'),/noindex/);
 assert(!got.some(x=>x.loc.includes('mobile-video-qa')));
 assert.deepEqual(jsErr,[]);assert.deepEqual(badHTTP,[]);
 save('links',[...hrefs].sort());save('sitemap',got);console.log('PASS all',records.length,'public HTML routes; sitemap',got.length,'canonical URLs; internal URLs',hrefs.size,'; existing image',dim.join('x'),'; QA noindex; no browser errors');
 await ctx.close();
}catch(e){console.error(e);throw e}
finally{await b.close()}
})().catch(()=>process.exitCode=1);
