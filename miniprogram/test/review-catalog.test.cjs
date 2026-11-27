const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
assert.deepEqual(app.tabBar.list.map(item => item.text), ['首页', '日用百货']);
assert(!app.pages.includes('pages/category/category'));
assert(!app.pages.includes('pages/cart/cart'));
assert(!app.pages.includes('pages/mine/mine'));
const home = fs.readFileSync(path.join(root, 'pages/home/home.wxml'), 'utf8');
const store = fs.readFileSync(path.join(root, 'pages/store/store.wxml'), 'utf8');
const feature = fs.readFileSync(path.join(root, 'pages/feature/feature.wxml'), 'utf8');
for (const text of [home, store, feature]) {
  assert.doesNotMatch(text, /课程|培训|领券|拼团|秒杀|充值|佣金|订单/);
}
assert.doesNotMatch(home, /直播/);
const data = fs.readFileSync(path.join(root, 'utils/demo-data.js'), 'utf8');
assert.doesNotMatch(data, /美业课程|录播课程|客户复购课程/);
assert.match(data, /竹纤维厨房抹布/);
console.log('PASS: review catalog hides live/course/marketing entry points and uses household goods');
