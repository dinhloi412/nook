// PocketBase converts each stored single file name into a one item list; files stay in place.
migrate(app=>{
  const collection=app.findCollectionByNameOrId('nook_products');
  collection.fields.getByName('photo').maxSelect=8;app.save(collection);
},app=>{
  for(const r of app.findRecordsByFilter('nook_products','1=1','',0,0))if(r.getStringSlice('photo').length>1)throw new Error('Không thể rollback khi sản phẩm đang có nhiều ảnh.');
  const collection=app.findCollectionByNameOrId('nook_products');collection.fields.getByName('photo').maxSelect=1;app.save(collection);
});
