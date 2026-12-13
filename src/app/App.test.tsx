// @vitest-environment jsdom
import { inventoryFixture } from '../test/inventoryFixture';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Portal } from './App';
import type { PortalRepository, Snapshot } from '../lib/api';
import type { PhotoChange } from '../features/inventory/data';
import { STORAGE_KEY } from '../features/inventory/data';
let saved: Snapshot;
let failSave = false;
let savedPhoto: PhotoChange | undefined;
const repository: PortalRepository = {
  load: async () => structuredClone(saved),
  save: async (store, revision, photo) => {
    if (failSave) throw new Error('PocketBase không kết nối được. Thay đổi chưa được lưu.');
    expect(revision).toBe(saved.revision);
    savedPhoto = photo;
    saved = { revision: revision + 1, store: structuredClone(store) };
    return structuredClone(saved);
  },
};
const App = () => (
  <Portal
    initial={structuredClone(saved)}
    repository={repository}
    userId="test-user"
    email="test@example.test"
    onLogout={() => {}}
  />
);
beforeEach(() => {
  localStorage.clear();
  saved = { revision: 0, store: structuredClone(inventoryFixture) };
  failSave = false;
  savedPhoto = undefined;
  URL.createObjectURL = () => 'blob:test-photo';
  URL.revokeObjectURL = () => {};
  location.hash = 'filament';
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(cleanup);
it('keeps legacy inventory migration in settings and preserves the old browser backup', async () => {
  const old = JSON.stringify(inventoryFixture);
  localStorage.setItem(STORAGE_KEY, old);
  location.hash = 'products';
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Sản phẩm đã in' });
  expect(screen.queryByRole('button', { name: /Chuyển kho cũ/ })).toBeNull();
  await user.click(screen.getByRole('link', { name: 'Kho nhựa 3D' }));
  expect(await screen.findByRole('heading', { name: 'Kho nhựa 3D' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Chuyển kho cũ/ })).toBeNull();
  await user.click(screen.getByRole('link', { name: 'Cài đặt' }));
  expect(await screen.findByRole('button', { name: /Chuyển kho cũ/ })).toBeTruthy();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(old);
  expect(saved.revision).toBe(0);
});
it('opens quick add from the concise overview and routes low-stock attention to the filtered inventory', async () => {
  location.hash = 'home';
  const user = userEvent.setup();
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Chào bạn.' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Mở Kho nhựa 3D' }).getAttribute('href')).toBe(
    '#filament',
  );
  expect(screen.getByRole('link', { name: 'Mở Sản phẩm đã in' }).getAttribute('href')).toBe(
    '#products',
  );
  expect(screen.queryByText('Ý tưởng tương lai')).toBeNull();
  expect(screen.queryByText('Một chút tổng quan')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Thêm cuộn nhựa' }));
  expect(screen.getByRole('dialog', { name: 'Thêm cuộn nhựa' })).toBeTruthy();
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
  await user.click(screen.getByRole('button', { name: 'Kiểm tra' }));
  await screen.findByRole('heading', { name: 'Burnt Orange' });
  expect(screen.queryByRole('heading', { name: 'Matte Ivory' })).toBeNull();
  expect(saved.revision).toBe(0);
});
it('defaults to a list and remembers the chosen view without changing inventory or filters', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);
  expect(screen.getByRole('button', { name: 'Danh sách', pressed: true })).toBeTruthy();
  expect(screen.getByRole('list', { name: 'Danh sách cuộn nhựa' })).toBeTruthy();
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  await user.click(screen.getByRole('button', { name: 'Sắp hết' }));
  await user.click(screen.getByRole('button', { name: 'Thẻ' }));
  expect(screen.queryByRole('list', { name: 'Danh sách cuộn nhựa' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Burnt Orange' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Matte Ivory' })).toBeNull();
  expect(saved.revision).toBe(0);
  unmount();
  render(<App />);
  expect(screen.getByRole('button', { name: 'Thẻ', pressed: true })).toBeTruthy();
  expect(document.querySelectorAll('.spool-card')).toHaveLength(4);
  await user.click(screen.getByRole('button', { name: 'Danh sách' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  expect(saved.store.spools).toEqual(inventoryFixture.spools);
});
it('keeps inventory cards concise while retaining optional details in the editor', async () => {
  const user = userEvent.setup();
  const spool = saved.store.spools[0];
  Object.assign(spool, {
    name: 'Hồng nhạt',
    colorName: 'Hồng nhạt',
    brand: 'Chưa xác định',
    material: 'Chưa xác định',
    location: 'Trong túi',
    notes: 'Ghi chú riêng của tôi',
  });
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Thẻ' }));
  const card = within(screen.getByRole('heading', { name: 'Hồng nhạt' }).closest('article')!);
  expect(card.queryByText('Chưa xác định')).toBeNull();
  expect(card.queryByText('Trong túi')).toBeNull();
  expect(card.queryByText('Ghi chú riêng của tôi')).toBeNull();
  expect(card.getAllByText('Hồng nhạt')).toHaveLength(1);
  await user.click(card.getByRole('button', { name: 'Chỉnh sửa Hồng nhạt' }));
  expect(
    within(screen.getByRole('dialog')).getByDisplayValue('Ghi chú riêng của tôi'),
  ).toBeTruthy();
  expect(within(screen.getByRole('dialog')).getByDisplayValue('Trong túi')).toBeTruthy();
});
it('adds, edits, consumes and deletes a spool, persisting the inventory', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Thêm cuộn nhựa' }));
  let dialog = within(screen.getByRole('dialog'));
  await user.type(dialog.getByRole('textbox', { name: /^Tên cuộn nhựa/ }), 'Test filament');
  await user.type(dialog.getByRole('textbox', { name: /^Thương hiệu/ }), 'Test brand');
  await user.type(dialog.getByRole('textbox', { name: /^Tên màu/ }), 'Xanh');
  await user.click(dialog.getByRole('button', { name: 'Lưu cuộn nhựa' }));
  expect(screen.getByRole('heading', { name: 'Test filament' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Chỉnh sửa Test filament' }));
  dialog = within(screen.getByRole('dialog'));
  await user.clear(dialog.getByRole('textbox', { name: /^Tên cuộn nhựa/ }));
  await user.type(dialog.getByRole('textbox', { name: /^Tên cuộn nhựa/ }), 'Edited filament');
  await user.click(dialog.getByRole('button', { name: 'Lưu cuộn nhựa' }));
  const card = screen.getByRole('heading', { name: 'Edited filament' }).closest('article')!;
  await user.click(within(card).getByRole('button', { name: /^Ghi nhận sử dụng/ }));
  dialog = within(screen.getByRole('dialog'));
  await user.type(dialog.getByLabelText('Khối lượng đã dùng (g)'), '250');
  await user.click(dialog.getByRole('button', { name: 'Ghi nhận' }));
  await waitFor(() =>
    expect(
      saved.store.spools.find((s: { name: string }) => s.name === 'Edited filament')?.remaining,
    ).toBe(750),
  );
  await user.click(screen.getByRole('button', { name: 'Xóa Edited filament' }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa cuộn nhựa' }),
  );
  expect(screen.queryByRole('heading', { name: 'Edited filament' })).toBeNull();
});
it('filters low stock and restores saved data after remount', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);
  await user.click(screen.getByRole('button', { name: 'Sắp hết' }));
  expect(screen.getByRole('heading', { name: 'Burnt Orange' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Matte Ivory' })).toBeNull();
  unmount();
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Matte Ivory' })).toBeTruthy();
});
it('preserves an unreadable legacy backup and shows a recovery message', () => {
  localStorage.setItem(STORAGE_KEY, 'broken-json');
  location.hash = 'settings';
  render(<App />);
  expect(screen.getByRole('alert').textContent).toContain(
    'Kho cũ trong trình duyệt không đọc được',
  );
  expect(localStorage.getItem(STORAGE_KEY)).toBe('broken-json');
});
it('names the dialog, keeps a draft when cancel is rejected and restores focus on close', async () => {
  const user = userEvent.setup();
  render(<App />);
  const opener = screen.getByRole('button', { name: 'Thêm cuộn nhựa' });
  await user.click(opener);
  const dialog = within(screen.getByRole('dialog', { name: 'Thêm cuộn nhựa' }));
  await user.type(dialog.getByRole('textbox', { name: /^Tên cuộn nhựa/ }), 'My unsaved spool');
  await user.click(dialog.getByRole('button', { name: 'Hủy' }));
  expect(dialog.getByText('Bỏ các thay đổi chưa lưu?')).toBeTruthy();
  await user.click(dialog.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }));
  expect((dialog.getByRole('textbox', { name: /^Tên cuộn nhựa/ }) as HTMLInputElement).value).toBe(
    'My unsaved spool',
  );
  await user.click(dialog.getByRole('button', { name: 'Hủy' }));
  await user.click(dialog.getByRole('button', { name: 'Bỏ thay đổi' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(opener);
});
it('focuses a validation summary, links errors to fields and clears corrected errors', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Thêm cuộn nhựa' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Thêm cuộn nhựa' }));
  await user.click(dialog.getByRole('button', { name: 'Lưu cuộn nhựa' }));
  const summary = dialog.getByRole('alert');
  await waitFor(() => expect(document.activeElement).toBe(summary));
  await user.click(within(summary).getByRole('link', { name: 'Vui lòng nhập tên cuộn nhựa.' }));
  const name = dialog.getByRole('textbox', { name: /^Tên cuộn nhựa/ });
  expect(document.activeElement).toBe(name);
  expect(name.getAttribute('aria-invalid')).toBe('true');
  await user.type(name, 'Fixed');
  expect(name.getAttribute('aria-invalid')).toBe('false');
  expect(dialog.queryByText('Vui lòng nhập tên cuộn nhựa.')).toBeNull();
});
it('the skip link focuses content without changing the current route', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('link', { name: 'Đến nội dung chính' }));
  expect(location.hash).toBe('#filament');
  expect(document.activeElement).toBe(screen.getByRole('main'));
});
it('keeps form data and inventory intact if PocketBase rejects a save', async () => {
  const user = userEvent.setup();
  failSave = true;
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Chỉnh sửa Matte Ivory' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Chỉnh sửa cuộn nhựa' }));
  const name = dialog.getByRole('textbox', { name: /^Tên cuộn nhựa/ });
  await user.clear(name);
  await user.type(name, 'Unsaved name');
  await user.click(dialog.getByRole('button', { name: 'Lưu cuộn nhựa' }));
  await waitFor(() => expect(dialog.getByRole('alert').textContent).toContain('chưa được lưu'));
  expect((name as HTMLInputElement).value).toBe('Unsaved name');
  expect(saved.store.spools[0].name).toBe('Matte Ivory');
  expect(screen.queryByText('Đã lưu cuộn nhựa.')).toBeNull();
});
it('imports the old browser store only after confirmation and preserves its original backup', async () => {
  const user = userEvent.setup();
  const original = JSON.stringify(inventoryFixture);
  localStorage.setItem(STORAGE_KEY, original);
  saved = {
    revision: 0,
    store: { version: 1, name: 'Owner', spools: [], activities: [] },
  };
  location.hash = 'settings';
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Chuyển kho cũ' }));
  expect(saved.store.spools.length).toBe(0);
  await user.click(
    within(screen.getByRole('dialog', { name: 'Khôi phục bản sao lưu?' })).getByRole('button', {
      name: 'Thay thế dữ liệu',
    }),
  );
  await waitFor(() => expect(saved.store.spools.length).toBe(4));
  expect(localStorage.getItem(STORAGE_KEY)).toBe(original);
  expect(localStorage.getItem('nook.migrated.test-user')).toBe('1');
});
it('sorts inventory by mass and creation date without mutating stored order', async () => {
  const user = userEvent.setup();
  saved.store.spools[0].createdAt = '2026-01-01';
  saved.store.spools[1].createdAt = '2026-12-01';
  render(<App />);
  const names = () =>
    [...document.querySelectorAll('.spool-card h3, .spool-row h3')].map((e) => e.textContent);
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Sắp xếp cuộn nhựa' }),
    'remaining',
  );
  expect(names()[0]).toBe('Burnt Orange');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Sắp xếp cuộn nhựa' }), 'oldest');
  expect(names()[0]).toBe('Matte Ivory');
  expect(saved.store.spools[0].name).toBe('Matte Ivory');
});
it('allows a new spool without price and stores zero without losing the basic fields', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Thêm cuộn nhựa' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Thêm cuộn nhựa' }));
  expect(
    dialog
      .getByRole('spinbutton', { name: 'Giá mua cả cuộn (đ)' })
      .closest('details')
      ?.hasAttribute('open'),
  ).toBe(false);
  await user.type(dialog.getByRole('textbox', { name: /^Tên cuộn nhựa/ }), 'Quick spool');
  await user.type(dialog.getByRole('textbox', { name: /^Thương hiệu/ }), 'eSUN');
  await user.type(dialog.getByRole('textbox', { name: /^Tên màu/ }), 'Black');
  await user.click(dialog.getByRole('button', { name: 'Lưu cuộn nhựa' }));
  await waitFor(() =>
    expect(saved.store.spools.find((s) => s.name === 'Quick spool')?.price).toBe(0),
  );
});

