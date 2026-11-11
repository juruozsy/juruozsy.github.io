/*!
 * 文章页吸底音乐播放器
 * 位置：source/js/post-player.js
 *
 * 行为：只在文章页（pageType === 'post'）出现，固定在左下角，
 *       自动加载和音乐页同一张网易云专辑（默认 45887），列表默认折叠。
 *       切换文章时保留上次播放到的曲目（不自动播放，浏览器会拦截）。
 * 开关：删除 _config.butterfly.yml -> inject.bottom 里引用本文件的 <script> 即可
 */
(function () {
  'use strict';

  // ====== 可调参数 ======
  var CONFIG = {
    server: 'netease',
    type: 'album',            // album / playlist / song（与音乐页一致）
    id: '45887',              // ← 想换内容就改这里
    listApiForAlbum: 'https://api.i-meto.com/meting/api',
    mediaApi: 'https://api.injahow.cn/meting/',
    theme: '#4C8DE8',
    volume: 0.6,
    mobile: false,            // 移动端是否显示（默认关闭，避免挡住正文）
    storageKey: 'btf-post-player'
  };

  var site = window.GLOBAL_CONFIG_SITE || {};
  if (site.pageType !== 'post') return;
  if (!CONFIG.mobile && window.innerWidth < 768) return;
  // 页面里已经有播放器（比如音乐页）就不再插入
  if (document.getElementById('aplayer') || document.getElementById('post-player')) return;

  function addCss() {
    if (document.querySelector('link[href="/aplayer/APlayer.min.css"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/aplayer/APlayer.min.css';
    document.head.appendChild(link);
  }

  function addScript(src, cb) {
    var s = document.createElement('script');
    s.src = src;
    s.onload = cb;
    s.onerror = function () { /* 加载失败就不显示播放器，不打扰阅读 */ };
    document.head.appendChild(s);
  }

  function parseId(url) {
    var m = /[?&]id=(\d+)/.exec(url || '');
    return m ? m[1] : '';
  }

  function mediaUrl(type, id) {
    return CONFIG.mediaApi + '?server=' + encodeURIComponent(CONFIG.server) +
      '&type=' + type + '&id=' + id;
  }

  function listEndpoint() {
    var base = CONFIG.type === 'album' ? CONFIG.listApiForAlbum : CONFIG.mediaApi;
    return base + '?server=' + encodeURIComponent(CONFIG.server) +
      '&type=' + encodeURIComponent(CONFIG.type) +
      '&id=' + encodeURIComponent(CONFIG.id);
  }

  function normalize(data) {
    var list = [];
    if (!Array.isArray(data)) return list;
    for (var i = 0; i < data.length; i++) {
      var t = data[i] || {};
      var name = t.name || t.title || '';
      if (!name) continue;
      var songId = parseId(t.url);
      var picId = parseId(t.pic || t.cover);
      list.push({
        name: name,
        artist: t.artist || t.author || '未知艺术家',
        url: songId ? mediaUrl('url', songId) : (t.url || ''),
        cover: picId ? mediaUrl('pic', picId) : (t.cover || '')
      });
    }
    return list;
  }

  function readState() {
    try {
      var raw = sessionStorage.getItem(CONFIG.storageKey);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveState(ap) {
    try {
      var idx = ap && ap.list ? ap.list.index : 0;
      sessionStorage.setItem(CONFIG.storageKey, JSON.stringify({ index: idx }));
    } catch (e) { /* 忽略隐私模式等异常 */ }
  }

  function mount(list) {
    if (!list.length || typeof APlayer === 'undefined') return;

    // 自己做一个吸底容器，内部用 APlayer 的普通（非 fixed）模式。
    // 原因：APlayer 的 fixed 模式会隐藏 .aplayer-info（标题/控制区），
    // 导致播放条只剩封面和折叠按钮、点开是空白。
    var wrap = document.createElement('div');
    wrap.id = 'post-player';
    document.body.appendChild(wrap);

    var el = document.createElement('div');
    wrap.appendChild(el);

    var ap = new APlayer({
      container: el,
      fixed: false,         // 关键：用普通模式，由外层容器负责吸底
      mini: false,
      autoplay: false,      // 浏览器会拦截自动播放，交给用户点
      theme: CONFIG.theme,
      loop: 'all',
      order: 'list',
      preload: 'none',      // 文章页不做预加载，省流量
      volume: CONFIG.volume,
      mutex: true,
      listFolded: true,     // 列表默认折叠，点控制区里的菜单图标展开
      listMaxHeight: 260,
      audio: list
    });

    // 恢复上次听的那首（保持暂停状态）
    var state = readState();
    if (state && typeof state.index === 'number' && state.index < list.length && state.index > 0) {
      try { ap.list.switch(state.index); } catch (e) {}
    }

    window.addEventListener('pagehide', function () { saveState(ap); });
    window.addEventListener('beforeunload', function () { saveState(ap); });
  }

  function boot() {
    addCss();
    if (typeof APlayer === 'undefined') {
      addScript('/aplayer/APlayer.min.js', fetchList);
    } else {
      fetchList();
    }
  }

  function fetchList() {
    if (typeof fetch !== 'function') return;
    fetch(listEndpoint(), { mode: 'cors', credentials: 'omit' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var list = normalize(data);
        if (list.length) mount(list);
      })
      .catch(function () { /* 接口不可用就静默跳过，不影响阅读 */ });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
