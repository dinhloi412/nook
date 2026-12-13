import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
let dir,child,base,token,otherToken,adminToken;
const password=randomBytes(24).toString('hex');
const empty={version:1,name:'Test owner',demo:false,spools:[],activities:[]};
const spool={id:'legacy-spool-1',name:'DB Test PLA',brand:'Test',material:'PLA',color:'#336655',colorName:'Green',weight:1000,remaining:800,price:200000,location:'Box A',notes:'Integration',createdAt:new Date().toISOString()};
async function request(path,method='GET',body,auth){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:auth}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};}
before(async()=>{
  dir=await mkdtemp(join(tmpdir(),'nook-db-test-'));
  await cp(resolve('backend/pb_migrations'),join(dir,'migrations'),{recursive:true});
  await writeFile(join(dir,'migrations/1797140001_test_admin.js'),`migrate(app=>{const r=new Record(app.findCollectionByNameOrId('_superusers'));r.set('email','db-test-admin@example.test');r.setPassword(${JSON.stringify(password)});app.save(r);});`,{mode:0o600});
  await mkdir(join(dir,'public'));
  const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;await new Promise(r=>server.close(r));base=`http://127.0.0.1:${port}`;
  child=spawn(resolve('backend/bin/pocketbase'),['serve','--hooksWatch=false',`--http=127.0.0.1:${port}`,`--dir=${join(dir,'data')}`,`--migrationsDir=${join(dir,'migrations')}`,`--hooksDir=${resolve('backend/pb_hooks')}`,`--publicDir=${join(dir,'public')}`],{stdio:'ignore'});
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
  child=spawn(resolve('backend/bin/pocketbase'),['serve','--hooksWatch=false',`--http=127.0.0.1:${port}`,`--dir=${join(dir,'data')}`,`--migrationsDir=${join(dir,'migrations')}`,`--hooksDir=${resolve('backend/pb_hooks')}`,`--publicDir=${join(dir,'public')}`],{stdio:'ignore'});
  let healthy=false;
  for(let i=0;i<100;i++){try{const r=await request('/api/nook/setup');if(r.status===200){assert.equal(r.data.needsSetup,false);healthy=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}
  assert.equal(healthy,true);
  const after=(await request('/api/nook/store','GET',undefined,token)).data;
  assert.deepEqual(after,before);
});
test('photos upload privately, survive edits, reject invalid files and can be removed',async()=>{
  let current=(await request('/api/nook/store','GET',undefined,token)).data;
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZkAAAAASUVORK5CYII=','base64');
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
