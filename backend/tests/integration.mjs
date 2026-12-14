import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
let dir,child,base,token,otherToken,adminToken;
const password=randomBytes(24).toString('hex');
const empty={version:1,name:'Test owner',spools:[],activities:[]};
const spool={id:'legacy-spool-1',name:'DB Test PLA',brand:'Test',material:'PLA',color:'#336655',colorName:'Green',weight:1000,remaining:800,price:200000,location:'Box A',notes:'Integration',createdAt:new Date().toISOString()};
async function request(path,method='GET',body,auth){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:auth}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};}
before(async()=>{
  dir=await mkdtemp(join(tmpdir(),'nook-db-test-'));
  await cp(resolve('backend/pb_migrations'),join(dir,'migrations'),{recursive:true});
  await writeFile(join(dir,'migrations/1797140001_test_admin.js'),`migrate(app=>{const r=new Record(app.findCollectionByNameOrId('_superusers'));r.set('email','db-test-admin@example.test');r.setPassword(${JSON.stringify(password)});app.save(r);});`,{mode:0o600});
  await mkdir(join(dir,'public'));
  const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;await new Promise(r=>server.close(r));base=`http://127.0.0.1:${port}`;
  child=spawn(resolve('backend/bin/pocketbase'),['serve','--dev='+Boolean(process.env.NOOK_TEST_DEBUG),'--hooksWatch=false',`--http=127.0.0.1:${port}`,`--dir=${join(dir,'data')}`,`--migrationsDir=${join(dir,'migrations')}`,`--hooksDir=${resolve('backend/pb_hooks')}`,`--publicDir=${join(dir,'public')}`],{stdio:process.env.NOOK_TEST_DEBUG?'inherit':'ignore'});
  for(let i=0;i<100;i++){try{const r=await request('/api/nook/setup');if(r.status===200)return;}catch{}if(child.exitCode!==null)throw new Error('Test PocketBase process exited before ready');await new Promise(r=>setTimeout(r,100));}throw new Error('Test PocketBase did not start');
}, {timeout:20000});
after(async()=>{if(child&&child.exitCode===null){child.kill('SIGINT');await new Promise(r=>child.once('exit',r));}if(dir)await rm(dir,{recursive:true,force:true});});
test('first owner setup succeeds and registration is closed afterwards',async()=>{
  assert.equal((await request('/api/nook/setup')).data.needsSetup,true);
  assert.equal((await request('/api/nook/setup','POST',{name:'Test owner',email:'owner@example.test',password,passwordConfirm:password})).status,201);
  assert.equal((await request('/api/nook/setup')).data.needsSetup,false);
  assert.equal((await request('/api/nook/setup','POST',{name:'Intruder',email:'intruder@example.test',password,passwordConfirm:password})).status,403);
  const login=await request('/api/collections/nook_users/auth-with-password','POST',{identity:'owner@example.test',password});assert.equal(login.status,200);token=login.data.token;
  const admin=await request('/api/collections/_superusers/auth-with-password','POST',{identity:'db-test-admin@example.test',password});assert.equal(admin.status,200);adminToken=admin.data.token;
});
test('unauthenticated requests cannot access or mutate the portal',async()=>{
  assert.equal((await request('/api/nook/store')).status,401);
  assert.equal((await request('/api/nook/store','PUT',{store:empty,revision:0})).status,401);
  assert.equal((await request('/api/collections/nook_users/records','POST',{email:'anonymous@example.test',password,passwordConfirm:password})).status,403);
});
test('CRUD, usage, activity and reload persist through the real DB API',async()=>{
  let current=(await request('/api/nook/store','GET',undefined,token)).data;
  assert.deepEqual(current.store,empty);
  let r=await request('/api/nook/store','PUT',{revision:current.revision,store:{...empty,spools:[spool]}},token);assert.equal(r.status,200);assert.equal(r.data.store.spools[0].remaining,800);
  current=r.data;
  const edited={...spool,name:'Renamed PLA',remaining:550};const activity={id:'activity-1',text:'Used 250 g',at:new Date().toISOString()};
  r=await request('/api/nook/store','PUT',{revision:current.revision,store:{...empty,spools:[edited],activities:[activity]}},token);assert.equal(r.status,200);
  const loaded=(await request('/api/nook/store','GET',undefined,token)).data;assert.equal(loaded.store.spools[0].name,'Renamed PLA');assert.equal(loaded.store.spools[0].remaining,550);assert.equal(loaded.store.activities[0].text,'Used 250 g');
  const rows=await request('/api/collections/nook_spools/records','GET',undefined,token);assert.equal(rows.data.items[0].remaining,550);
  r=await request('/api/nook/store','PUT',{revision:loaded.revision,store:empty},token);assert.equal(r.status,200);assert.equal(r.data.store.spools.length,0);
});
test('stale writes and concurrent updates cannot overwrite newer data',async()=>{
  const current=(await request('/api/nook/store','GET',undefined,token)).data;
  const results=await Promise.all(['Tab A','Tab B'].map(name=>request('/api/nook/store','PUT',{revision:current.revision,store:{...empty,name}},token)));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
});
test('invalid data rolls back the entire write',async()=>{
  const current=(await request('/api/nook/store','GET',undefined,token)).data;
  const r=await request('/api/nook/store','PUT',{revision:current.revision,store:{...empty,name:'Must not apply',spools:[{...spool,remaining:1001}]}},token);
  assert.equal(r.status,400);assert.deepEqual((await request('/api/nook/store','GET',undefined,token)).data,current);
  const duplicate=await request('/api/nook/store','PUT',{revision:current.revision,store:{...empty,spools:[spool,spool]}},token);assert.equal(duplicate.status,400);
});
test('accounts are isolated and native API writes cannot bypass validation',async()=>{
  const created=await request('/api/collections/nook_users/records','POST',{email:'other@example.test',password,passwordConfirm:password},adminToken);assert.equal(created.status,200);
  const login=await request('/api/collections/nook_users/auth-with-password','POST',{identity:'other@example.test',password});otherToken=login.data.token;assert.ok(otherToken);
  const first=(await request('/api/nook/store','GET',undefined,token)).data;
  const r=await request('/api/nook/store','PUT',{revision:first.revision,store:{...first.store,spools:[spool]}},token);assert.equal(r.status,200);
  const rows=(await request('/api/collections/nook_spools/records','GET',undefined,token)).data.items;
  assert.equal((await request('/api/collections/nook_spools/records','GET',undefined,otherToken)).data.items.length,0);
  assert.equal((await request(`/api/collections/nook_spools/records/${rows[0].id}`,'GET',undefined,otherToken)).status,404);
  assert.equal((await request(`/api/collections/nook_spools/records/${rows[0].id}`,'PATCH',{remaining:1},token)).status,403);
  const other=(await request('/api/nook/store','GET',undefined,otherToken)).data;assert.equal(other.store.spools.length,0);
});
test('records and account setup survive a backend restart',async()=>{
  const before=(await request('/api/nook/store','GET',undefined,token)).data;
  const port=new URL(base).port;
  const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill('SIGINT');await stopped;
  child=spawn(resolve('backend/bin/pocketbase'),['serve','--dev='+Boolean(process.env.NOOK_TEST_DEBUG),'--hooksWatch=false',`--http=127.0.0.1:${port}`,`--dir=${join(dir,'data')}`,`--migrationsDir=${join(dir,'migrations')}`,`--hooksDir=${resolve('backend/pb_hooks')}`,`--publicDir=${join(dir,'public')}`],{stdio:process.env.NOOK_TEST_DEBUG?'inherit':'ignore'});
  let healthy=false;
  for(let i=0;i<100;i++){try{const r=await request('/api/nook/setup');if(r.status===200){assert.equal(r.data.needsSetup,false);healthy=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}
  assert.equal(healthy,true);
  const after=(await request('/api/nook/store','GET',undefined,token)).data;
  assert.deepEqual(after,before);
});
test('photos upload privately, survive edits, reject invalid files and can be removed',async()=>{
  let current=(await request('/api/nook/store','GET',undefined,token)).data;
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=','base64');
  async function upload(file,filename='photo.png',revision=current.revision){
    const form=new FormData();form.set('store',JSON.stringify(current.store));form.set('revision',String(revision));form.set('photoSpoolId',spool.id);form.set('photo',file,filename);
    const r=await fetch(base+'/api/nook/store',{method:'PUT',headers:{Authorization:token},body:form});return {status:r.status,data:await r.json()};
  }
  let r=await upload(new Blob([png],{type:'image/png'}));assert.equal(r.status,200,JSON.stringify(r.data));current=r.data;
  const photo=current.store.spools[0].photo;assert.ok(photo?.recordId);assert.ok(photo.fileName.endsWith('.png'));
  const filePath=`/api/files/nook_spools/${photo.recordId}/${photo.fileName}`;
  assert.notEqual((await fetch(base+filePath)).status,200);
  const ownerFileToken=await request('/api/files/token','POST',{},token);assert.equal(ownerFileToken.status,200);
  assert.equal((await fetch(base+filePath+'?token='+ownerFileToken.data.token)).status,200);
  const otherFileToken=await request('/api/files/token','POST',{},otherToken);
  assert.notEqual((await fetch(base+filePath+'?token='+otherFileToken.data.token)).status,200);
  const edit=await request('/api/nook/store','PUT',{revision:current.revision,store:{...current.store,name:'Photo owner'}},token);assert.equal(edit.status,200);current=edit.data;assert.deepEqual(current.store.spools[0].photo,photo);
  const invalid=await upload(new Blob(['not a real image'],{type:'image/png'}));assert.equal(invalid.status,400);
  assert.deepEqual((await request('/api/nook/store','GET',undefined,token)).data,current);
  const stale=await upload(new Blob([png],{type:'image/png'}),'stale.png',current.revision-1);assert.equal(stale.status,409);
  const forged={...current.store,spools:[{...current.store.spools[0],photo:{recordId:'aaaaaaaaaaaaaaa',fileName:photo.fileName}}]};
  assert.equal((await request('/api/nook/store','PUT',{revision:current.revision,store:forged},token)).status,400);
  const remove=new FormData();remove.set('store',JSON.stringify(current.store));remove.set('revision',String(current.revision));remove.set('photoSpoolId',spool.id);remove.set('removePhoto','true');
  const removed=await fetch(base+'/api/nook/store',{method:'PUT',headers:{Authorization:token},body:remove});const removedData=await removed.json();assert.equal(removed.status,200,JSON.stringify(removedData));current=removedData;assert.equal(current.store.spools[0].photo,null);
  assert.notEqual((await fetch(base+filePath+'?token='+ownerFileToken.data.token)).status,200);
});

test('camera JPEG files upload and produce protected thumbnails',{skip:!process.env.NOOK_TEST_PHOTOS},async()=>{
  for(const path of process.env.NOOK_TEST_PHOTOS.split('|')){
    const current=(await request('/api/nook/store','GET',undefined,token)).data;
    const bytes=await readFile(path);const form=new FormData();
    form.set('store',JSON.stringify(current.store));form.set('revision',String(current.revision));form.set('photoSpoolId',spool.id);form.set('photo',new Blob([bytes],{type:'image/jpeg'}),'camera.jpg');
    const response=await fetch(base+'/api/nook/store',{method:'PUT',headers:{Authorization:token},body:form});const result=await response.json();assert.equal(response.status,200,JSON.stringify(result));
    const photo=result.store.spools[0].photo;const fileToken=(await request('/api/files/token','POST',{},token)).data.token;
    const thumbnail=await fetch(`${base}/api/files/nook_spools/${photo.recordId}/${photo.fileName}?thumb=800x600f&token=${fileToken}`);
    assert.equal(thumbnail.status,200);assert.ok((await thumbnail.arrayBuffer()).byteLength>0);
  }
});

test('printed products persist independently, enforce ownership/revisions and protect uploaded photos', async()=>{
  const before=(await request('/api/nook/store','GET',undefined,token)).data;
  const draft={name:'Chậu cây mini',material:'PLA',spoolId:spool.id,weight:85.5,printedAt:'2026-12-13',notes:'Layer 0.2 mm'};
  assert.equal((await request('/api/nook/products')).status,401);
  assert.equal((await request('/api/nook/products','POST',{product:draft})).status,401);
  assert.equal((await request('/api/nook/products','POST',{product:{...draft,printedAt:'2026-02-31'}},token)).status,400);
  assert.equal((await request('/api/nook/products','POST',{product:{...draft,weight:-1}},token)).status,400);
  assert.equal((await request('/api/nook/products','POST',{product:{...draft,spoolId:'missing-spool'}},token)).status,400);
  assert.equal((await request('/api/nook/products','POST',{product:draft},otherToken)).status,400);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=','base64');
  const form=new FormData();form.set('product',JSON.stringify(draft));form.set('photoOrder','[0]');form.set('photos',new Blob([png],{type:'image/png'}),'product.png');
  const created=await fetch(base+'/api/nook/products',{method:'POST',headers:{Authorization:token},body:form});
  let product=await created.json();assert.equal(created.status,201,JSON.stringify(product));assert.equal(product.revision,0);assert.equal(product.photos.length,1);
  assert.equal((await request('/api/nook/products','GET',undefined,token)).data.items[0].name,draft.name);
  assert.deepEqual((await request('/api/nook/products','GET',undefined,otherToken)).data.items,[]);
  const foreignEdit=await request('/api/nook/products/'+product.id,'PUT',{product:draft,revision:0},otherToken);assert.equal(foreignEdit.status,404,JSON.stringify(foreignEdit.data));
  assert.equal((await request('/api/nook/products/'+product.id,'DELETE',{revision:0},otherToken)).status,404);
  assert.equal((await request('/api/collections/nook_products/records/'+product.id,'PATCH',{name:'Bypass'},token)).status,403);
  const filePath=`/api/files/nook_products/${product.id}/${product.photos[0].fileName}`;
  assert.notEqual((await fetch(base+filePath)).status,200);
  const ownerFileToken=(await request('/api/files/token','POST',{},token)).data.token;
  const otherFileToken=(await request('/api/files/token','POST',{},otherToken)).data.token;
  assert.equal((await fetch(base+filePath+'?token='+ownerFileToken)).status,200);
  assert.notEqual((await fetch(base+filePath+'?token='+otherFileToken)).status,200);
  const invalidPhoto=new FormData();invalidPhoto.set('product',JSON.stringify(draft));invalidPhoto.set('revision','0');invalidPhoto.set('photoOrder','[0]');invalidPhoto.set('photos',new Blob(['not an image'],{type:'image/png'}),'bad.png');
  assert.equal((await fetch(base+'/api/nook/products/'+product.id,{method:'PUT',headers:{Authorization:token},body:invalidPhoto})).status,400);
  assert.equal((await request('/api/nook/products','GET',undefined,token)).data.items[0].revision,0);
  const results=await Promise.all(['Bản A','Bản B'].map(name=>request('/api/nook/products/'+product.id,'PUT',{product:{...draft,name},revision:0},token)));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  product=results.find(r=>r.status===200).data;assert.equal(product.revision,1);assert.equal(product.photos.length,1);
  assert.equal((await request('/api/nook/products/'+product.id,'DELETE',{revision:0},token)).status,409);
  const removedPhoto=await request('/api/nook/products/'+product.id,'PUT',{product:{...draft,name:product.name},revision:product.revision,photoOrder:[]},token);
  assert.equal(removedPhoto.status,200);product=removedPhoto.data;assert.deepEqual(product.photos,[]);
  assert.notEqual((await fetch(base+filePath+'?token='+ownerFileToken)).status,200);
  const deleted=await fetch(base+'/api/nook/products/'+product.id,{method:'DELETE',headers:{Authorization:token,'Content-Type':'application/json'},body:JSON.stringify({revision:product.revision})});
  assert.equal(deleted.status,204);
  assert.deepEqual((await request('/api/nook/products','GET',undefined,token)).data.items,[]);
  assert.deepEqual((await request('/api/nook/store','GET',undefined,token)).data,before);
});

test('a product keeps an ordered photo gallery with a cover, limits and private files',async()=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=','base64');
  const draft={name:'Gallery model',material:'PLA',filaments:[],weight:0,printedAt:'2026-12-13',notes:''};
  const send=async(url,method,order,names,extra={},bytes=png)=>{
    const form=new FormData();form.set('product',JSON.stringify(draft));
    if(order!==undefined)form.set('photoOrder',JSON.stringify(order));
    for(const [key,value] of Object.entries(extra))form.set(key,String(value));
    for(const name of names)form.append('photos',new Blob([bytes],{type:'image/png'}),name);
    const r=await fetch(base+url,{method,headers:{Authorization:token},body:form});return {status:r.status,data:await r.json()};
  };
  const names=list=>list.map(p=>p.fileName.split('_')[0]);
  const created=await send('/api/nook/products','POST',[1,0],['alpha.png','beta.png']);
  assert.equal(created.status,201,JSON.stringify(created.data));
  let product=created.data;assert.deepEqual(names(product.photos),['beta','alpha']);
  const url='/api/nook/products/'+product.id;
  const [beta,alpha]=product.photos.map(p=>p.fileName);
  const fileToken=(await request('/api/files/token','POST',{},token)).data.token;
  const fileStatus=async name=>(await fetch(base+`/api/files/nook_products/${product.id}/${name}?token=${fileToken}`)).status;
  assert.equal(await fileStatus(alpha),200);assert.equal(await fileStatus(beta),200);

  const reordered=await send(url,'PUT',[alpha,0],['gamma.png'],{revision:product.revision});
  assert.equal(reordered.status,200,JSON.stringify(reordered.data));product=reordered.data;
  assert.deepEqual(names(product.photos),['alpha','gamma']);assert.equal(product.photos[0].fileName,alpha);
  assert.notEqual(await fileStatus(beta),200);assert.equal(await fileStatus(alpha),200);

  const kept=await request(url,'PUT',{product:draft,revision:product.revision},token);
  assert.equal(kept.status,200);assert.deepEqual(kept.data.photos,product.photos);product=kept.data;

  for(const [order,files] of [
    [['someone-else.png'],[]],[[alpha,alpha],[]],[[1],['x.png']],[[0],[]],[[alpha],['unused.png']],
    [undefined,['unordered.png']],[{},[]],
    [[0,1,2,3,4,5,6,7,8],Array.from({length:9},(_,i)=>`n${i}.png`)],
  ]){
    const rejected=await send(url,'PUT',order,files,{revision:product.revision});
    assert.equal(rejected.status,400,JSON.stringify([order,rejected.data]));
  }
  for(const legacy of [{removePhoto:true}]){
    const rejected=await send(url,'PUT',undefined,[],{revision:product.revision,...legacy});
    assert.equal(rejected.status,409,JSON.stringify(rejected.data));
  }
  const legacyForm=new FormData();legacyForm.set('product',JSON.stringify(draft));legacyForm.set('revision',String(product.revision));legacyForm.set('photo',new Blob([png],{type:'image/png'}),'old-tab.png');
  assert.equal((await fetch(base+url,{method:'PUT',headers:{Authorization:token},body:legacyForm})).status,409);
  assert.deepEqual((await request('/api/nook/products','GET',undefined,token)).data.items[0].photos,product.photos);

  const big=Buffer.concat([png,Buffer.alloc(9*1024*1024)]);
  const large=await send(url,'PUT',[0,1,2,3],['one.png','two.png','three.png','four.png'],{revision:product.revision},big);
  assert.equal(large.status,200,JSON.stringify(large.data));product=large.data;assert.equal(product.photos.length,4);

  const cleared=await send(url,'PUT',[],[],{revision:product.revision});
  assert.equal(cleared.status,200,JSON.stringify(cleared.data));assert.deepEqual(cleared.data.photos,[]);
  assert.equal((await fetch(base+url,{method:'DELETE',headers:{Authorization:token,'Content-Type':'application/json'},body:JSON.stringify({revision:cleared.data.revision})})).status,204);
});

test('a product combines owned spools, keeps historical snapshots and never consumes inventory',async()=>{
  const original=(await request('/api/nook/store','GET',undefined,token)).data;
  const second={...spool,id:'product-second-spool',name:'Red PETG',material:'PETG',color:'#aa2233',colorName:'Đỏ'};
  const stocked=await request('/api/nook/store','PUT',{revision:original.revision,store:{...original.store,spools:[...original.store.spools,second]}},token);assert.equal(stocked.status,200);
  const baseline=stocked.data;
  const draft={name:'Multi-color model',material:'Chưa xác định',filaments:[{spoolId:spool.id,grams:70,name:'Forged name'},{spoolId:second.id,grams:15.5}],weight:80,printedAt:'2026-12-13',notes:'Support weight is separate from finished weight'};
  const created=await request('/api/nook/products','POST',{product:draft},token);assert.equal(created.status,201,JSON.stringify(created.data));
  let product=created.data;assert.equal(product.filaments.length,2);assert.equal(product.material,'Kết hợp');assert.equal(product.spoolId,'');
  assert.equal(product.filaments[0].name,baseline.store.spools[0].name);assert.equal(product.filaments[1].material,'PETG');
  assert.deepEqual(product.filaments.map(f=>f.grams),[70,15.5]);
  for(const filaments of [[{spoolId:spool.id,grams:0}],[{spoolId:spool.id,grams:-1}],[{spoolId:spool.id,grams:1},{spoolId:spool.id,grams:2}],[{spoolId:'not-owned',grams:1}]]){
    assert.equal((await request('/api/nook/products','POST',{product:{...draft,filaments}},token)).status,400);
  }
  const {filaments,...legacyDraft}=draft;
  assert.equal((await request('/api/nook/products/'+product.id,'PUT',{product:{...legacyDraft,spoolId:''},revision:product.revision},token)).status,409);
  assert.deepEqual((await request('/api/nook/store','GET',undefined,token)).data,baseline);
  const deletedSpool=await request('/api/nook/store','PUT',{revision:baseline.revision,store:{...baseline.store,spools:baseline.store.spools.filter(s=>s.id!==second.id)}},token);assert.equal(deletedSpool.status,200);
  const edited=await request('/api/nook/products/'+product.id,'PUT',{revision:product.revision,product:{...draft,filaments:[{spoolId:spool.id,grams:null},{spoolId:second.id,grams:20}]}},token);assert.equal(edited.status,200,JSON.stringify(edited.data));
  product=edited.data;assert.equal(product.filaments[1].name,second.name);assert.equal(product.filaments[0].grams,null);
  assert.equal((await request('/api/nook/products','POST',{product:draft},token)).status,400);
  assert.deepEqual((await request('/api/nook/store','GET',undefined,token)).data,deletedSpool.data);
  const removed=await fetch(base+'/api/nook/products/'+product.id,{method:'DELETE',headers:{Authorization:token,'Content-Type':'application/json'},body:JSON.stringify({revision:product.revision})});assert.equal(removed.status,204);
});

test('multi-spool migration preserves legacy product names, photos and unknown per-spool weight',async()=>{
  const isolated=join(dir,'legacy-migration');await mkdir(join(isolated,'migrations'),{recursive:true});
  for(const name of ['1797140000_nook.js','1797140100_spool_photos.js','1797147000_printed_products.js','1797147100_product_filaments.js','1797150000_remove_demo.js','1797151000_product_gallery.js'])await cp(resolve('backend/pb_migrations',name),join(isolated,'migrations',name));
  const photoPath=join(isolated,'legacy.png');await writeFile(photoPath,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=','base64'));
  await writeFile(join(isolated,'migrations/1797147050_seed_legacy.js'),`migrate(app=>{
    const owner=new Record(app.findCollectionByNameOrId('nook_users'));owner.set('email','legacy@example.test');owner.setPassword(${JSON.stringify(password)});app.save(owner);
    const profile=new Record(app.findCollectionByNameOrId('nook_profiles'));profile.set('owner',owner.id);profile.set('displayName','Existing owner');profile.set('demo',true);profile.set('revision',4);app.save(profile);
    const spool=new Record(app.findCollectionByNameOrId('nook_spools'));spool.set('owner',owner.id);spool.set('externalId','legacy-spool');spool.set('name','Original white PLA');spool.set('material','PLA');spool.set('color','#ffffff');spool.set('colorName','White');app.save(spool);
    const product=new Record(app.findCollectionByNameOrId('nook_products'));for(const [key,value] of Object.entries({owner:owner.id,name:'Legacy model',material:'PLA',spoolId:'legacy-spool',notes:'Keep this note',weight:25,printedAt:'2026-12-13',createdAt:'2026-12-13T00:00:00Z',revision:4}))product.set(key,value);product.set('photo',$filesystem.fileFromPath(${JSON.stringify(photoPath)}));app.save(product);
    const unlinked=new Record(app.findCollectionByNameOrId('nook_products'));for(const [key,value] of Object.entries({owner:owner.id,name:'Unlinked model',material:'PETG',spoolId:'',notes:'Unknown materials',weight:0,printedAt:'2026-12-13',createdAt:'2026-12-13T00:00:00Z',revision:0}))unlinked.set(key,value);app.save(unlinked);
  });`,{mode:0o600});
  await writeFile(join(isolated,'migrations/1797147200_verify_legacy.js'),`migrate(app=>{
    const r=app.findRecordsByFilter('nook_products','name = \"Legacy model\"','',1,0)[0];const f=JSON.parse(r.getString('filaments'));
    if(r.getString('name')!=='Legacy model'||r.getString('notes')!=='Keep this note'||r.getFloat('weight')!==25||!r.getString('photo')||r.getInt('revision')!==5||f.length!==1||f[0].name!=='Original white PLA'||f[0].grams!==null)throw new Error('Legacy product did not migrate safely');
    const unlinked=app.findRecordsByFilter('nook_products','name = \"Unlinked model\"','',1,0)[0];if(JSON.parse(unlinked.getString('filaments')).length!==0||unlinked.getString('notes')!=='Unknown materials')throw new Error('Unlinked product did not migrate safely');
  });`);
  await writeFile(join(isolated,'migrations/1797150100_verify_retired_mode.js'),`migrate(app=>{
    const collection=app.findCollectionByNameOrId('nook_profiles');if(collection.fields.getByName('demo'))throw new Error('Retired mode still exists');
    const p=app.findRecordsByFilter('nook_profiles','displayName = "Existing owner"','',1,0)[0];if(!p||p.getInt('revision')!==4)throw new Error('Profile changed');
    if(app.findRecordsByFilter('nook_spools','externalId = "legacy-spool"','',1,0).length!==1)throw new Error('Inventory changed');
  });`);
  await writeFile(join(isolated,'migrations/1797151100_verify_gallery.js'),`migrate(app=>{
    const r=app.findRecordsByFilter('nook_products','name = "Legacy model"','',1,0)[0];const photos=r.getStringSlice('photo');
    if(photos.length!==1||!photos[0].startsWith('legacy'))throw new Error('Legacy photo did not become a gallery');
    const fs=app.newFilesystem();try{if(!fs.exists(r.baseFilesPath()+'/'+photos[0]))throw new Error('Legacy photo file is missing');}finally{fs.close();}
    if(app.findRecordsByFilter('nook_products','name = "Unlinked model"','',1,0)[0].getStringSlice('photo').length!==0)throw new Error('Photo appeared from nowhere');
    if(app.findCollectionByNameOrId('nook_products').fields.getByName('photo').maxSelect!==8)throw new Error('Gallery limit is wrong');
  });`);
  execFileSync(resolve('backend/bin/pocketbase'),['migrate','up',`--dir=${join(isolated,'data')}`,`--migrationsDir=${join(isolated,'migrations')}`,`--hooksDir=${resolve('backend/pb_hooks')}`],{stdio:'pipe',timeout:15000});
});

test('product sharing publishes a neutral preview with scoped photos, owner controls and revocable links',async()=>{
  const before=(await request('/api/nook/store','GET',undefined,token)).data;
  const source='https://makerworld.com/en/models/3498348-test#profileId-3996176';
  const draft={name:'Ornament <script>alert(1)</script>',material:'PLA',filaments:[{spoolId:spool.id,grams:17}],weight:12.5,printedAt:'2026-12-13',notes:'PRIVATE_NOTE owner@example.test '+source};
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=','base64');
  const form=new FormData();form.set('product',JSON.stringify(draft));form.set('photoOrder','[0,1]');form.set('photos',new Blob([png],{type:'image/png'}),'private-cover.png');form.append('photos',new Blob([png],{type:'image/png'}),'private-second.png');
  const created=await fetch(base+'/api/nook/products',{method:'POST',headers:{Authorization:token},body:form});
  const product=await created.json();assert.equal(created.status,201,JSON.stringify(product));
  const endpoint='/api/nook/products/'+product.id+'/share';
  assert.equal((await request(endpoint)).status,401);
  assert.equal((await request(endpoint,'POST')).status,401);
  for(const method of ['GET','POST','DELETE'])assert.equal((await request(endpoint,method,undefined,otherToken)).status,404);
  assert.deepEqual((await request(endpoint,'GET',undefined,token)).data,{path:null});
  const enabled=await request(endpoint,'POST',undefined,token);assert.equal(enabled.status,200,JSON.stringify(enabled.data));
  const path=enabled.data.path;assert.match(path,/^\/s\/[a-zA-Z0-9]{40}$/);
  assert.equal((await request(endpoint,'POST',undefined,token)).data.path,path);
  assert.equal((await request('/api/collections/nook_product_shares/records','GET',undefined,token)).status,403);
  const preview=await fetch(base+path);const html=await preview.text();assert.equal(preview.status,200,html);
  assert.match(preview.headers.get('content-type'),/text\/html/);assert.equal(preview.headers.get('cache-control'),'no-store');
  assert.ok(html.includes('12,5 g'));assert.match(html,/og:title/);assert.match(html,/og:image/);assert.ok(html.includes(base+path+'/preview.png?v=2'));assert.ok(html.includes('og:image:width'));assert.ok(html.includes('content="1200"'));
  assert.ok(html.includes('Ornament &lt;script&gt;alert(1)&lt;/script&gt;'));assert.ok(!html.includes(source));assert.ok(!html.includes('Mẫu thiết kế'));assert.ok(!html.includes('makerworld.com'));
  for(const privateValue of ['<script>','PRIVATE_NOTE','owner@example.test',spool.id,product.id,'Nook','nook','authorization','pb_auth'])assert.ok(!html.includes(privateValue),privateValue);
  assert.ok(!html.includes('private_'),'original file names stay private');
  for(const part of ['/image/2','/thumb/1','/thumb/2','href="#anh-2"','id="anh-2"'])assert.ok(html.includes(part),part);
  const second=await fetch(base+path+'/image/2');assert.equal(second.status,200);assert.match(second.headers.get('content-type'),/image\/png/);assert.equal(second.headers.get('cache-control'),'no-store');
  const thumb=await fetch(base+path+'/thumb/2');assert.equal(thumb.status,200);assert.match(thumb.headers.get('content-type'),/image\/png/);
  for(const missingPhoto of ['/image/3','/image/0','/thumb/9','/image/x'])assert.equal((await fetch(base+path+missingPhoto)).status,404,missingPhoto);
  const image=await fetch(base+path+'/image');assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/png/);
  assert.equal(image.headers.get('cache-control'),'no-store');assert.deepEqual(Buffer.from(await image.arrayBuffer()),png);
  const previewImage=await fetch(base+path+'/preview.png?v=2');assert.equal(previewImage.status,200);assert.match(previewImage.headers.get('content-type'),/image\/png/);
  const previewBytes=Buffer.from(await previewImage.arrayBuffer());assert.equal(previewBytes.readUInt32BE(16),1200);assert.equal(previewBytes.readUInt32BE(20),630);assert.equal(previewImage.headers.get('cache-control'),'no-store');
  const headPreview=await fetch(base+path+'/preview.png',{method:'HEAD'});assert.equal(headPreview.status,200);assert.match(headPreview.headers.get('content-type'),/image\/png/);
  assert.equal((await fetch(base+path+'/preview.jpg')).status,404);
  assert.notEqual((await fetch(base+`/api/files/nook_products/${product.id}/${product.photos[0].fileName}`)).status,200);
  const missing=await fetch(base+'/s/'+'x'.repeat(40));assert.equal(missing.status,404);assert.match(await missing.text(),/Liên kết không còn khả dụng/);
  const forwarded=await fetch(base+path,{headers:{'X-Forwarded-Proto':'https'}});const forwardedHTML=await forwarded.text();assert.ok(forwardedHTML.includes(base.replace('http:','https:')+path),forwardedHTML.match(/og:url[^>]+/)?.[0]||forwardedHTML);
  assert.deepEqual((await request(endpoint,'DELETE',undefined,token)).data,{path:null});
  assert.equal((await fetch(base+path)).status,404);assert.equal((await fetch(base+path+'/image')).status,404);assert.equal((await fetch(base+path+'/preview.png')).status,404);
  assert.equal((await fetch(base+path+'/image/2')).status,404);assert.equal((await fetch(base+path+'/thumb/2')).status,404);
  const next=(await request(endpoint,'POST',undefined,token)).data.path;assert.notEqual(next,path);assert.equal((await fetch(base+next)).status,200);
  const current=(await request('/api/nook/products','GET',undefined,token)).data.items.find(p=>p.id===product.id);assert.equal(current.revision,product.revision);assert.equal(current.notes,draft.notes);
  const edited=await request('/api/nook/products/'+product.id,'PUT',{revision:product.revision,product:{...draft,name:'Updated ornament',material:'Chưa xác định',filaments:[],weight:0},photoOrder:[]},token);assert.equal(edited.status,200);
  const updatedHTML=await (await fetch(base+next)).text();assert.ok(updatedHTML.includes('Updated ornament'));assert.ok(!updatedHTML.includes('og:image'));assert.ok(!updatedHTML.includes('Chưa xác định'));assert.equal((await fetch(base+next+'/image')).status,404);assert.equal((await fetch(base+next+'/preview.png')).status,404);
  const removed=await fetch(base+'/api/nook/products/'+product.id,{method:'DELETE',headers:{Authorization:token,'Content-Type':'application/json'},body:JSON.stringify({revision:edited.data.revision})});assert.equal(removed.status,204);
  assert.equal((await fetch(base+next)).status,404);assert.equal((await fetch(base+next+'/image')).status,404);assert.equal((await fetch(base+next+'/preview.png')).status,404);
  assert.deepEqual((await request('/api/nook/store','GET',undefined,token)).data,before);
});

test('retired demo mode is absent from the API and profile schema, while older backups still import',async()=>{
  const schema=await request('/api/collections/nook_profiles','GET',undefined,adminToken);
  assert.equal(schema.status,200);assert.ok(!schema.data.fields.some(field=>field.name==='demo'));
  const before=(await request('/api/nook/store','GET',undefined,token)).data;
  assert.ok(!('demo' in before.store));
  const saved=await request('/api/nook/store','PUT',{revision:before.revision,store:{...before.store,demo:true}},token);
  assert.equal(saved.status,200);assert.ok(!('demo' in saved.data.store));assert.deepEqual(saved.data.store,before.store);
});