it('sends a selected photo with the save, and never uploads on selection alone', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Chỉnh sửa Matte Ivory' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Chỉnh sửa cuộn nhựa' }));
  const file = new File(['camera image'], 'actual-spool.jpg', { type: 'image/jpeg' });
  await user.upload(dialog.getByLabelText('Chọn ảnh thực tế'), file);
  expect(savedPhoto).toBeUndefined();
  expect(saved.revision).toBe(0);
  expect(dialog.getByRole('img', { name: 'Ảnh cuộn nhựa vừa chọn' })).toBeTruthy();
  await user.click(dialog.getByRole('button', { name: 'Lưu cuộn nhựa' }));
  await waitFor(() => expect(savedPhoto?.spoolId).toBe('sample-1'));
  expect(savedPhoto?.file).toBe(file);
});
it('shows and preserves an unidentified material when editing imported inventory', async () => {
  saved.store.spools[0].material = 'Chưa xác định';
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Chỉnh sửa Matte Ivory' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Chỉnh sửa cuộn nhựa' }));
  expect((dialog.getByRole('combobox', { name: 'Loại nhựa' }) as HTMLSelectElement).value).toBe(
    'Chưa xác định',
  );
  await user.click(dialog.getByRole('button', { name: 'Lưu cuộn nhựa' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(saved.store.spools[0].material).toBe('Chưa xác định');
});

it('keeps inventory filters and view preference while navigating through the shared app registry', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByRole('textbox', { name: 'Tìm cuộn nhựa' }), 'Burnt');
  await user.click(screen.getByRole('button', { name: 'Thẻ' }));
  await user.click(screen.getByRole('link', { name: 'Ứng dụng' }));
  expect(await screen.findByRole('heading', { name: 'Ứng dụng' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Mở Kho nhựa 3D' }).getAttribute('href')).toBe(
    '#filament',
  );
  expect(screen.getByRole('link', { name: 'Mở Sản phẩm đã in' }).getAttribute('href')).toBe(
    '#products',
  );
  await user.click(screen.getByRole('button', { name: 'Thêm cuộn' }));
  expect(screen.getByRole('dialog', { name: 'Thêm cuộn nhựa' })).toBeTruthy();
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
  await user.click(screen.getByRole('link', { name: 'Mở Kho nhựa 3D' }));
  expect(await screen.findByRole('textbox', { name: 'Tìm cuộn nhựa' })).toHaveProperty(
    'value',
    'Burnt',
  );
  expect(screen.getByRole('button', { name: 'Thẻ' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('heading', { name: 'Burnt Orange' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Matte Ivory' })).toBeNull();
});

it('never offers historical browser sample inventory for restoration', async () => {
  const original = JSON.stringify({ ...inventoryFixture, demo: true });
  localStorage.setItem(STORAGE_KEY, original);
  location.hash = 'settings';
  render(<App />);
  expect(screen.queryByRole('button', { name: 'Chuyển kho cũ' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Xóa dữ liệu mẫu và bắt đầu' })).toBeNull();
  expect(screen.queryByText('Bạn đang xem dữ liệu mẫu.')).toBeNull();
  expect(localStorage.getItem(STORAGE_KEY)).toBe(original);
  expect(saved.store.spools).toEqual(inventoryFixture.spools);
});
