// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { PhotoPicker } from './PhotoPicker';
const revoke = vi.fn();
beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview-photo');
  URL.revokeObjectURL = revoke;
  revoke.mockClear();
});
afterEach(cleanup);
function Picker() {
  const [file, setFile] = useState<File | null | undefined>();
  return <PhotoPicker file={file} onChange={setFile} disabled={false} />;
}
it('previews a selected file and revokes the temporary URL when discarded', async () => {
  const user = userEvent.setup();
  render(<Picker />);
  const file = new File(['photo'], 'my-spool.jpg', { type: 'image/jpeg' });
  await user.upload(screen.getByLabelText('Chọn ảnh thực tế'), file);
  expect(
    (await screen.findByRole('img', { name: 'Ảnh cuộn nhựa vừa chọn' })).getAttribute('src'),
  ).toBe('blob:preview-photo');
  await user.click(screen.getByRole('button', { name: 'Bỏ ảnh' }));
  expect(screen.queryByRole('img')).toBeNull();
  expect(revoke).toHaveBeenCalledWith('blob:preview-photo');
});
it('rejects invalid formats without losing an already selected photo', async () => {
  const user = userEvent.setup({ applyAccept: false });
  render(<Picker />);
  await user.upload(
    screen.getByLabelText('Chọn ảnh thực tế'),
    new File(['image'], 'good.jpg', { type: 'image/jpeg' }),
  );
  await user.upload(
    screen.getByLabelText('Chọn ảnh thực tế'),
    new File(['pdf'], 'bad.pdf', { type: 'application/pdf' }),
  );
  expect(screen.getByRole('alert').textContent).toContain('JPG');
  expect(screen.getByRole('img')).toBeTruthy();
});
