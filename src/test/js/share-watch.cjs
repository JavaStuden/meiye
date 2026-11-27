const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../../..');
const script = fs.readFileSync(path.join(root, 'src/main/resources/static/assets/share-watch.js'), 'utf8');
const template = fs.readFileSync(path.join(root, 'src/main/resources/templates/share-viewer.html'), 'utf8');
assert.doesNotMatch(template, /\scontrols(?:\s|>)/);
assert.match(template, /message-feed/);
assert.match(template, /loop=\$\{/);

const tick = () => new Promise(resolve => setImmediate(resolve));
class Element {
  constructor() { this.children = []; this.handlers = {}; this.dataset = {}; this.scrollTop = 0; this.scrollHeight = 100; this.clientHeight = 100; this.hidden = true; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(type, fn) { this.handlers[type] = fn; }
  get firstElementChild() { return this.children[0]; }
}
const list = new Element();
const page = new Element(); page.dataset.messageUrl = '/api/rooms/1/message-feed';
const video = new Element(); video.controls = true; video.play = async () => {};
const resume = new Element();
const document = {
  hidden: false, handlers: {},
  querySelector: selector => selector === '.page' ? page : video,
  getElementById: id => ({ comments: list, 'resume-video': resume })[id] || null,
  createElement: () => new Element(), createTextNode: value => ({ textContent: value }),
  addEventListener(type, fn) { this.handlers[type] = fn; }
};
let now = Date.now(), cursor = 7, entries = [], poll;
const urls = [];
class TestDate extends Date { static now() { return now; } }
const ctx = vm.createContext({
  document, Date: TestDate, Map, Number, JSON, Math,
  localStorage: { getItem: () => 'viewer_test_123456789', setItem() {} },
  setInterval(fn) { poll = fn; },
  async fetch(url) {
    urls.push(url);
    const after = new URL('https://test' + url).searchParams.get('after');
    const messages = after === null ? [{ id: 1, author: '历史', content: '不应出现' }]
      : entries.filter(item => item.id > Number(after));
    return { ok: true, json: async () => ({ cursor, messages }) };
  }
});
vm.runInContext(script, ctx);
(async () => {
  await tick(); await tick();
  assert.equal(video.controls, false);
  assert.equal(list.children.length, 1);
  assert.equal(list.firstElementChild.textContent, '暂无评论，来聊一聊吧');
  entries.push({ id: 8, author: '新观众', content: '新问题', createdAt: new Date(now).toISOString() }); cursor = 8;
  await poll();
  assert.equal(urls.at(-1), '/api/rooms/1/message-feed?after=7');
  assert.equal(list.firstElementChild.children[1].textContent, '新问题');
  now += 91000; await poll();
  assert.equal(list.firstElementChild.textContent, '暂无评论，来聊一聊吧');
  document.hidden = true; document.handlers.visibilitychange();
  entries.push({ id: 9, author: '离开期间', content: '不能补播' }); cursor = 9;
  document.hidden = false; document.handlers.visibilitychange(); await tick(); await tick();
  assert.equal(urls.at(-1), '/api/rooms/1/message-feed');
  assert.equal(list.firstElementChild.textContent, '暂无评论，来聊一聊吧');
  entries.push({ id: 10, author: '新观众', content: '重进后消息' }); cursor = 10; await poll();
  assert.equal(list.firstElementChild.children[1].textContent, '重进后消息');
  video.handlers.pause(); assert.equal(resume.hidden, false);
  video.handlers.playing(); assert.equal(resume.hidden, true);
  console.log('PASS: H5 skips entry history, polls new comments, expires old rounds, resets on reentry and hides player controls');
})().catch(error => { console.error(error); process.exitCode = 1; });
