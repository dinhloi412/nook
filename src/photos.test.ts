import { expect, it } from 'vitest';
import { validatePhotoFile, PHOTO_MAX_BYTES } from './photos';
import { isStore, seed } from './data';
it('accepts supported photos and rejects empty, oversized and unsupported uploads',()=>{
  expect(validatePhotoFile({type:'image/jpeg',size:1024} as File)).toBe('');
  expect(validatePhotoFile({type:'image/png',size:PHOTO_MAX_BYTES+1} as File)).toContain('10 MB');
  expect(validatePhotoFile({type:'image/heic',size:1024} as File)).toContain('HEIC');
  expect(validatePhotoFile({type:'image/png',size:0} as File)).toContain('trống');
});
it('accepts old backups and validates optional photo references',()=>{
  expect(isStore(seed)).toBe(true);
  const withPhoto=(photo:unknown)=>({...seed,spools:[{...seed.spools[0],photo}]});
  expect(isStore(withPhoto({recordId:'abcdefghijklmno',fileName:'spool_123.jpg'}))).toBe(true);
  expect(isStore(withPhoto({recordId:'abcdefghijklmno',fileName:'../private.jpg'}))).toBe(false);
  expect(isStore(withPhoto({recordId:123456789012345,fileName:'spool.jpg'}))).toBe(false);
});
