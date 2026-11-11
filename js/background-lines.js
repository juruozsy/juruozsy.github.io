/*!
 * 背景动态线条特效（粒子连线，本地 Canvas 实现，无第三方依赖）
 * 位置：source/js/background-lines.js
 * 开关：删除 _config.butterfly.yml -> inject.bottom 里引用本文件的 <script> 即可
 */
(function () {
  'use strict';

  // ====== 可调参数 ======
  var CONFIG = {
    maxNodes: 90,        // 最大粒子数
    areaPerNode: 16000,  // 每多少像素面积生成一个粒子（越小越密）
    linkDist: 130,       // 两点间连线的最大距离
    mouseDist: 170,      // 鼠标吸引半径
    speed: 0.35,         // 粒子漂移速度
    dotSize: [1, 2],     // 粒子半径范围
    zIndex: -1,          // 层级：-1 = 背景之上、卡片之下
    mobile: true,
    colors: {
      light: '76,141,232',   // 浅色模式：主题蓝
      dark: '140,185,255'    // 深色模式：偏亮的蓝
    }
  };

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!CONFIG.mobile && 'ontouchstart' in window) return;

  var canvas = document.createElement('canvas');
  canvas.id = 'bg-lines-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;left:0;top:0;width:100%;height:100%;' +
    'pointer-events:none;z-index:' + CONFIG.zIndex + ';';

  var ctx = null;
  var nodes = [];
  var width = 0;
  var height = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var rafId = null;
  var mouse = { x: -9999, y: -9999, active: false };

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function isDark() {
    var attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark') return true;
    if (attr === 'light') return false;
    return !!(darkQuery && darkQuery.matches);
  }

  function nodeCount() {
    var base = Math.round((width * height) / CONFIG.areaPerNode);
    return Math.max(24, Math.min(CONFIG.maxNodes, base));
  }

  function makeNode() {
    return {
      x: rand(0, width),
      y: rand(0, height),
      vx: rand(-CONFIG.speed, CONFIG.speed),
      vy: rand(-CONFIG.speed, CONFIG.speed),
      r: rand(CONFIG.dotSize[0], CONFIG.dotSize[1])
    };
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var target = nodeCount();
    while (nodes.length < target) nodes.push(makeNode());
    if (nodes.length > target) nodes.length = target;
  }

  function step() {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];

      // 鼠标附近的粒子轻微避让，增加互动感
      if (mouse.active) {
        var mdx = n.x - mouse.x;
        var mdy = n.y - mouse.y;
        var md = Math.sqrt(mdx * mdx + mdy * mdy);
        if (md > 0 && md < CONFIG.mouseDist) {
          var push = (CONFIG.mouseDist - md) / CONFIG.mouseDist * 0.06;
          n.vx += (mdx / md) * push;
          n.vy += (mdy / md) * push;
        }
      }

      n.x += n.vx;
      n.y += n.vy;

      // 速度阻尼，避免被推开后越飞越快
      n.vx *= 0.995;
      n.vy *= 0.995;

      // 边界反弹
      if (n.x < 0 || n.x > width) {
        n.vx = -n.vx;
        n.x = n.x < 0 ? 0 : width;
      }
      if (n.y < 0 || n.y > height) {
        n.vy = -n.vy;
        n.y = n.y < 0 ? 0 : height;
      }
    }
  }

  function render(color, dotAlpha) {
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1;

    // 点与点之间的连线
    for (var i = 0; i < nodes.length; i++) {
      var a = nodes[i];
      for (var j = i + 1; j < nodes.length; j++) {
        var b = nodes[j];
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var dist2 = dx * dx + dy * dy;
        var max = CONFIG.linkDist * CONFIG.linkDist;
        if (dist2 < max) {
          var alpha = (1 - dist2 / max) * 0.58;
          ctx.strokeStyle = 'rgba(' + color + ',' + alpha + ')';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // 鼠标与附近粒子的连线
    if (mouse.active) {
      for (var k = 0; k < nodes.length; k++) {
        var c = nodes[k];
        var mx = c.x - mouse.x;
        var my = c.y - mouse.y;
        var d2 = mx * mx + my * my;
        var mmax = CONFIG.mouseDist * CONFIG.mouseDist;
        if (d2 < mmax) {
          var ma = (1 - d2 / mmax) * 0.3;
          ctx.strokeStyle = 'rgba(' + color + ',' + ma + ')';
          ctx.beginPath();
          ctx.moveTo(mouse.x, mouse.y);
          ctx.lineTo(c.x, c.y);
          ctx.stroke();
        }
      }
    }

    // 粒子本体
    for (var q = 0; q < nodes.length; q++) {
      var p = nodes[q];
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + color + ',' + dotAlpha + ')';
      ctx.fill();
    }
  }

  function frame() {
    var dark = isDark();
    step();
    render(dark ? CONFIG.colors.dark : CONFIG.colors.light, dark ? 0.68 : 0.6);
    rafId = window.requestAnimationFrame(frame);
  }

  function start() {
    if (rafId === null) rafId = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function init() {
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    document.body.appendChild(canvas);
    resize();

    // 减少动态效果时只画一帧静态图，不做动画
    if (reduceMotion) {
      var dark = isDark();
      render(dark ? CONFIG.colors.dark : CONFIG.colors.light, 0.5);
      window.addEventListener('resize', function () {
        resize();
        var d = isDark();
        render(d ? CONFIG.colors.dark : CONFIG.colors.light, 0.5);
      });
      return;
    }

    start();

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        resize();
      }, 150);
    });

    document.addEventListener('pointermove', function (e) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    }, { passive: true });

    document.addEventListener('pointerleave', function () {
      mouse.active = false;
    }, { passive: true });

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
