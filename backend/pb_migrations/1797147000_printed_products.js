migrate(app=>{
  app.save(new Collection({name:'nook_products',type:'base',
    listRule:'owner = @request.auth.id',viewRule:'owner = @request.auth.id',createRule:null,updateRule:null,deleteRule:null,
    fields:[
      {name:'owner',type:'relation',collectionId:app.findCollectionByNameOrId('nook_users').id,required:true,maxSelect:1,cascadeDelete:true},
      {name:'name',type:'text',required:true,max:80},{name:'material',type:'text',required:true,max:80},
      {name:'spoolId',type:'text',max:100},{name:'notes',type:'text',max:1000},
      {name:'printedAt',type:'text',required:true,max:10},{name:'createdAt',type:'text',required:true,max:40},
      {name:'weight',type:'number',min:0,max:10000000},{name:'revision',type:'number',min:0,onlyInt:true},
      {name:'photo',type:'file',maxSelect:1,maxSize:10485760,mimeTypes:['image/jpeg','image/png','image/webp'],protected:true,thumbs:['800x600f']}
    ],indexes:['CREATE INDEX idx_nook_products_owner ON nook_products (owner)']}));
},app=>app.delete(app.findCollectionByNameOrId('nook_products')));
