// PocketBase JSON requests must not call findUploadedFiles.
function uploads(event, key) {
  try {
    return event.findUploadedFiles(key) || [];
  } catch (error) {
    // PocketBase throws when a multipart request has no file under this key.
    if (String(error).includes('no such file')) return [];
    throw error;
  }
}
function read(event, updating = false) {
  let body = event.requestInfo().body;
  if (typeof body.product === 'string') {
    try {
      body = {
        ...body,
        product: JSON.parse(body.product),
        ...(typeof body.photoOrder === 'string' ? { photoOrder: JSON.parse(body.photoOrder) } : {}),
        ...(updating ? { revision: Number(body.revision) } : {}),
      };
    } catch {
      throw new BadRequestError('Thông tin sản phẩm không hợp lệ.');
    }
  }
  const multipart = event.request.header.get('Content-Type').startsWith('multipart/form-data');
  // A tab opened before galleries would otherwise replace or silently drop photos.
  if (body.removePhoto !== undefined || (multipart && uploads(event, 'photo').length))
    throw new ApiError(409, 'Tải lại trang để tiếp tục chỉnh sửa ảnh sản phẩm.');
  return { body, files: multipart ? uploads(event, 'photos') : [] };
}
module.exports = { read };
