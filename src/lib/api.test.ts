// @vitest-environment jsdom
import { inventoryFixture } from '../test/inventoryFixture';
import { afterEach, expect, it, vi } from 'vitest';
import { pb, repositoryFor, requireUser } from './api';
import { productsFor } from '../features/products/products';
import { sharingFor } from '../features/products/productSharing';

function signIn(owner: string, expires = Date.now() / 1000 + 3600) {
  const token = `test.${btoa(JSON.stringify({ exp: expires }))}.test`;
  pb.authStore.save(token, { id: owner, collectionId: 'test-users', collectionName: 'nook_users' });
}
afterEach(() => {
  pb.authStore.clear();
  vi.restoreAllMocks();
});
it('accepts the current valid account and rejects expired or replaced sessions', () => {
  signIn('owner');
  expect(() => requireUser('owner')).not.toThrow();
  expect(() => requireUser('other')).toThrow('Phiên đăng nhập đã thay đổi');
  signIn('owner', Date.now() / 1000 - 10);
  expect(() => requireUser('owner')).toThrow('Phiên đăng nhập đã thay đổi');
});
it('all repositories block reads and writes before sending when the account changes', async () => {
  const store = repositoryFor('owner');
  const products = productsFor('owner');
  const shares = sharingFor('owner');
  const send = vi.spyOn(pb, 'send');
  signIn('other');
  for (const operation of [
    () => store.load(),
    () => store.save(inventoryFixture, 0),
    () => products.list(),
    () =>
      products.save(
        {
          name: 'Model',
          material: 'PLA',
          weight: 10,
          printedAt: '2026-12-13',
          notes: '',
          filaments: [],
        },
        null,
      ),
    () => shares.status('product'),
    () => shares.enable('product'),
    () => shares.disable('product'),
  ])
    await expect(operation()).rejects.toThrow('Phiên đăng nhập đã thay đổi');
  expect(send).not.toHaveBeenCalled();
});
