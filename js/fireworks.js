/*!
 * 鼠标点击烟花爆炸特效（本地 Canvas 实现，无第三方依赖）
 * 位置：source/js/fireworks.js
 * 开关：删除 _config.butterfly.yml -> inject.bottom 里引用本文件的 <script> 即可
 */
(function () {
  'use strict';

  // ====== 可调参数 ======
  var CONFIG = {
    particlesPerBurst: 70, // 每次爆炸的粒子数
    maxParticles: 1400,    // 全局粒子上限（防止连点卡顿）
    gravity: 0.05,         // 重力加速度
    friction: 0.978,       // 空气阻力（越大刹车越慢）
    speed: [2.2, 8.5],     // 初速度范围（越大炸得越快、范围越广）
    size: [1, 2.4],        // 粒子大小范围
    mobile: true,          // 移动端是否启用（点击/触摸都能触发）
    zIndex: 9999
  };

  // 用户开启"减少动态效果"时直接不渲染
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  if (!CONFIG.mobile && ('ontouchstart' in window)) {
    return;
  }

  var canvas = document.createElement('canvas');
  canvas.id = 'fireworks-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;left:0;top:0;width:100%;height:100%;' +
    'pointer-events:none;z-index:' + CONFIG.zIndex + ';';

  var ctx = null;
  var particles = [];
  var width = 0;
  var height = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var rafId = null;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function burst(x, y) {
    // 主爆炸 + 一圈稍慢的"余烬"，层次更像真烟花
    var hue = Math.floor(rand(0, 360));
    var total = CONFIG.particlesPerBurst;
    for (var i = 0; i < total; i++) {
      var angle = rand(0, Math.PI * 2);
      var speed = i < total * 0.7 ? rand(CONFIG.speed[0], CONFIG.speed[1]) : rand(0.4, 1.6);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: rand(CONFIG.size[0], CONFIG.size[1]),
        life: 1,
        decay: rand(0.016, 0.032),
        hue: hue + rand(-28, 28)
      });
    }
    // 超出上限时丢掉最老的粒子
    if (particles.length > CONFIG.maxParticles) {
      particles.splice(0, particles.length - CONFIG.maxParticles);
    }

    if (!rafId) {
      rafId = window.requestAnimationFrame(draw);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];

      p.vx *= CONFIG.friction;
      p.vy = p.vy * CONFIG.friction + CONFIG.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > height + 40) {
        particles.splice(i, 1);
        continue;
      }

      // 用一小段线段模拟拖尾
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 1.2, p.y - p.vy * 1.2);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = 'hsla(' + p.hue + ', 100%, ' + (62 + (1 - p.life) * 12) + '%, ' + (p.life * 0.9) + ')';
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'source-over';

    if (particles.length) {
      rafId = window.requestAnimationFrame(draw);
    } else {
      rafId = null;
      ctx.clearRect(0, 0, width, height);
    }
  }

  function onPointerDown(e) {
    // 忽略右键/中键和绘制区域外的点击
    if (e.button !== undefined && e.button !== 0) return;
    burst(e.clientX, e.clientY);
  }

  function init() {
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    document.body.appendChild(canvas);
    resize();

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        resize();
      }, 150);
    });

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
