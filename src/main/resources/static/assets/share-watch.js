'use strict';

(() => {
  const page = document.querySelector('.page');
  const list = document.getElementById('comments');
  const error = document.getElementById('comment-error');
  const form = document.getElementById('comment-form');
  const video = document.querySelector('.player video');
  const resume = document.getElementById('resume-video');
  const tokenKey = 'meiyeViewerToken';
  let token = localStorage.getItem(tokenKey);
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(token || '')) {
    token = `h5_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
    localStorage.setItem(tokenKey, token);
  }
  let cursor = null;
  let messages = [];
  let generation = 0;
  let loadingGeneration = null;
  const render = () => {
    const follow = list.scrollHeight - list.scrollTop - list.clientHeight < 30;
    const previousTop = list.scrollTop;
    list.replaceChildren();
    if (!messages.length) {
      const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = '暂无评论，来聊一聊吧'; list.append(empty); return;
    }
    for (const message of messages) {
      const row = document.createElement('p'); row.className = 'comment';
      const author = document.createElement('b'); author.textContent = `${message.author}：`;
      row.append(author, document.createTextNode(message.content)); list.append(row);
    }
    list.scrollTop = follow ? list.scrollHeight : previousTop;
  };
  const load = async () => {
    const current = generation;
    if (document.hidden || loadingGeneration === current) return;
    loadingGeneration = current;
    try {
      const response = await fetch(page.dataset.messageUrl + (cursor === null ? '' : `?after=${cursor}`), { cache: 'no-store' });
      if (!response.ok) throw new Error('评论暂时无法读取');
      const feed = await response.json();
      if (current !== generation || !Number.isSafeInteger(feed.cursor)) return;
      if (cursor === null) { cursor = feed.cursor; render(); return; }
      const now = Date.now();
      const incoming = (Array.isArray(feed.messages) ? feed.messages : []).filter(item => item.id > cursor);
      cursor = Math.max(cursor, feed.cursor);
      const byId = new Map(messages.map(item => [item.id, item]));
      for (const item of incoming) {
        const createdAt = Date.parse(item.createdAt);
        if (!Number.isFinite(createdAt) || now - createdAt <= 90000) {
          byId.set(item.id, { ...item, receivedAt: Number.isFinite(createdAt) ? Math.min(now, createdAt) : now });
        }
      }
      const next = [...byId.values()].filter(item => now - item.receivedAt <= 90000).slice(-80);
      if (JSON.stringify(messages) !== JSON.stringify(next)) { messages = next; render(); }
    } catch (_) {
      if (current === generation && !messages.length && list.firstElementChild) list.firstElementChild.textContent = '评论暂时无法读取，正在重试…';
    } finally { if (loadingGeneration === current) loadingGeneration = null; }
  };
  const join = () => {
    generation++;
    cursor = null;
    messages = [];
    render();
    load();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { generation++; cursor = null; messages = []; render(); }
    else join();
  });
  if (form) form.addEventListener('submit', async (event) => {
    event.preventDefault(); error.textContent = '';
    const button = document.getElementById('send'); button.disabled = true;
    try {
      const response = await fetch(page.dataset.commentUrl, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Viewer-Token': token },
        body: JSON.stringify({ author: document.getElementById('author').value.trim(), content: document.getElementById('message').value.trim() })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || '评论发送失败，请稍后重试');
      document.getElementById('message').value = ''; await load();
    } catch (failure) { error.textContent = failure.message; }
    finally { button.disabled = false; }
  });
  if (video) {
    video.controls = false;
    const play = () => video.play().catch(() => { resume.hidden = false; });
    resume.addEventListener('click', play);
    video.addEventListener('click', play);
    video.addEventListener('pause', () => { resume.hidden = false; });
    video.addEventListener('playing', () => { resume.hidden = true; });
    play();
  }
  join();
  setInterval(load, 4000);
})();
