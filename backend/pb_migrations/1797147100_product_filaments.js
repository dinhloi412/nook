migrate(app=>{
  const collection=app.findCollectionByNameOrId('nook_products');
  collection.fields.add(new JSONField({name:'filaments',maxSize:65536}));app.save(collection);
  for(const r of app.findRecordsByFilter('nook_products','1=1','',0,0)){
    const id=r.getString('spoolId');
    const s=app.findRecordsByFilter('nook_spools','owner = {:owner} && externalId = {:id}','',1,0,{owner:r.getString('owner'),id})[0];
    r.set('filaments',id?[{spoolId:id,grams:null,name:s?s.getString('name'):'Cuộn nhựa đã xóa khỏi kho',material:s?s.getString('material'):r.getString('material'),color:s?s.getString('color'):'#738270',colorName:s?s.getString('colorName'):''}]:[]);
    r.set('revision',r.getInt('revision')+1);app.save(r);
  }
},app=>{
  for(const r of app.findRecordsByFilter('nook_products','1=1','',0,0)){const f=JSON.parse(r.getString('filaments')||'[]');if(Array.isArray(f)&&f.length>1)throw new Error('Không thể rollback khi sản phẩm đang dùng nhiều cuộn nhựa.');}
  const collection=app.findCollectionByNameOrId('nook_products');collection.fields.removeByName('filaments');app.save(collection);
});
