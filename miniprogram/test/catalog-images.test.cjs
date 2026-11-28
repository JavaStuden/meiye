const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const miniRoot = path.resolve(__dirname, '..');
const serverRoot = path.resolve(miniRoot, '../src/main/resources/static');
let saved = { catalogVersion: 3, products: [{ id: 1, cover: '/assets/products/product-kitchen-cloth.jpg' }], favorites: [1, 99] };
global.wx = {
  getStorageSync: () => saved,
  setStorageSync: (key, value) => { saved = value; }
};
const { getState, initialState } = require('../utils/demo-data');
const migrated = getState();
assert.equal(migrated.catalogVersion, 4);
assert.deepEqual(migrated.favorites, [1]);
assert.equal(migrated.products.length, 6);
const urls = new Set();
for (const product of migrated.products) {
  const url = new URL(product.cover);
  assert.equal(url.origin, 'https://voice.yourunshi.online');
  assert(url.pathname.startsWith('/meiye/assets/catalog-v4/'));
  assert.equal(url.search, '');
  urls.add(product.cover);
  const file = path.join(serverRoot, url.pathname.replace('/meiye/', ''));
  const bytes = fs.readFileSync(file);
  assert(bytes.length > 1000 && bytes.length < 200 * 1024);
  assert.equal(bytes.subarray(0, 2).toString('hex'), 'ffd8');
  assert(!fs.existsSync(path.join(miniRoot, 'assets/products', path.basename(file))));
}
assert.equal(urls.size, 6);
migrated.products[0].cover = '/old-local-cache.jpg';
assert.equal(getState().products[0].cover, initialState.products[0].cover);
const config = JSON.parse(fs.readFileSync(path.join(miniRoot, 'project.config.json')));
assert(config.packOptions.ignore.some(item => item.type === 'folder' && item.value === 'assets/products'));
const app = JSON.parse(fs.readFileSync(path.join(miniRoot, 'app.json')));
for (const tab of app.tabBar.list) {
  for (const key of ['iconPath', 'selectedIconPath']) assert(fs.existsSync(path.join(miniRoot, tab[key])));
}
console.log('PASS: six server-hosted product images, matching server assets, old cache migration and retained local tab icons');
