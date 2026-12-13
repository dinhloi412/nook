function escapeHTML(value) {
  return String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
function formatWeight(value) {
  const parts = String(value).split('.');
  return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (parts[1] ? ',' + parts[1] : '');
}
function owned(app, owner, id) {
  return require(__hooks + '/lib/products.js').owned(app, owner, id);
}
function find(app, id) {
  return (
    app.findRecordsByFilter('nook_product_shares', 'product = {:id}', '', 1, 0, { id })[0] || null
  );
}
function status(app, owner, id) {
  owned(app, owner, id);
  const row = find(app, id);
  return { path: row ? '/s/' + row.getString('token') : null };
}
function enable(app, owner, id) {
  owned(app, owner, id);
  let row = find(app, id);
  if (!row) {
    row = new Record(app.findCollectionByNameOrId('nook_product_shares'));
    row.set('owner', owner);
    row.set('product', id);
    row.set('token', $security.randomString(40));
    app.save(row);
  }
  return status(app, owner, id);
}
function disable(app, owner, id) {
  owned(app, owner, id);
  const row = find(app, id);
  if (row) app.delete(row);
  return { path: null };
}
function resolve(app, token) {
  if (!/^[a-zA-Z0-9]{40}$/.test(token)) throw new NotFoundError();
  const share = app.findRecordsByFilter('nook_product_shares', 'token = {:token}', '', 1, 0, {
    token,
  })[0];
  if (!share) throw new NotFoundError();
  const record = app.findRecordById('nook_products', share.getString('product'));
  if (record.getString('owner') !== share.getString('owner')) throw new NotFoundError();
  return record;
}
const PREVIEW_WIDTH = 1200;
const PREVIEW_HEIGHT = 630;
const PREVIEW_VERSION = '2';
function previewFormat(record) {
  const jpeg = /\.jpe?g$/i.test(record.getString('photo'));
  return { extension: jpeg ? 'jpg' : 'png', mime: jpeg ? 'image/jpeg' : 'image/png' };
}
function servePreview(event, app, token, extension) {
  const record = resolve(app, token);
  const photo = record.getString('photo');
  if (!photo || previewFormat(record).extension !== extension) throw new NotFoundError();
  const fs = app.newFilesystem();
  try {
    const original = record.baseFilesPath() + '/' + photo;
    const thumbnail =
      record.baseFilesPath() +
      '/thumbs/' +
      photo +
      '/share-' +
      PREVIEW_VERSION +
      '-' +
      PREVIEW_WIDTH +
      'x' +
      PREVIEW_HEIGHT +
      '.' +
      extension;
    if (!fs.exists(thumbnail))
      fs.createThumb(original, thumbnail, PREVIEW_WIDTH + 'x' + PREVIEW_HEIGHT);
    return fs.serve(event.response, event.request, thumbnail, 'preview.' + extension);
  } finally {
    fs.close();
  }
}
function render(app, token, base) {
  const record = resolve(app, token);
  const product = require(__hooks + '/lib/products.js').dto(record);
  const materials = [
    ...new Set(
      (product.filaments.length
        ? product.filaments.map((f) => f.material)
        : [product.material]
      ).filter((m) => m && m !== 'Chưa xác định'),
    ),
  ];
  const colors = [];
  for (const f of product.filaments)
    if (
      /^#[0-9a-f]{6}$/i.test(f.color) &&
      !colors.some((c) => c.color === f.color && c.name === f.colorName)
    )
      colors.push({ color: f.color, name: f.colorName });
  const image = '/s/' + token + '/image';
  const canonical = base + '/s/' + token + '?preview=' + PREVIEW_VERSION;
  const preview =
    base + '/s/' + token + '/preview.' + previewFormat(record).extension + '?v=' + PREVIEW_VERSION;
  const description = [
    'Thành phẩm in 3D',
    materials.join(' + '),
    product.weight > 0 ? formatWeight(product.weight) + ' g' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const values = {
    TITLE: escapeHTML(product.name),
    DESCRIPTION: escapeHTML(description),
    URL: escapeHTML(canonical),
    OG_IMAGE: product.photo
      ? [
          '<meta property="og:image" content="' + escapeHTML(preview) + '">',
          ...(base.startsWith('https://')
            ? ['<meta property="og:image:secure_url" content="' + escapeHTML(preview) + '">']
            : []),
          '<meta property="og:image:type" content="' + previewFormat(record).mime + '">',
          '<meta property="og:image:width" content="' + PREVIEW_WIDTH + '">',
          '<meta property="og:image:height" content="' + PREVIEW_HEIGHT + '">',
          '<meta property="og:image:alt" content="' + escapeHTML(product.name) + '">',
          '<meta name="twitter:image" content="' + escapeHTML(preview) + '">',
          '<meta name="twitter:image:alt" content="' + escapeHTML(product.name) + '">',
          '<link rel="image_src" href="' + escapeHTML(preview) + '">',
        ].join('')
      : '',
    IMAGE: product.photo
      ? '<a class="photo" href="' +
        image +
        '" target="_blank" rel="noopener noreferrer" aria-label="Mở ảnh gốc"><img src="' +
        image +
        '" alt="' +
        escapeHTML(product.name) +
        '" decoding="async"></a>'
      : '<div class="photo missing">Chưa có ảnh thành phẩm.</div>',
    MATERIALS: materials.map((m) => '<span class="tag">' + escapeHTML(m) + '</span>').join(''),
    COLORS: colors.length
      ? '<section class="colors" aria-label="Màu sắc">' +
        colors
          .map(
            (c) =>
              '<span><i style="background:' +
              c.color +
              '" aria-hidden="true"></i>' +
              escapeHTML(c.name || c.color) +
              '</span>',
          )
          .join('') +
        '</section>'
      : '',
    DETAILS:
      '<dl>' +
      (product.weight > 0
        ? '<div><dt>Khối lượng thành phẩm</dt><dd>' +
          escapeHTML(formatWeight(product.weight)) +
          ' g</dd></div>'
        : '') +
      '<div><dt>Ngày in</dt><dd>' +
      escapeHTML(product.printedAt.split('-').reverse().join('/')) +
      '</dd></div></dl>',
  };
  const template = toString($os.readFile(__hooks + '/templates/product-preview.html'));
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => values[key] || '');
}
function headers(e) {
  e.response.header().set('Cache-Control', 'no-store');
  e.response.header().set('Referrer-Policy', 'no-referrer');
  e.response.header().set('X-Robots-Tag', 'noindex, nofollow');
  e.response.header().set('X-Content-Type-Options', 'nosniff');
}
function unavailable() {
  return '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Liên kết không khả dụng</title><body style="font-family:system-ui;background:#fafaf8;color:#252a28;margin:0"><main style="max-width:560px;margin:15vh auto;padding:24px"><h1>Liên kết không còn khả dụng</h1><p>Sản phẩm có thể đã được gỡ hoặc người chia sẻ đã tắt liên kết.</p></main></body></html>';
}
module.exports = { status, enable, disable, resolve, render, servePreview, headers, unavailable };
