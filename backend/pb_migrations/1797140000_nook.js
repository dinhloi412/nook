/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const users = new Collection({
    name: 'nook_users', type: 'auth',
    listRule: 'id = @request.auth.id', viewRule: 'id = @request.auth.id',
    createRule: null, updateRule: null, deleteRule: null, manageRule: null,
    passwordAuth: { enabled: true, identityFields: ['email'] },
  });
  app.save(users);
  const owner = () => ({ name: 'owner', type: 'relation', required: true, maxSelect: 1, collectionId: users.id, cascadeDelete: true });
  const rules = { listRule: 'owner = @request.auth.id', viewRule: 'owner = @request.auth.id', createRule: null, updateRule: null, deleteRule: null };
  app.save(new Collection({name:'nook_profiles',type:'base',...rules,fields:[owner(),{name:'displayName',type:'text',required:true,max:40},{name:'demo',type:'bool'},{name:'revision',type:'number',min:0,onlyInt:true}],indexes:['CREATE UNIQUE INDEX idx_nook_profile_owner ON nook_profiles (owner)']}));
  app.save(new Collection({name:'nook_spools',type:'base',...rules,fields:[owner(),
    ...['externalId','name','brand','material','color','colorName','location','notes','createdAt'].map(name=>({name,type:'text',max:name==='notes'?500: name==='externalId'?100: name==='location'?100:80})),
    ...['weight','remaining','price','position'].map(name=>({name,type:'number',min:0})),
  ],indexes:['CREATE UNIQUE INDEX idx_nook_spool_owner_external ON nook_spools (owner, externalId)']}));
  app.save(new Collection({name:'nook_activities',type:'base',...rules,fields:[owner(),{name:'externalId',type:'text',required:true,max:100},{name:'text',type:'text',required:true,max:500},{name:'at',type:'text',required:true,max:80},{name:'position',type:'number',min:0}],indexes:['CREATE UNIQUE INDEX idx_nook_activity_owner_external ON nook_activities (owner, externalId)']}));
}, (app) => {
  for (const name of ['nook_activities','nook_spools','nook_profiles','nook_users']) app.delete(app.findCollectionByNameOrId(name));
});
