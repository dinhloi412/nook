migrate(app=>{
  app.save(new Collection({name:'nook_product_shares',type:'base',listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,
    fields:[
      {name:'owner',type:'relation',collectionId:app.findCollectionByNameOrId('nook_users').id,required:true,maxSelect:1,cascadeDelete:true},
      {name:'product',type:'relation',collectionId:app.findCollectionByNameOrId('nook_products').id,required:true,maxSelect:1,cascadeDelete:true},
      {name:'token',type:'text',required:true,min:40,max:40}
    ],indexes:['CREATE UNIQUE INDEX idx_nook_product_share_product ON nook_product_shares (product)','CREATE UNIQUE INDEX idx_nook_product_share_token ON nook_product_shares (token)']}));
},app=>app.delete(app.findCollectionByNameOrId('nook_product_shares')));
