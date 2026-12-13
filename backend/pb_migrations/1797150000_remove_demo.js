// Retire the mode flag without deleting any inventory, products or account data.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('nook_profiles');
  collection.fields.removeByName('demo');
  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('nook_profiles');
  collection.fields.add(new BoolField({ name: 'demo' }));
  app.save(collection);
});
