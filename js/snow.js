/*!
 * 雪花特效（本地 Canvas 实现，无第三方依赖）
 * 位置：source/js/snow.js
 * 开关：删除 _config.butterfly.yml -> inject.bottom 里引用本文件的 <script> 即可
 */
(function () {
  'use strict';

  // ====== 可调参数 ======
  var CONFIG = {
    maxFlakes: 90,        // 桌面端最大雪花数量（窗口越大越接近该值）
    opacity: 0.85,        // 画布整体透明度
    zIndex: 10,           // 层级（必须大于 0 才能显示在内容之上）
    wind: 0.35,           // 横向漂移强度
    fallSpeed: [0.25, 0.9] // 下落速度范围（px/帧）
  };

  // 用户开启"减少动态效果"时直接不渲染，照顾无障碍与省电
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  var canvas = document.createElement('canvas');
  canvas.id = 'snow-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;left:0;top:0;width:100%;height:100%;' +
    'pointer-events:none;z-index:' + CONFIG.zIndex + ';' +
    'opacity:' + CONFIG.opacity + ';transition:opacity .4s ease;';

  var ctx = null;
  var flakes = [];
  var width = 0;
  var height = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var rafId = null;
  var running = false;
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function targetCount() {
    var w = window.innerWidth;
    if (w < 768) return Math.round(CONFIG.maxFlakes * 0.28);
    if (w < 1200) return Math.round(CONFIG.maxFlakes * 0.6);
    return CONFIG.maxFlakes;
  }

  function createFlake(anywhere) {
    // 半径越大，下落越快、越通透，更接近真实雪花的层次感
    var r = rand(1, 2.6);
    return {
      x: rand(0, width),
      y: anywhere ? rand(-height, height) : rand(-height, -6),
      r: r,
      speed: rand(CONFIG.fallSpeed[0], CONFIG.fallSpeed[1]) * (r / 2 + 0.5),
      sway: rand(0.4, 1.2),
      phase: rand(0, Math.PI * 2),
      alpha: rand(0.35, 0.85)
    };
  }

  function isDark() {
    var el = document.documentElement;
    var attr = el.getAttribute('data-theme');
    if (attr === 'dark') return true;
    if (attr === 'light') return false;
    // 跟随系统时按系统偏好判断
    return !!(darkQuery && darkQuery.matches);
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var target = targetCount();
    while (flakes.length < target) flakes.push(createFlake(true));
    if (flakes.length > target) flakes.length = target;
  }

  function draw() {
    if (!running) return;
    ctx.clearRect(0, 0, width, height);

    // 深色模式用白色雪花，浅色模式用淡蓝灰，保证两种主题下都看得见
    var dark = isDark();
    var base = dark ? '255,255,255' : '130,170,235';

    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.phase += 0.01 * f.sway;
      f.y += f.speed;
      f.x += Math.sin(f.phase) * CONFIG.wind + 0.1;

      if (f.y > height + 6) {
        f.y = -6;
        f.x = rand(0, width);
      }
      if (f.x > width + 6) f.x = -6;
      if (f.x < -6) f.x = width + 6;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + base + ',' + f.alpha + ')';
      ctx.fill();
    }

    rafId = window.requestAnimationFrame(draw);
  }

  function start() {
    if (running) return;
    running = true;
    draw();
  }

  function stop() {
    running = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function init() {
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    document.body.appendChild(canvas);
    resize();
    start();

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        resize();
      }, 150);
    });

    // 页面不可见时暂停，省电
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
