/*!
 * APlayer 播放器初始化 + 网易云歌单/专辑自动加载
 * 位置：source/aplayer/music.js（被 source/music/index.md 引用）
 *
 * 只需要改下面 SOURCE 里的 id：
 *   歌单：https://music.163.com/#/playlist?id=xxxx  → type: 'playlist', id: 'xxxx'
 *   专辑：https://music.163.com/#/album?id=xxxx     → type: 'album',    id: 'xxxx'
 *
 * 接口说明：网易云的音频直链带时效签名，必须运行时换取，不能硬编码。
 *   - 列表接口：专辑只有 api.i-meto.com 支持；歌单/单曲用 api.injahow.cn
 *   - 媒体接口：api.injahow.cn 负责把 song id 换成可播放直链、封面、歌词
 * 拉取失败时自动回退到 FALLBACK_LIST，页面不会空白。
 */
var SOURCE = {
  server: 'netease',                 // netease / tencent / kugou / baidu ...
  type: 'album',                     // album / playlist / song
  id: '45887',                       // ← 目标专辑/歌单 ID
  listApiForAlbum: 'https://api.i-meto.com/meting/api',
  mediaApi: 'https://api.injahow.cn/meting/'
};

// 接口不可用时的兜底曲目
var FALLBACK_LIST = [
  {
    name: '示例音乐 一',
    artist: 'SoundHelix',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    cover: '/img/avatar.jpg'
  },
  {
    name: '示例音乐 二',
    artist: 'SoundHelix',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    cover: '/img/avatar.jpg'
  }
];

(function () {
  'use strict';

  function createPlayer(el, list) {
    window.__aplayer = new APlayer({
      container: el,
      fixed: false,          // true = 吸底模式（固定在左下角）
      mini: false,           // true = 迷你模式
      autoplay: false,
      theme: '#4C8DE8',
      loop: 'all',           // all / one / none
      order: 'list',         // list / random
      preload: 'metadata',
      volume: 0.7,
      mutex: true,
      listFolded: false,
      listMaxHeight: 360,
      lrcType: 3,            // 歌词接口返回纯文本，配合 lrc 字段地址使用
      audio: list
    });
  }

  // 从 https://xxx/?server=netease&type=url&id=12345&auth=... 里取出 12345
  function parseId(url) {
    var m = /[?&]id=(\d+)/.exec(url || '');
    return m ? m[1] : '';
  }

  function mediaUrl(type, id) {
    return SOURCE.mediaApi + '?server=' + encodeURIComponent(SOURCE.server) +
      '&type=' + type + '&id=' + id;
  }

  function normalize(data) {
    var list = [];
    if (!Array.isArray(data)) return list;

    for (var i = 0; i < data.length; i++) {
      var t = data[i] || {};
      // 两套接口字段：name/artist/url/pic 与 title/author/url/pic
      var name = t.name || t.title || '';
      var artist = t.artist || t.author || '';
      var songId = parseId(t.url);
      var picId = parseId(t.pic || t.cover);

      if (!name) continue;

      list.push({
        name: name,
        artist: artist || '未知艺术家',
        // 音频、封面、歌词统一用媒体接口按 id 重新拼，保证直链有效
        url: songId ? mediaUrl('url', songId) : (t.url || ''),
        cover: picId ? mediaUrl('pic', picId) : (t.cover || ''),
        lrc: songId ? mediaUrl('lrc', songId) : ''
      });
    }
    return list;
  }

  function listEndpoint() {
    // 专辑：只有 i-meto 支持 album 类型；歌单/单曲：injnow 直接可用
    var base = SOURCE.type === 'album' ? SOURCE.listApiForAlbum : SOURCE.mediaApi;
    return base + '?server=' + encodeURIComponent(SOURCE.server) +
      '&type=' + encodeURIComponent(SOURCE.type) +
      '&id=' + encodeURIComponent(SOURCE.id);
  }

  function loadPlaylist(el) {
    if (typeof fetch !== 'function') {
      createPlayer(el, FALLBACK_LIST);
      return;
    }

    fetch(listEndpoint(), { mode: 'cors', credentials: 'omit' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var list = normalize(data);
        if (!list.length) throw new Error('empty list');
        createPlayer(el, list);
      })
      .catch(function (err) {
        // 接口失效 / 网络不通 / 内容为空时退回兜底列表，避免页面空白
        if (window.console && console.warn) {
          console.warn('[aplayer] 曲目加载失败，使用兜底列表：', err);
        }
        createPlayer(el, FALLBACK_LIST);
      });
  }

  function init() {
    var el = document.getElementById('aplayer');
    if (!el || typeof APlayer === 'undefined') return;
    if (el.classList.contains('aplayer')) return; // 避免重复初始化
    loadPlaylist(el);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
