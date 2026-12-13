// @vitest-environment jsdom
import { inventoryFixture } from '../../test/inventoryFixture';
import { beforeEach, afterEach, expect, it } from 'vitest';
import { cleanup, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductsPage } from './ProductsPage';
import type { Product, ProductRepository } from './products';
let items: Product[];
let fail = false;
let savedPhoto: File | null | undefined;
const repository: ProductRepository = {
  list: async () => structuredClone(items),
  save: async (draft, current, photo) => {
    if (fail) throw new Error('Chưa kết nối được máy chủ.');
    savedPhoto = photo;
    const filaments = draft.filaments.map((f) => {
      const source =
        current?.filaments.find((old) => old.spoolId === f.spoolId) ??
        inventoryFixture.spools.find((s) => s.id === f.spoolId)!;
      return {
        ...f,
        name: source.name,
        material: source.material,
        color: source.color,
        colorName: source.colorName,
      };
    });
    const product = {
      ...draft,
      filaments,
      id: current?.id ?? 'product-1',
      revision: (current?.revision ?? -1) + 1,
      createdAt: current?.createdAt ?? '2026-12-13T01:00:00Z',
      photo: null,
    };
    items = [product, ...items.filter((p) => p.id !== product.id)];
    return structuredClone(product);
  },
  remove: async (product) => {
    if (fail) throw new Error('Chưa xóa được sản phẩm.');
    items = items.filter((p) => p.id !== product.id);
  },
};
beforeEach(() => {
  items = [];
  fail = false;
  savedPhoto = undefined;
  URL.createObjectURL = () => 'blob:product-preview';
  URL.revokeObjectURL = () => {};
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(cleanup);
const Page = () => (
  <ProductsPage userId="test-user" spools={inventoryFixture.spools} repository={repository} />
);
it('shows a short, safe source link without changing the original note', async () => {
  const link =
    'https://makerworld.com/en/models/3498348-cozy-knit-christmas-ornaments-3-piece-set#profileId-3996176';
  items = [
    {
      id: 'source',
      revision: 0,
      name: 'Đồ trang trí Giáng sinh',
      material: 'Chưa xác định',
      filaments: [],
      weight: 0,
      printedAt: '2026-12-13',
      createdAt: '2026-12-13T01:00:00Z',
      notes: link,
      photo: null,
    },
  ];
  const user = userEvent.setup();
  render(<Page />);
  const source = await screen.findByRole('link', { name: 'Xem mẫu MakerWorld' });
  expect(source.getAttribute('href')).toBe(link);
  expect(source.getAttribute('rel')).toContain('noopener');
  expect(source.getAttribute('target')).toBe('_blank');
  expect(screen.queryByText(link)).toBeNull();
  expect(screen.queryByText('Chưa rõ loại')).toBeNull();
  await user.click(
    screen.getByRole('button', { name: 'Chỉnh sửa sản phẩm Đồ trang trí Giáng sinh' }),
  );
  expect(within(screen.getByRole('dialog')).getByDisplayValue(link)).toBeTruthy();
  expect(items[0].notes).toBe(link);
});
it('adds an illustrated product, edits it, opens its details and confirms deletion without consuming stock', async () => {
  const user = userEvent.setup();
  const original = structuredClone(inventoryFixture.spools);
  render(<Page />);
  await screen.findByRole('heading', { name: 'Thành phẩm đầu tiên đang chờ bạn' });
  await user.click(screen.getByRole('button', { name: 'Thêm sản phẩm' }));
  let dialog = within(screen.getByRole('dialog'));
  await user.type(dialog.getByRole('textbox', { name: /^Tên sản phẩm/ }), 'Chậu cây mini');
  await user.click(dialog.getByRole('button', { name: 'Thêm cuộn nhựa' }));
  await user.selectOptions(
    dialog.getByRole('combobox', { name: /^Cuộn nhựa 1/ }),
    inventoryFixture.spools[0].id,
  );
  await user.type(dialog.getByRole('spinbutton', { name: 'Lượng dùng cuộn 1 (g)' }), '70');
  await user.click(dialog.getByRole('button', { name: 'Thêm cuộn nhựa' }));
  await user.selectOptions(
    dialog.getByRole('combobox', { name: /^Cuộn nhựa 2/ }),
    inventoryFixture.spools[2].id,
  );
  await user.type(dialog.getByRole('spinbutton', { name: 'Lượng dùng cuộn 2 (g)' }), '15.5');
  expect(dialog.getByText('85,5 g')).toBeTruthy();
  await user.type(dialog.getByRole('spinbutton', { name: /^Khối lượng thành phẩm/ }), '85.5');
  await user.type(dialog.getByRole('textbox', { name: 'Ghi chú' }), 'Layer 0.2 mm');
  const photo = new File(['photo'], 'finished-product.jpg', { type: 'image/jpeg' });
  await user.upload(dialog.getByLabelText('Chọn ảnh thực tế'), photo);
  expect(dialog.getByRole('img', { name: 'Ảnh thành phẩm vừa chọn' })).toBeTruthy();
  await user.click(dialog.getByRole('button', { name: 'Lưu sản phẩm' }));
  await screen.findByRole('heading', { name: 'Chậu cây mini' });
  expect(items[0].weight).toBe(85.5);
  expect(items[0].filaments.map((f) => f.grams)).toEqual([70, 15.5]);
  expect(savedPhoto).toBe(photo);
  expect(inventoryFixture.spools).toEqual(original);
  await user.click(screen.getByRole('button', { name: 'Xem chi tiết Chậu cây mini' }));
  dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText('Layer 0.2 mm')).toBeTruthy();
  expect(dialog.getAllByText('85,5 g').length).toBeGreaterThan(0);
  expect(dialog.getByText('70 g')).toBeTruthy();
  expect(dialog.getByText('15,5 g')).toBeTruthy();
  expect(dialog.getByText('PLA + PETG')).toBeTruthy();
  await user.click(dialog.getAllByRole('button', { name: 'Đóng' })[0]);
  await user.click(screen.getByRole('button', { name: 'Chỉnh sửa sản phẩm Chậu cây mini' }));
  dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByRole('spinbutton', { name: 'Lượng dùng cuộn 2 (g)' })).toBeTruthy();
  await user.click(dialog.getByRole('button', { name: 'Bỏ cuộn nhựa 2' }));
  await user.clear(dialog.getByRole('textbox', { name: /^Tên sản phẩm/ }));
  await user.type(dialog.getByRole('textbox', { name: /^Tên sản phẩm/ }), 'Chậu cây đã sửa');
  await user.click(dialog.getByRole('button', { name: 'Lưu sản phẩm' }));
  await screen.findByRole('heading', { name: 'Chậu cây đã sửa' });
  expect(items[0].filaments).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Xóa sản phẩm Chậu cây đã sửa' }));
  expect(items).toHaveLength(1);
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa sản phẩm' }),
  );
  await waitFor(() => expect(items).toHaveLength(0));
  expect(inventoryFixture.spools).toEqual(original);
});
it('keeps invalid or failed drafts and requests confirmation before discarding', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await screen.findByRole('heading', { name: 'Thành phẩm đầu tiên đang chờ bạn' });
  await user.click(screen.getByRole('button', { name: 'Thêm sản phẩm' }));
  let dialog = within(screen.getByRole('dialog'));
  await user.click(dialog.getByRole('button', { name: 'Lưu sản phẩm' }));
  expect(dialog.getAllByText('Vui lòng nhập tên sản phẩm.').length).toBeGreaterThan(0);
  expect(items).toHaveLength(0);
  // Validation moves focus on the next animation frame; wait before typing.
  await waitFor(() => expect(document.activeElement).toBe(dialog.getByRole('alert')));
  await user.type(dialog.getByRole('textbox', { name: /^Tên sản phẩm/ }), 'Bản nháp');
  fail = true;
  await user.click(dialog.getByRole('button', { name: 'Lưu sản phẩm' }));
  expect(await dialog.findByText('Chưa kết nối được máy chủ.')).toBeTruthy();
  expect(dialog.getByDisplayValue('Bản nháp')).toBeTruthy();
  await user.click(dialog.getByRole('button', { name: 'Hủy' }));
  dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText('Bỏ các thay đổi chưa lưu?')).toBeTruthy();
  await user.click(dialog.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }));
  expect(within(screen.getByRole('dialog')).getByDisplayValue('Bản nháp')).toBeTruthy();
});
it('filters the collection by material and unaccented names', async () => {
  items = [
    {
      id: 'one',
      revision: 0,
      name: 'Chậu cây',
      material: 'PLA',
      filaments: [],
      weight: 0,
      printedAt: '2026-12-13',
      createdAt: '2026-12-13T01:00:00Z',
      notes: '',
      photo: null,
    },
    {
      id: 'two',
      revision: 0,
      name: 'Móc khóa',
      material: 'PETG',
      filaments: [],
      weight: 10,
      printedAt: '2026-12-13',
      createdAt: '2026-12-13T01:00:00Z',
      notes: '',
      photo: null,
    },
  ];
  const user = userEvent.setup();
  render(<Page />);
  await screen.findByRole('heading', { name: 'Chậu cây' });
  await user.type(screen.getByRole('textbox', { name: 'Tìm sản phẩm' }), 'chau cay');
  expect(screen.getByRole('heading', { name: 'Chậu cây' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Móc khóa' })).toBeNull();
  await user.clear(screen.getByRole('textbox', { name: 'Tìm sản phẩm' }));
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Lọc chất liệu sản phẩm' }),
    'PETG',
  );
  expect(screen.queryByRole('heading', { name: 'Chậu cây' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Móc khóa' })).toBeTruthy();
});
it('validates each spool row, permits unknown grams and filters mixed products by any material or color', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await screen.findByRole('heading', { name: 'Thành phẩm đầu tiên đang chờ bạn' });
  await user.click(screen.getByRole('button', { name: 'Thêm sản phẩm' }));
  const dialog = within(screen.getByRole('dialog'));
  await user.type(dialog.getByRole('textbox', { name: /^Tên sản phẩm/ }), 'Sản phẩm nhiều màu');
  await user.click(dialog.getByRole('button', { name: 'Thêm cuộn nhựa' }));
  await user.selectOptions(
    dialog.getByRole('combobox', { name: /^Cuộn nhựa 1/ }),
    inventoryFixture.spools[0].id,
  );
  await user.type(dialog.getByRole('spinbutton', { name: 'Lượng dùng cuộn 1 (g)' }), '0');
  await user.click(dialog.getByRole('button', { name: 'Thêm cuộn nhựa' }));
  const second = dialog.getByRole('combobox', { name: /^Cuộn nhựa 2/ });
  expect(
    (within(second).getByRole('option', { name: /Matte Ivory/ }) as HTMLOptionElement).disabled,
  ).toBe(true);
  await user.click(dialog.getByRole('button', { name: 'Lưu sản phẩm' }));
  expect(dialog.getAllByText('Nhập lượng dùng lớn hơn 0 hoặc để trống.').length).toBeGreaterThan(0);
  expect(dialog.getAllByText('Vui lòng chọn cuộn nhựa hoặc bỏ dòng này.').length).toBeGreaterThan(
    0,
  );
  expect(items).toHaveLength(0);
  await user.selectOptions(second, inventoryFixture.spools[2].id);
  await user.clear(dialog.getByRole('spinbutton', { name: 'Lượng dùng cuộn 1 (g)' }));
  await user.type(dialog.getByRole('spinbutton', { name: 'Lượng dùng cuộn 2 (g)' }), '12');
  expect(dialog.getByText(/1 cuộn chưa nhập lượng/)).toBeTruthy();
  await user.click(dialog.getByRole('button', { name: 'Lưu sản phẩm' }));
  await screen.findByRole('heading', { name: 'Sản phẩm nhiều màu' });
  expect(items[0].filaments.map((f) => f.grams)).toEqual([null, 12]);
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Lọc chất liệu sản phẩm' }),
    'PETG',
  );
  await user.type(screen.getByRole('textbox', { name: 'Tìm sản phẩm' }), 'cam dat');
  expect(screen.getByRole('heading', { name: 'Sản phẩm nhiều màu' })).toBeTruthy();
});
