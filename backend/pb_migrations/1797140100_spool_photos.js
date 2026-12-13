/// <reference path="../pb_data/types.d.ts" />
migrate(app=>{
  const collection=app.findCollectionByNameOrId('nook_spools');
  collection.fields.add(new FileField({name:'photo',maxSelect:1,maxSize:10485760,mimeTypes:['image/jpeg','image/png','image/webp'],protected:true,thumbs:['800x600f']}));
  app.save(collection);
},app=>{
  const collection=app.findCollectionByNameOrId('nook_spools');
  collection.fields.removeByName('photo');app.save(collection);
});
