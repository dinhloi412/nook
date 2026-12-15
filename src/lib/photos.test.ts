import { inventoryFixture } from '../test/inventoryFixture';
import { afterEach, expect, it, vi } from 'vitest';
import { fitWithin, preparePhoto, validatePhotoFile, PHOTO_MAX_BYTES } from './photos';
import { isStore } from '../features/inventory/data';
it('accepts supported photos and rejects empty, oversized and unsupported uploads', () => {
  expect(validatePhotoFile({ type: 'image/jpeg', size: 1024 } as File)).toBe('');
  expect(validatePhotoFile({ type: 'image/png', size: PHOTO_MAX_BYTES + 1 } as File)).toContain(
    '10 MB',
  );
  expect(validatePhotoFile({ type: 'image/heic', size: 1024 } as File)).toContain('HEIC');
  expect(validatePhotoFile({ type: 'image/png', size: 0 } as File)).toContain('trống');
});
it('accepts old backups and validates optional photo references', () => {
  expect(isStore(inventoryFixture)).toBe(true);
  const withPhoto = (photo: unknown) => ({
    ...inventoryFixture,
    spools: [{ ...inventoryFixture.spools[0], photo }],
  });
  expect(isStore(withPhoto({ recordId: 'abcdefghijklmno', fileName: 'spool_123.jpg' }))).toBe(true);
  expect(isStore(withPhoto({ recordId: 'abcdefghijklmno', fileName: '../private.jpg' }))).toBe(
    false,
  );
  expect(isStore(withPhoto({ recordId: 123456789012345, fileName: 'spool.jpg' }))).toBe(false);
});

afterEach(() => vi.unstubAllGlobals());
it('fits photos within the longest edge without enlarging them', () => {
  expect(fitWithin(4000, 3000, 2048)).toEqual({ width: 2048, height: 1536 });
  expect(fitWithin(3000, 4000, 2048)).toEqual({ width: 1536, height: 2048 });
  expect(fitWithin(800, 600, 2048)).toEqual({ width: 800, height: 600 });
});
it('shrinks large phone photos to a smaller JPEG and keeps the original when it cannot', async () => {
  const big = new File([new Uint8Array(6_000_000)], 'IMG_0001.HEIC.png', { type: 'image/png' });
  const close = vi.fn();
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width: 4000, height: 3000, close })),
  );
  const draw = vi.fn();
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ fillRect: vi.fn(), drawImage: draw }),
    toBlob: (done: BlobCallback) =>
      done(new Blob([new Uint8Array(500_000)], { type: 'image/jpeg' })),
  };
  vi.stubGlobal('document', { createElement: () => canvas });
  const small = await preparePhoto(big);
  expect(small).not.toBe(big);
  expect(small.type).toBe('image/jpeg');
  expect(small.name).toBe('IMG_0001.HEIC.jpg');
  expect(small.size).toBe(500_000);
  expect(draw).toHaveBeenCalledWith(expect.anything(), 0, 0, 2048, 1536);
  expect(close).toHaveBeenCalled();
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => {
      throw new Error('cannot decode');
    }),
  );
  expect(await preparePhoto(big)).toBe(big);
  const tiny = new File([new Uint8Array(1000)], 'a.jpg', { type: 'image/jpeg' });
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width: 800, height: 600, close })),
  );
  expect(await preparePhoto(tiny)).toBe(tiny);
  const heic = new File([new Uint8Array(10)], 'a.heic', { type: 'image/heic' });
  expect(await preparePhoto(heic)).toBe(heic);
});
