const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const calls = [];
const writes = [];
const storage = {};
let serverComments = [{ id: 8, author: '学员', content: '来自后端的评论' }];
let page;
let holdNextFeed = null;
const responses = {
  '/api/rooms/3': { id: 3, title: '回放课程', host: '美业课堂', mode: 'REPLAY', status: 'ENDED', modeLabel: '录播回放', statusLabel: '已结束', posterUrl: '/assets/poster.svg', streamUrl: '', mediaReady: false, likes: 17, commentsEnabled: true, announcement: '后台公告' },
  '/api/rooms/3/playback': { phase: 'UNCONFIGURED', source: '' },
  '/api/rooms/3/products': [{ id: 9, name: '后台商品', price: 12, originalPrice: 20, description: '商品描述' }]
};
const backendPath = require.resolve('../utils/backend');
require.cache[backendPath] = { id: backendPath, filename: backendPath, loaded: true, exports: {
  mediaUrl: value => value,
  mapRoom: value => ({ ...value, mode: value.modeLabel, status: value.statusLabel, cover: value.posterUrl }),
  request: async (route, options = {}) => {
    calls.push(route);
    if (route.endsWith('/4')) throw new Error('missing');
    if (route.startsWith('/api/rooms/3/message-feed')) {
      if (holdNextFeed) { const hold = holdNextFeed; holdNextFeed = null; return hold(); }
      const after = new URL('https://test' + route).searchParams.get('after');
      const batch = after === null ? [] : serverComments.filter(item => item.id > Number(after)).slice(0, 80);
      return { cursor: after === null ? (serverComments.at(-1)?.id || 0) : (batch.at(-1)?.id || Number(after)), messages: batch };
    }
    if (route === '/api/miniprogram/rooms/3/messages') {
      writes.push(options);
      serverComments = serverComments.concat([{ id: 9, author: options.data.author, content: options.data.content }]);
      return serverComments.at(-1);
    }
    return responses[route];
  }
} };
global.Page = value => { page = value; };
const mod = require('../pages/watch/watch');
const definition = page;
delete require.cache[require.resolve('../pages/watch/watch')];
const dialogs = [];
global.wx = {
  showModal: value => dialogs.push(value), showToast: value => dialogs.push(value),
  getStorageSync: key => storage[key] || '', setStorageSync: (key, value) => { storage[key] = value; }
};

async function load(id) {
  const instance = { ...definition, data: { ...definition.data }, setData(patch, callback) { Object.assign(this.data, patch); if (callback) callback(); } };
  instance.onLoad({ id: String(id) });
  instance.onShow();
  await new Promise(resolve => setImmediate(resolve));
  instance.stopMessagePolling();
  return instance;
}

