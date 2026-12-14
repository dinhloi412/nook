routerAdd(
  'GET',
  '/api/nook/products/{id}/share',
  (e) => {
    require(__hooks + '/lib/product_share.js').headers(e);
    return e.json(
      200,
      require(__hooks + '/lib/product_share.js').status($app, e.auth.id, e.request.pathValue('id')),
    );
  },
  $apis.requireAuth('nook_users'),
);
routerAdd(
  'POST',
  '/api/nook/products/{id}/share',
  (e) => {
    let result;
    $app.runInTransaction((tx) => {
      result = require(__hooks + '/lib/product_share.js').enable(
        tx,
        e.auth.id,
        e.request.pathValue('id'),
      );
    });
    require(__hooks + '/lib/product_share.js').headers(e);
    return e.json(200, result);
  },
  $apis.requireAuth('nook_users'),
);
routerAdd(
  'DELETE',
  '/api/nook/products/{id}/share',
  (e) => {
    let result;
    $app.runInTransaction((tx) => {
      result = require(__hooks + '/lib/product_share.js').disable(
        tx,
        e.auth.id,
        e.request.pathValue('id'),
      );
    });
    require(__hooks + '/lib/product_share.js').headers(e);
    return e.json(200, result);
  },
  $apis.requireAuth('nook_users'),
);
routerAdd('GET', '/s/{token}', (e) => {
  const helper = require(__hooks + '/lib/product_share.js');
  helper.headers(e);
  e.response
    .header()
    .set(
      'Content-Security-Policy',
      "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
  try {
    const proto =
      e.request.header.get('X-Forwarded-Proto') === 'https' || e.request.tls ? 'https' : 'http';
    return e.html(
      200,
      helper.render($app, e.request.pathValue('token'), proto + '://' + e.request.host),
    );
  } catch (error) {
    if (error.status === 404) return e.html(404, helper.unavailable());
    throw error;
  }
});
routerAdd('GET', '/s/{token}/image', (e) => {
  const helper = require(__hooks + '/lib/product_share.js');
  helper.headers(e);
  return helper.serveImage(e, $app, e.request.pathValue('token'), '1');
});
routerAdd('GET', '/s/{token}/image/{position}', (e) => {
  const helper = require(__hooks + '/lib/product_share.js');
  helper.headers(e);
  return helper.serveImage(e, $app, e.request.pathValue('token'), e.request.pathValue('position'));
});
routerAdd('GET', '/s/{token}/thumb/{position}', (e) => {
  const helper = require(__hooks + '/lib/product_share.js');
  helper.headers(e);
  return helper.serveThumbnail(
    e,
    $app,
    e.request.pathValue('token'),
    e.request.pathValue('position'),
  );
});

routerAdd('GET', '/s/{token}/preview.jpg', (e) => {
  const helper = require(__hooks + '/lib/product_share.js');
  helper.headers(e);
  return helper.servePreview(e, $app, e.request.pathValue('token'), 'jpg');
});
routerAdd('GET', '/s/{token}/preview.png', (e) => {
  const helper = require(__hooks + '/lib/product_share.js');
  helper.headers(e);
  return helper.servePreview(e, $app, e.request.pathValue('token'), 'png');
});
