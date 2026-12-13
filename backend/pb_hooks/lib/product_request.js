// PocketBase JSON requests must not call findUploadedFiles.
function read(event, updating = false) {
  let body = event.requestInfo().body;
  if (typeof body.product === 'string') {
    try {
      body = {
        ...body,
        product: JSON.parse(body.product),
        ...(updating
          ? { revision: Number(body.revision), removePhoto: body.removePhoto === 'true' }
          : {}),
      };
    } catch {
      throw new BadRequestError('Thông tin sản phẩm không hợp lệ.');
    }
  }
  const files = event.request.header.get('Content-Type').startsWith('multipart/form-data')
    ? event.findUploadedFiles('photo') || []
    : [];
  if (files.length > 1) throw new BadRequestError('Chọn một ảnh đại diện.');
  return { body, file: files[0] };
}
module.exports = { read };
