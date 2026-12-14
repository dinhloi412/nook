const MAX_PHOTOS = 8;
function dto(r) {
  const filaments = JSON.parse(r.getString('filaments') || '[]');
  return {
    id: r.id,
    name: r.getString('name'),
    material: r.getString('material'),
    spoolId: r.getString('spoolId'),
    filaments: Array.isArray(filaments) ? filaments : [],
    notes: r.getString('notes'),
    printedAt: r.getString('printedAt'),
    createdAt: r.getString('createdAt'),
    weight: r.getFloat('weight'),
    revision: r.getInt('revision'),
    photos: r.getStringSlice('photo').map((fileName) => ({ recordId: r.id, fileName })),
  };
}
function owned(app, owner, id) {
  const r = app.findRecordById('nook_products', id);
  if (r.getString('owner') !== owner) throw new NotFoundError();
  return r;
}
function checkRevision(r, revision) {
  if (!Number.isSafeInteger(revision) || revision !== r.getInt('revision'))
    throw new ApiError(
      409,
      'Sản phẩm đã thay đổi trên tab hoặc thiết bị khác. Đóng form và cập nhật bộ sưu tập trước khi sửa tiếp.',
    );
}
// `order` lists the wanted gallery: a stored file name, or the index of a new upload.
function gallery(current, order, files) {
  if (!Array.isArray(order) || order.length > MAX_PHOTOS)
    throw new BadRequestError('Mỗi sản phẩm tối đa ' + MAX_PHOTOS + ' ảnh.');
  const used = new Set();
  const next = order.map((item) => {
    const photo =
      typeof item === 'number' ? files[item] : current.includes(item) ? item : undefined;
    if (!photo || used.has(item)) throw new BadRequestError('Danh sách ảnh không hợp lệ.');
    used.add(item);
    return photo;
  });
  if (files.some((_, index) => !used.has(index)))
    throw new BadRequestError('Danh sách ảnh không hợp lệ.');
  return next;
}
function save(app, owner, id, body, files) {
  const data = body.product;
  if (!data || typeof data !== 'object')
    throw new BadRequestError('Thông tin sản phẩm không hợp lệ.');
  for (const [key, max, required] of [
    ['name', 80, true],
    ['material', 80, true],
    ['notes', 1000, false],
    ['printedAt', 10, true],
  ]) {
    if (typeof data[key] !== 'string' || data[key].length > max || (required && !data[key].trim()))
      throw new BadRequestError('Kiểm tra tên, chất liệu, ngày in và ghi chú sản phẩm.');
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(data.printedAt) ||
    !Number.isFinite(Date.parse(data.printedAt)) ||
    new Date(data.printedAt).toISOString().slice(0, 10) !== data.printedAt
  )
    throw new BadRequestError('Ngày in không hợp lệ.');
  if (!Number.isFinite(data.weight) || data.weight < 0 || data.weight > 1e7)
    throw new BadRequestError('Khối lượng phải từ 0 đến 10.000.000 g.');
  const r = id ? owned(app, owner, id) : new Record(app.findCollectionByNameOrId('nook_products'));
  if (id) checkRevision(r, body.revision);
  const previous = id ? dto(r).filaments : [];
  let usages = data.filaments;
  if (usages === undefined) {
    if (previous.length > 1)
      throw new ApiError(
        409,
        'Sản phẩm dùng nhiều cuộn nhựa. Tải lại trang để tiếp tục chỉnh sửa.',
      );
    if (typeof data.spoolId !== 'string' || data.spoolId.length > 100)
      throw new BadRequestError('Danh sách cuộn nhựa không hợp lệ.');
    usages = data.spoolId ? [{ spoolId: data.spoolId, grams: previous[0]?.grams ?? null }] : [];
  }
  if (!Array.isArray(usages) || usages.length > 100)
    throw new BadRequestError('Mỗi sản phẩm tối đa 100 cuộn nhựa.');
  const seen = new Set();
  const filaments = usages.map((usage) => {
    if (
      !usage ||
      typeof usage.spoolId !== 'string' ||
      !usage.spoolId.trim() ||
      usage.spoolId.length > 100 ||
      seen.has(usage.spoolId) ||
      !(
        usage.grams === null ||
        (Number.isFinite(usage.grams) && usage.grams > 0 && usage.grams <= 1e7)
      )
    )
      throw new BadRequestError(
        'Chọn các cuộn nhựa khác nhau; lượng dùng phải lớn hơn 0 hoặc để trống.',
      );
    seen.add(usage.spoolId);
    const old = previous.find((f) => f.spoolId === usage.spoolId);
    if (old) return { ...old, grams: usage.grams };
    const s = app.findRecordsByFilter(
      'nook_spools',
      'owner = {:owner} && externalId = {:id}',
      '',
      1,
      0,
      { owner, id: usage.spoolId },
    )[0];
    if (!s) throw new BadRequestError('Cuộn nhựa không còn trong kho. Chọn lại hoặc bỏ liên kết.');
    return {
      spoolId: usage.spoolId,
      grams: usage.grams,
      name: s.getString('name'),
      material: s.getString('material'),
      color: s.getString('color'),
      colorName: s.getString('colorName'),
    };
  });
  r.set('owner', owner);
  for (const key of ['name', 'material', 'notes', 'printedAt']) r.set(key, data[key].trim());
  const materials = [...new Set(filaments.map((f) => f.material))];
  if (materials.length) r.set('material', materials.length === 1 ? materials[0] : 'Kết hợp');
  r.set('spoolId', filaments.length === 1 ? filaments[0].spoolId : '');
  r.set('filaments', filaments);
  r.set('weight', data.weight);
  r.set('revision', id ? r.getInt('revision') + 1 : 0);
  if (!id) r.set('createdAt', new Date().toISOString());
  if (body.photoOrder !== undefined || files.length)
    r.set('photo', gallery(r.getStringSlice('photo'), body.photoOrder, files));
  app.save(r);
  return dto(r);
}
module.exports = { dto, owned, checkRevision, save };
