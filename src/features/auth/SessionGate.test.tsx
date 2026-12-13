// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  authWithPassword: vi.fn(),
  authRefresh: vi.fn(),
  load: vi.fn(),
  record: null as null | { id: string; email: string },
  isValid: false,
}));
vi.mock('../../lib/api', () => ({
  errorMessage: (e: unknown) => (e instanceof Error ? e.message : 'Connection error'),
  pb: {
    send: mocks.send,
    authStore: {
      get isValid() {
        return mocks.isValid;
      },
      get record() {
        return mocks.record;
      },
      clear() {
        mocks.isValid = false;
        mocks.record = null;
      },
      onChange: () => () => {},
    },
    collection: () => ({
      authWithPassword: mocks.authWithPassword,
      authRefresh: mocks.authRefresh,
    }),
  },
  repositoryFor: () => ({ load: mocks.load, save: vi.fn() }),
}));
import { SessionGate } from './SessionGate';
beforeEach(() => {
  vi.clearAllMocks();
  mocks.isValid = false;
  mocks.record = null;
  mocks.send.mockResolvedValue({ needsSetup: true });
  mocks.authWithPassword.mockImplementation(async () => {
    mocks.isValid = true;
    mocks.record = { id: 'owner', email: 'owner@example.test' };
    return {};
  });
  mocks.authRefresh.mockResolvedValue({});
  mocks.load.mockResolvedValue({
    revision: 1,
    store: { version: 1, name: 'Owner', spools: [], activities: [] },
  });
});
afterEach(cleanup);
it('creates the first owner through setup then authenticates and loads DB data', async () => {
  const user = userEvent.setup();
  render(<SessionGate>{(r) => <div>Authenticated: {r.email}</div>}</SessionGate>);
  await screen.findByRole('heading', { name: 'Tạo không gian của bạn' });
  await user.type(screen.getByLabelText('Tên hiển thị'), 'Owner');
  await user.type(screen.getByLabelText('Email'), 'owner@example.test');
  await user.type(screen.getByLabelText('Mật khẩu', { exact: true }), 'Test password 123');
  await user.type(screen.getByLabelText('Xác nhận mật khẩu'), 'Test password 123');
  await user.click(screen.getByRole('button', { name: 'Tạo tài khoản & bắt đầu' }));
  await screen.findByText('Authenticated: owner@example.test');
  expect(mocks.send).toHaveBeenCalledWith(
    '/api/nook/setup',
    expect.objectContaining({
      method: 'POST',
      body: expect.objectContaining({ name: 'Owner', email: 'owner@example.test' }),
    }),
  );
  expect(mocks.load).toHaveBeenCalledOnce();
});
it('existing portal shows login and does not offer public registration', async () => {
  mocks.send.mockResolvedValue({ needsSetup: false });
  render(<SessionGate>{() => <div>Private data</div>}</SessionGate>);
  await screen.findByRole('heading', { name: 'Chào mừng bạn trở lại' });
  expect(screen.queryByLabelText('Tên hiển thị')).toBeNull();
  expect(screen.queryByText('Private data')).toBeNull();
});
it('connection failures show a retry instead of demo data or an empty inventory', async () => {
  mocks.send.mockRejectedValueOnce(new Error('Cannot reach DB'));
  const user = userEvent.setup();
  render(<SessionGate>{() => <div>Private data</div>}</SessionGate>);
  await screen.findByRole('heading', { name: 'Chưa mở được không gian' });
  expect(screen.getByRole('alert').textContent).toContain('Cannot reach DB');
  await user.click(screen.getByRole('button', { name: 'Thử kết nối lại' }));
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: 'Tạo không gian của bạn' })).toBeTruthy(),
  );
  expect(screen.queryByText('Private data')).toBeNull();
});
it('shows and hides a password without submitting or losing its value', async () => {
  mocks.send.mockResolvedValue({ needsSetup: false });
  const user = userEvent.setup();
  render(<SessionGate>{() => <div>Private data</div>}</SessionGate>);
  await screen.findByRole('heading', { name: 'Chào mừng bạn trở lại' });
  const input = screen.getByLabelText('Mật khẩu') as HTMLInputElement;
  await user.type(input, 'My private password');
  await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
  expect(input.type).toBe('text');
  expect(input.value).toBe('My private password');
  expect(screen.getByRole('button', { name: 'Ẩn mật khẩu' }).getAttribute('aria-pressed')).toBe(
    'true',
  );
  await user.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
  expect(input.type).toBe('password');
  expect(input.value).toBe('My private password');
  expect(mocks.authWithPassword).not.toHaveBeenCalled();
});
