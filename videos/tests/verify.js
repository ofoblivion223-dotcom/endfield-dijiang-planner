const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm');
const top=fs.existsSync(path.join(__dirname,'../../dist/index.html'))?'../../dist':'../..';
const root=path.resolve(__dirname,top,'videos');
const {TYPES,search,count,initialCategory}=require(path.join(root,'video-directory.js'));
const payload=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8')),items=payload.videos;
const context={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'catalog.js'),'utf8'),context);assert.equal(JSON.stringify(context.window.EndfieldVideoCatalog),JSON.stringify(payload));
assert.equal(new Set(items.map(x=>x.id)).size,items.length);
assert.equal(search(items).length,items.length);
assert.ok(items.length>0);
for(const v of items){
 assert.match(v.id,/^[A-Za-z0-9_-]{11}$/);assert.ok(v.title);assert.match(v.duration,/^\d+:\d{2}(?::\d{2})?$/);
 assert.ok(v.categories.length&&v.categories.every(c=>TYPES[c]&&c!=='all'));assert.equal(v.thumbnail,'thumbnails/'+v.id+'.jpg');
 assert.ok(fs.statSync(path.join(root,v.thumbnail)).size>1000);
}
for(const c of Object.keys(TYPES))assert.equal(count(items,c),search(items,c).length);
assert.ok(search(items,'all','廃ダム').length>=2);
assert.ok(search(items,'zipline','廃ダム').length>=1);
assert.ok(search(items,'activity','北部封鎖区域').length>=1);
assert.equal(search(items,'all','相当存在しないテストワード').length,0);
const home=fs.readFileSync(path.join(root,'../index.html'),'utf8');assert.match(home,/href="videos\/"/);assert.doesNotMatch(home,/videos\/catalog\.js|homeVideoPreview|<iframe|<video[\s>]/);
assert.equal(initialCategory('?category=growth'),'growth');
assert.equal(initialCategory('?category=__proto__'),'all');
assert.equal(initialCategory('?category=unknown'),'all');
assert.equal(initialCategory(''),'all');
console.log('PASS catalog integrity, category filters, search, thumbnails and TOP links ('+items.length+' videos)');
