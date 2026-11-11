/*!
 * 全站代码雨特效（Matrix 风格，本地 Canvas 实现，无第三方依赖）
 * 位置：source/js/code-rain.js
 * 所有页面生效，用来替代原来的封面照片（页面没有 #page-header 时自动跳过）。
 * 开关：删除 _config.butterfly.yml -> inject.bottom 里引用本文件的 <script> 即可
 */
(function () {
  'use strict';

  // ====== 可调参数 ======
  var CONFIG = {
    fontSize: 18,      // 字符大小（px），越小列越多越密
    speed: 1.0,        // 整体下落速度倍率
    fade: 0.06,        // 拖尾残留（0~1，越小拖尾越长）
    maxFps: 45,        // 帧率上限，省电
    headColor: '216,255,236', // 头部字符颜色（RGB）
    bgColor: '5,7,11',        // 画布底色（RGB），需与 header 背景一致
    zIndex: 0          // 画布层级（标题、导航在它之上）
  };

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  // 字符集：片假名 + 数字 + 符号，经典 Matrix 味道
  var CHARS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホ0123456789ABCDEF{}[]<>/\\|=+-*&^%$#@!?;:';

  function pickChar() {
    return CHARS.charAt(Math.floor(Math.random() * CHARS.length));
  }

  ready(function () {
    var header = document.getElementById('page-header');
    if (!header) return;

    // 去掉原来的横幅照片，换成深色底
    header.style.backgroundImage = 'none';
    header.style.backgroundColor = 'rgb(' + CONFIG.bgColor + ')';
    header.classList.add('code-rain-header');

    var canvas = document.createElement('canvas');
    canvas.id = 'code-rain-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:absolute;left:0;top:0;width:100%;height:100%;' +
      'pointer-events:none;z-index:' + CONFIG.zIndex + ';';
    header.insertBefore(canvas, header.firstChild);

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var width = 0;
    var height = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var columns = 0;
    var drops = [];
    var speeds = [];
    var rafId = null;
    var lastTime = 0;
    var visible = true;

    function resize() {
      width = header.clientWidth || window.innerWidth;
      height = header.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      columns = Math.max(1, Math.floor(width / CONFIG.fontSize));
      drops = new Array(columns);
      speeds = new Array(columns);
      for (var i = 0; i < columns; i++) {
        // 大部分列直接在屏幕内随机起步，保证打开页面立刻有雨；少量从上方落下补充节奏
        drops[i] = Math.random() < 0.75
          ? Math.random() * height
          : -Math.random() * height * 0.6;
        speeds[i] = (0.55 + Math.random() * 0.9) * CONFIG.speed;
      }

      // 先把画布底色铺满，避免第一帧闪白
      ctx.fillStyle = 'rgb(' + CONFIG.bgColor + ')';
      ctx.fillRect(0, 0, width, height);
      ctx.font = CONFIG.fontSize + 'px "Cascadia Code", "JetBrains Mono", Consolas, monospace';
      ctx.textBaseline = 'top';
    }

    function frame(now) {
      rafId = window.requestAnimationFrame(frame);
      if (!visible) return;
      if (now - lastTime < 1000 / CONFIG.maxFps) return;
      lastTime = now;

      // 半透明底色叠加，形成拖尾
      ctx.fillStyle = 'rgba(' + CONFIG.bgColor + ',' + CONFIG.fade + ')';
      ctx.fillRect(0, 0, width, height);

      for (var i = 0; i < columns; i++) {
        var x = i * CONFIG.fontSize;
        var y = drops[i];

        if (y > -CONFIG.fontSize) {
          var alpha = 0.7 + Math.random() * 0.3;
          ctx.fillStyle = 'rgba(' + CONFIG.headColor + ',' + alpha + ')';
          ctx.fillText(pickChar(), x, y);
        }

        drops[i] += speeds[i] * CONFIG.fontSize * 0.35;

        if (drops[i] > height + CONFIG.fontSize) {
          // 落到底部后随机延迟重生，让节奏更自然
          drops[i] = -Math.random() * height * 0.8;
          speeds[i] = (0.55 + Math.random() * 0.9) * CONFIG.speed;
        }
      }
    }

    function start() {
      if (rafId === null) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(frame);
      }
    }

    function stop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    resize();

    // 横幅高度可能随字体/图片加载而变化：尺寸真的变了才重新适配，避免重置雨滴
    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        if (header.clientWidth !== width || header.clientHeight !== height) {
          resize();
        }
      }).observe(header);
    }
    window.addEventListener('load', function () {
      if (header.clientWidth !== width || header.clientHeight !== height) {
        resize();
      }
    });

    if (reduceMotion) {
      // 减少动态效果：只画一帧静态的代码雨
      ctx.fillStyle = 'rgb(' + CONFIG.bgColor + ')';
      ctx.fillRect(0, 0, width, height);
      for (var i = 0; i < columns; i++) {
        for (var k = 0; k < 12; k++) {
          ctx.fillStyle = 'rgba(' + CONFIG.headColor + ',' + (0.1 + Math.random() * 0.5) + ')';
          ctx.fillText(pickChar(), i * CONFIG.fontSize, Math.random() * height);
        }
      }
    } else {
      start();
    }

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        resize();
      }, 150);
    });

    // 离开首屏（滚动到下方）时暂停，省 CPU
    // 注意：不用 IntersectionObserver——它在首屏首帧容易误判为不可见导致画面空转
    function headerVisible() {
      var rect = header.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < (window.innerHeight || 0);
    }
    window.addEventListener('scroll', function () {
      visible = headerVisible();
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    });
  });
})();
