const spoolStrings = {
  id: 100,
  name: 80,
  brand: 60,
  material: 80,
  color: 7,
  colorName: 40,
  location: 100,
  notes: 500,
  createdAt: 80,
};
function validText(value, max, required) {
  return typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0);
}
function validate(data) {
  if (
    !data ||
    data.version !== 1 ||
    !validText(data.name, 40, true) ||
    !Array.isArray(data.spools) ||
    data.spools.length > 5000 ||
    !Array.isArray(data.activities) ||
    data.activities.length > 30
  )
    throw new BadRequestError('Dữ liệu kho không hợp lệ (tối đa 5.000 cuộn và 30 hoạt động).');
  const ids = new Set();
  for (const s of data.spools) {
    if (
      !s ||
      typeof s !== 'object' ||
      Object.keys(spoolStrings).some(
        (k) => !validText(s[k], spoolStrings[k], !['location', 'notes'].includes(k)),
      ) ||
      !/^#[0-9a-f]{6}$/i.test(s.color) ||
      !Number.isFinite(s.weight) ||
      s.weight < 1 ||
      s.weight > 1e7 ||
      !Number.isFinite(s.remaining) ||
      s.remaining < 0 ||
      s.remaining > s.weight ||
      !Number.isFinite(s.price) ||
      s.price < 0 ||
      s.price > 1e12 ||
      !Number.isFinite(Date.parse(s.createdAt)) ||
      ids.has(s.id)
    )
      throw new BadRequestError(
        'Thông tin cuộn nhựa không hợp lệ hoặc trùng mã. Kiểm tra tên, khối lượng, giá và ngày tạo.',
      );
    ids.add(s.id);
  }
  ids.clear();
  for (const a of data.activities) {
    if (
      !a ||
      !validText(a.id, 100, true) ||
      !validText(a.text, 500, true) ||
      !validText(a.at, 80, true) ||
      !Number.isFinite(Date.parse(a.at)) ||
      ids.has(a.id)
    )
      throw new BadRequestError('Lịch sử hoạt động không hợp lệ hoặc trùng mã.');
    ids.add(a.id);
  }
}
function records(app, collection, owner) {
  return app.findRecordsByFilter(collection, 'owner = {:owner}', 'position', 0, 0, { owner });
}
function profile(app, owner) {
  const rows = app.findRecordsByFilter('nook_profiles', 'owner = {:owner}', '', 1, 0, { owner });
  return rows.length ? rows[0] : null;
}
function read(app, owner) {
  const p = profile(app, owner);
  return {
    revision: p ? p.getInt('revision') : 0,
    store: {
      version: 1,
      name: p ? p.getString('displayName') : 'bạn',
      spools: records(app, 'nook_spools', owner).map((r) => {
        const s = { id: r.getString('externalId') };
        for (const key of Object.keys(spoolStrings)) if (key !== 'id') s[key] = r.getString(key);
        for (const key of ['weight', 'remaining', 'price']) s[key] = r.getFloat(key);
        s.photo = r.getString('photo') ? { recordId: r.id, fileName: r.getString('photo') } : null;
        return s;
      }),
      activities: records(app, 'nook_activities', owner).map((r) => ({
        id: r.getString('externalId'),
        text: r.getString('text'),
        at: r.getString('at'),
      })),
    },
  };
}
function sync(app, collection, owner, items, fields, photoChange) {
  const existing = records(app, collection, owner);
  const byId = new Map(existing.map((r) => [r.getString('externalId'), r]));
  const keep = new Set();
  items.forEach((item, position) => {
    const r = byId.get(item.id) || new Record(app.findCollectionByNameOrId(collection));
    r.set('owner', owner);
    r.set('externalId', item.id);
    r.set('position', position);
    fields.forEach((key) => r.set(key, item[key]));
    if (collection === 'nook_spools') {
      if (
        item.photo != null &&
        (typeof item.photo !== 'object' ||
          item.photo.recordId !== r.id ||
          item.photo.fileName !== r.getString('photo'))
      )
        throw new BadRequestError(
          'Ảnh không thuộc cuộn nhựa này. Cập nhật dữ liệu và chọn lại ảnh.',
        );
      if (photoChange && photoChange.spoolId === item.id) r.set('photo', photoChange.file || '');
      else if (item.photo === null) r.set('photo', '');
    }
    app.save(r);
    keep.add(item.id);
  });
  existing.forEach((r) => {
    if (!keep.has(r.getString('externalId'))) app.delete(r);
  });
}
function write(app, owner, data, revision, photoChange) {
  validate(data);
  if (photoChange && !data.spools.some((s) => s.id === photoChange.spoolId))
    throw new BadRequestError('Không tìm thấy cuộn nhựa để lưu ảnh.');
  if (!Number.isInteger(revision) || revision < 0)
    throw new BadRequestError('Thiếu phiên bản dữ liệu.');
  const p = profile(app, owner);
  const current = p ? p.getInt('revision') : 0;
  if (revision !== current)
    throw new ApiError(
      409,
      'Dữ liệu đã thay đổi trên tab hoặc thiết bị khác. Tải lại dữ liệu DB trước khi lưu tiếp.',
    );
  const next = p || new Record(app.findCollectionByNameOrId('nook_profiles'));
  next.set('owner', owner);
  next.set('displayName', data.name.trim());
  next.set('revision', current + 1);
  app.save(next);
  sync(
    app,
    'nook_spools',
    owner,
    data.spools,
    [...Object.keys(spoolStrings).filter((k) => k !== 'id'), 'weight', 'remaining', 'price'],
    photoChange,
  );
  sync(app, 'nook_activities', owner, data.activities, ['text', 'at']);
  return read(app, owner);
}
module.exports = { read, write };
