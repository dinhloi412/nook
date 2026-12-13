// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductShareDialog } from './ProductShareDialog';
import { ProductsPage } from './ProductsPage';
import type { ProductShareRepository } from './productSharing';
import type { Product } from './products';
const product: Product = {
  id: 'product',
  revision: 0,
  name: 'Cây thông',
  material: 'PLA',
  filaments: [],
  weight: 12,
  printedAt: '2026-12-13',
  createdAt: '2026-12-13T01:00:00Z',
  photo: null,
  notes: 'Private note',
};
const path = '/s/' + 'a'.repeat(40);
let current: string | null;
let failed: boolean;
const repository: ProductShareRepository = {
  status: vi.fn(async () => {
    if (failed) throw new Error('Không kết nối được.');
    return { path: current };
  }),
  enable: vi.fn(async () => {
    if (failed) throw new Error('Chưa tạo được liên kết.');
    current = path;
    return { path };
  }),
  disable: vi.fn(async () => {
    if (failed) throw new Error('Chưa tắt được liên kết.');
    current = null;
    return { path: null };
  }),
};
beforeEach(() => {
  current = null;
  failed = false;
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('creates only on request, previews and copies the public URL, then disables it', async () => {
  const user = userEvent.setup();
  const copy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  render(
    <ProductShareDialog
      product={product}
      userId="owner"
      repository={repository}
      close={() => {}}
    />,
  );
  await screen.findByText('Chưa có liên kết công khai cho sản phẩm này.');
  expect(repository.enable).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Tạo liên kết' }));
  const input = await screen.findByRole('textbox', { name: 'Liên kết chia sẻ' });
  expect((input as HTMLInputElement).value).toBe(window.location.origin + path + '?preview=2');
  const preview = screen.getByRole('link', { name: 'Xem trước trang chia sẻ' });
  expect(preview.getAttribute('href')).toBe(window.location.origin + path + '?preview=2');
  expect(preview.getAttribute('target')).toBe('_blank');
  expect(preview.getAttribute('rel')).toContain('noopener');
  await user.click(screen.getByRole('button', { name: 'Sao chép liên kết' }));
  expect(copy).toHaveBeenCalledWith(window.location.origin + path + '?preview=2');
  expect(await screen.findByText('Đã sao chép liên kết.')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Tắt liên kết' }));
  expect(await screen.findByText('Chưa có liên kết công khai cho sản phẩm này.')).toBeTruthy();
  expect(current).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
});
it('preserves an active link when disabling fails and allows manual copy when clipboard fails', async () => {
  current = path;
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Denied'));
  render(
    <ProductShareDialog
      product={product}
      userId="owner"
      repository={repository}
      close={() => {}}
    />,
  );
  const input = await screen.findByRole('textbox', { name: 'Liên kết chia sẻ' });
  await user.click(screen.getByRole('button', { name: 'Sao chép liên kết' }));
  expect(
    await screen.findByText('Liên kết đã được chọn. Bạn có thể sao chép thủ công.'),
  ).toBeTruthy();
  expect(document.activeElement).toBe(input);
  failed = true;
  await user.click(screen.getByRole('button', { name: 'Tắt liên kết' }));
  expect(await screen.findByText('Chưa tắt được liên kết.')).toBeTruthy();
  expect(current).toBe(path);
  expect(screen.getByRole('link', { name: 'Xem trước trang chia sẻ' })).toBeTruthy();
});
it('retries status errors without creating a link', async () => {
  failed = true;
  const user = userEvent.setup();
  render(
    <ProductShareDialog
      product={product}
      userId="owner"
      repository={repository}
      close={() => {}}
    />,
  );
  expect(await screen.findByText('Không kết nối được.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tạo liên kết' })).toBeNull();
  failed = false;
  await user.click(screen.getByRole('button', { name: 'Thử lại' }));
  await screen.findByRole('button', { name: 'Tạo liên kết' });
  expect(repository.enable).not.toHaveBeenCalled();
});
it('opens sharing from the collection and product detail without nested dialogs', async () => {
  const user = userEvent.setup();
  render(
    <ProductsPage
      userId="owner"
      spools={[]}
      shareRepository={repository}
      repository={{
        list: async () => [product],
        save: async () => product,
        remove: async () => {},
      }}
    />,
  );
  await user.click(await screen.findByRole('button', { name: 'Chia sẻ sản phẩm Cây thông' }));
  await screen.findByRole('dialog', { name: 'Chia sẻ sản phẩm' });
  await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Đóng' })[0]);
  await user.click(screen.getByRole('button', { name: 'Xem chi tiết Cây thông' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Chia sẻ' }));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(screen.getByRole('dialog', { name: 'Chia sẻ sản phẩm' })).toBeTruthy();
});