(async () => {
  const room = await load(3);
  assert.equal(room.data.room.title, '回放课程');
  assert.equal(room.data.comments.length, 0, 'entry must not replay database history');
  assert.equal(room.commentCursor, 8);
  assert.equal(room.data.products[0].name, '后台商品');
  assert.match(room.data.room.playerMessage, /暫未配置|暂未配置/);
  assert.equal(definition.onShareAppMessage.call(room).path, '/pages/watch-share/watch-share?id=3');
  const appConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'));
  const internalConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../pages/watch/watch.json'), 'utf8'));
  const sharedConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../pages/watch-share/watch-share.json'), 'utf8'));
  assert(appConfig.pages.includes('pages/watch-share/watch-share'));
  assert.equal(internalConfig.navigationStyle, 'default');
  assert.equal(sharedConfig.navigationStyle, 'custom');
  for (const file of ['../pages/watch/watch.wxml', '../pages/watch-share/watch-share.wxml']) {
    const template = fs.readFileSync(path.join(__dirname, file), 'utf8');
    assert.match(template, /loop="\{\{room\.loopPlayback\}\}"/);
    for (const attribute of ['controls', 'show-progress', 'show-center-play-btn', 'show-play-btn', 'show-fullscreen-btn', 'enable-progress-gesture', 'enable-play-gesture']) {
      assert.ok(template.includes(`${attribute}="{{false}}"`), attribute);
    }
    assert.match(template, /class="floating-comments"/);
    assert.match(template, /<scroll-view class="comment-scroll"[^>]*scroll-y="\{\{true\}\}"/);
    assert.match(template, /bindscroll="onCommentsScroll"/);
    assert.match(template, /wx:key="id"/);
    assert.match(template, /class="action-bar"/);
    assert.ok(template.indexOf('class="action-bar"') < template.indexOf('class="sheet-mask"'));
  }
  assert.equal(room.data.comments.length, 0);
  assert.equal(room.data.room.loopPlayback, true);
  const { createWatchPage } = require('../utils/watch-page');
  assert.equal(createWatchPage().onShareTimeline, undefined);
  assert.equal(typeof createWatchPage({ customNav: true }).onShareTimeline, 'function');
  room.openComment();
  room.setData({ commentText: '这是小程序真实评论', viewerName: '测试观众' });
  await room.sendComment();
  assert.equal(writes[0].method, 'POST');
  assert.equal(writes[0].data.author, '测试观众');
  assert.equal(writes[0].data.content, '这是小程序真实评论');
  assert.equal(room.data.comments.at(-1).text, '这是小程序真实评论');
  serverComments = Array.from({ length: 90 }, (_, i) => ({ id: i + 10, author: '学员', content: `历史评论 ${i + 1}` }));
  await room.loadComments();
  await room.loadComments();
  assert.equal(room.data.comments.length, 80);
  assert.equal(room.data.comments[0].id, '20');
  assert.equal(room.data.commentScrollTarget, 'comment-99');
  const historySnapshot = room.data.comments;
  room.onCommentsScroll({ detail: { scrollHeight: 4000, scrollTop: 800 } });
  serverComments.push({ id: 100, author: '新观众', content: '查看历史时的新消息' });
  await room.loadComments();
  assert.strictEqual(room.data.comments, historySnapshot, 'polling must preserve the history being read');
  assert.equal(room.data.newCommentCount, 1);
  room.jumpToLatestComments();
  assert.equal(room.data.comments.at(-1).id, '100');
  assert.equal(room.data.comments.at(-1).name, '新观众');
  assert.equal(room.data.commentScrollTarget, 'comment-100');
  assert.equal(room.data.newCommentCount, 0);
  room.onCommentsTouchStart();
  serverComments.push({ id: 101, author: '学员', content: '滑动期间的新消息' });
  await room.loadComments();
  assert.equal(room.data.comments.at(-1).id, '100', 'polling must not interrupt a touch gesture');
  room.onCommentsTouchEnd();
  room.onCommentsBottom();
  assert.equal(room.data.commentScrollTarget, 'comment-101');
  room.onCommentsScroll({ detail: { scrollHeight: 4000, scrollTop: 800 } });
  serverComments.push({ id: 102, author: '学员', content: '回到底部后同步' });
  await room.loadComments();
  room.onCommentsScroll({ detail: { scrollHeight: 4000, scrollTop: 4000 - room.commentViewportHeight } });
  room.onCommentsBottom();
  assert.equal(room.data.commentScrollTarget, 'comment-102');
  assert.deepEqual(calls.slice(0, 4), ['/api/rooms/3', '/api/rooms/3/playback', '/api/rooms/3/message-feed', '/api/rooms/3/products']);
  const realNow = Date.now;
  Date.now = () => realNow() + 91000;
  await room.loadComments();
  assert.equal(room.data.comments.length, 0, 'older comment rounds must expire');
  Date.now = realNow;
  let finishOldRequest;
  holdNextFeed = () => new Promise(resolve => { finishOldRequest = resolve; });
  const oldRequest = room.loadComments();
  room.onHide();
  serverComments.push({ id: 103, author: '离开期间', content: '不能补播这条评论' });
  await room.refresh(); room.stopMessagePolling();
  finishOldRequest({ cursor: 104, messages: [{ id: 104, author: '过期响应', content: '旧请求不能污染新会话' }] });
  await oldRequest;
  assert.equal(room.commentCursor, 103);
  assert.equal(room.data.comments.length, 0);
  serverComments.push({ id: 104, author: '新观众', content: '重新进入后评论' });
  await room.loadComments();
  assert.equal(room.data.comments.length, 1);
  assert.equal(room.data.comments[0].text, '重新进入后评论');
  let duplicateRequests = 0;
  holdNextFeed = () => new Promise(resolve => { duplicateRequests++; finishOldRequest = resolve; });
  const inFlight = room.loadComments();
  await room.loadComments();
  assert.equal(duplicateRequests, 1);
  finishOldRequest({ cursor: 104, messages: [] });
  await inFlight;
  room.onUnload();
  const missing = await load(4);
  assert.equal(missing.data.room, null);
  assert.match(missing.data.roomError, /missing/);
  assert.equal(missing.data.comments.length, 0);
  console.log('PASS: no entry history, incremental comments, session isolation, expiry, scroll, hidden controls and looping video');
})().catch(error => { console.error(error); process.exitCode = 1; });
