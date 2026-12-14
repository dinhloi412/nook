// Eight photos of 10 MB each, plus the product fields.
const PRODUCT_BODY_LIMIT = 85 * 1024 * 1024;
routerAdd(
  'GET',
  '/api/nook/products',
  (e) => {
    e.response.header().set('Cache-Control', 'no-store');
    const rows = $app.findRecordsByFilter(
      'nook_products',
      'owner = {:owner}',
      '-createdAt,-id',
      0,
      0,
      { owner: e.auth.id },
    );
    return e.json(200, { items: rows.map((r) => require(__hooks + '/lib/products.js').dto(r)) });
  },
  $apis.requireAuth('nook_users'),
);
routerAdd(
  'POST',
  '/api/nook/products',
  (e) => {
    const { body, files } = require(__hooks + '/lib/product_request.js').read(e, false);
    let result;
    $app.runInTransaction((tx) => {
      result = require(__hooks + '/lib/products.js').save(tx, e.auth.id, null, body, files);
    });
    return e.json(201, result);
  },
  $apis.requireAuth('nook_users'),
  $apis.bodyLimit(PRODUCT_BODY_LIMIT),
);
routerAdd(
  'PUT',
  '/api/nook/products/{id}',
  (e) => {
    const { body, files } = require(__hooks + '/lib/product_request.js').read(e, true);
    let result;
    $app.runInTransaction((tx) => {
      result = require(__hooks + '/lib/products.js').save(
        tx,
        e.auth.id,
        e.request.pathValue('id'),
        body,
        files,
      );
    });
    return e.json(200, result);
  },
  $apis.requireAuth('nook_users'),
  $apis.bodyLimit(PRODUCT_BODY_LIMIT),
);
routerAdd(
  'DELETE',
  '/api/nook/products/{id}',
  (e) => {
    $app.runInTransaction((tx) => {
      const helper = require(__hooks + '/lib/products.js');
      const r = helper.owned(tx, e.auth.id, e.request.pathValue('id'));
      helper.checkRevision(r, e.requestInfo().body.revision);
      tx.delete(r);
    });
    return e.noContent(204);
  },
  $apis.requireAuth('nook_users'),
);
