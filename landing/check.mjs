import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const template = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const data = { exportedAt: '2026-12-13T00:00:00Z', spools: [
  { name: 'Đỏ Lite', brand: 'Bambu Lab', material: 'PLA', color: '#bb2233', colorName: 'Đỏ', photo: 'data:image/png;base64,iVBORw0KGgo=' },
  { name: 'Xanh lá', brand: 'Tinmorry', material: 'PETG', color: '#227744', colorName: 'Xanh lá', photo: null },
  { name: '</script><img src=x onerror=alert(1)>', brand: 'Chưa xác định', material: 'Chưa xác định', color: '#000000', colorName: 'Đen', photo: null },
] };
function page() {
  return new JSDOM(template.replace('__NOOK_PUBLIC_DATA__', JSON.stringify(data).replaceAll('<', '\\u003c')), {
    runScripts: 'dangerously',
    beforeParse(window) {
      window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      window.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new window.Event('close')); };
    },
  });
}
test('standalone gallery renders safely, filters material and searches Vietnamese without accents', () => {
  const dom = page(); const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('.filament').length, 3);
  assert.equal(doc.querySelectorAll('img[onerror]').length, 0);
  assert.equal(doc.querySelectorAll('h3')[2].textContent, data.spools[2].name);
  doc.querySelector('[data-material="PETG"]').click();
  assert.equal(doc.querySelectorAll('.filament').length, 1);
  assert.equal(doc.querySelector('h3').textContent, 'Xanh lá');
  doc.querySelector('[data-material="all"]').click();
  const search = doc.querySelector('#search');search.value = 'do lite';search.dispatchEvent(new dom.window.Event('input'));
  assert.equal(doc.querySelector('h3').textContent, 'Đỏ Lite');
  search.value = 'nothing matches';search.dispatchEvent(new dom.window.Event('input'));
  assert.equal(doc.querySelector('#empty').hidden, false);
  doc.querySelector('#reset').click();assert.equal(doc.querySelectorAll('.filament').length, 3);
  dom.window.close();
});
test('photo viewer opens and closes without any server request', () => {
  const dom = page();const doc = dom.window.document;
  const opener = doc.querySelector('button.photo-button');opener.click();
  assert.equal(doc.querySelector('#viewer').open, true);
  assert.equal(doc.querySelector('#viewer-title').textContent, 'Đỏ Lite');
  assert.match(doc.querySelector('#viewer-image').src, /^data:image/);
  assert.equal(doc.body.style.overflow, 'hidden');
  doc.querySelector('#close-viewer').click();
  assert.equal(doc.querySelector('#viewer').open, false);
  assert.equal(doc.body.style.overflow, '');
  assert.equal(doc.activeElement, opener);
  dom.window.close();
});
