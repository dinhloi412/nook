/// <reference path="../pb_data/types.d.ts" />
routerAdd('GET', '/api/nook/setup', (e) =>
  e.json(200, { needsSetup: $app.countRecords('nook_users') === 0 }),
);
routerAdd('POST', '/api/nook/setup', (e) => {
  const body = e.requestInfo().body;
  if (
    typeof body.email !== 'string' ||
    typeof body.password !== 'string' ||
    body.password.length < 12 ||
    body.password.length > 128 ||
    body.password !== body.passwordConfirm ||
    typeof body.name !== 'string' ||
    !body.name.trim() ||
    body.name.length > 40
  )
    throw new BadRequestError(
      'Nhập email, tên và mật khẩu từ 12 đến 128 ký tự; xác nhận mật khẩu phải khớp.',
    );
  $app.runInTransaction((tx) => {
    if (tx.countRecords('nook_users') !== 0)
      throw new ForbiddenError('Portal đã có chủ tài khoản. Vui lòng đăng nhập.');
    const user = new Record(tx.findCollectionByNameOrId('nook_users'));
    user.set('email', body.email.trim());
    user.setPassword(body.password);
    tx.save(user);
    require(__hooks + '/lib/nook.js').write(
      tx,
      user.id,
      { version: 1, name: body.name.trim(), spools: [], activities: [] },
      0,
    );
  });
  return e.json(201, { success: true });
});
routerAdd(
  'GET',
  '/api/nook/store',
  (e) => {
    let result;
    $app.runInTransaction((tx) => {
      result = require(__hooks + '/lib/nook.js').read(tx, e.auth.id);
    });
    return e.json(200, result);
  },
  $apis.requireAuth('nook_users'),
);
routerAdd(
  'PUT',
  '/api/nook/store',
  (e) => {
    const body = e.requestInfo().body;
    let result;
    let data = body.store;
    let revision = body.revision;
    let photoChange;
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        throw new BadRequestError('Thông tin cuộn nhựa không hợp lệ.');
      }
      revision = Number(revision);
    }
    if (body.photoSpoolId) {
      if (body.removePhoto === 'true' || body.removePhoto === true) {
        photoChange = { spoolId: body.photoSpoolId, file: null };
      } else {
        const files = e.findUploadedFiles('photo') || [];
        if (files.length !== 1)
          throw new BadRequestError('Vui lòng chọn một ảnh JPG, PNG hoặc WebP.');
        photoChange = { spoolId: body.photoSpoolId, file: files[0] };
      }
    }
    $app.runInTransaction((tx) => {
      result = require(__hooks + '/lib/nook.js').write(tx, e.auth.id, data, revision, photoChange);
    });
    return e.json(200, result);
  },
  $apis.requireAuth('nook_users'),
);
