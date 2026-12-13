routerAdd('GET','/api/nook/products',(e)=>{
  e.response.header().set('Cache-Control','no-store');
  const rows=$app.findRecordsByFilter('nook_products','owner = {:owner}','-createdAt,-id',0,0,{owner:e.auth.id});
  return e.json(200,{items:rows.map(r=>require(__hooks+'/lib/products.js').dto(r))});
},$apis.requireAuth('nook_users'));
routerAdd('POST','/api/nook/products',(e)=>{
  let body=e.requestInfo().body;
  if(typeof body.product==='string'){try{body={...body,product:JSON.parse(body.product)};}catch{throw new BadRequestError('Thông tin sản phẩm không hợp lệ.');}}
  const files=e.request.header.get('Content-Type').startsWith('multipart/form-data')?(e.findUploadedFiles('photo')||[]):[];if(files.length>1)throw new BadRequestError('Chọn một ảnh đại diện.');
  let result;$app.runInTransaction(tx=>{result=require(__hooks+'/lib/products.js').save(tx,e.auth.id,null,body,files[0]);});
  return e.json(201,result);
},$apis.requireAuth('nook_users'));
routerAdd('PUT','/api/nook/products/{id}',(e)=>{
  let body=e.requestInfo().body;
  if(typeof body.product==='string'){try{body={...body,product:JSON.parse(body.product),revision:Number(body.revision),removePhoto:body.removePhoto==='true'};}catch{throw new BadRequestError('Thông tin sản phẩm không hợp lệ.');}}
  const files=e.request.header.get('Content-Type').startsWith('multipart/form-data')?(e.findUploadedFiles('photo')||[]):[];if(files.length>1)throw new BadRequestError('Chọn một ảnh đại diện.');
  let result;$app.runInTransaction(tx=>{result=require(__hooks+'/lib/products.js').save(tx,e.auth.id,e.request.pathValue('id'),body,files[0]);});
  return e.json(200,result);
},$apis.requireAuth('nook_users'));
routerAdd('DELETE','/api/nook/products/{id}',(e)=>{
  $app.runInTransaction(tx=>{const helper=require(__hooks+'/lib/products.js');const r=helper.owned(tx,e.auth.id,e.request.pathValue('id'));helper.checkRevision(r,e.requestInfo().body.revision);tx.delete(r);});
  return e.noContent(204);
},$apis.requireAuth('nook_users'));
