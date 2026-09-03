/* ============================================================================
   SKY Corporate Services — interactive gold-and-blue fluid backdrop
   ----------------------------------------------------------------------------
   Dye is injected along the pointer's path and then advected: every frame the
   previous frame is redrawn slightly scaled and offset by a slow-turning drift,
   which smears the dye into plumes the way a fluid solver would, at a fraction
   of the cost. Runs on a plain 2D context, so there is no WebGL dependency and
   nothing to fall back from.

   Attaches to every <canvas class="fluid-canvas">. Pauses when scrolled out of
   view or when the tab is hidden, and does not run at all if the visitor has
   asked for reduced motion.
   ========================================================================== */
(function () {
  'use strict';

  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* the brand gold and the logo blue, interleaved so the two hues braid
     through each other as the dye spreads */
  var TONES = [
    [255, 214, 138],   // gold
    [ 92, 146, 255],   // blue
    [244, 190,  95],   // gold
    [ 46,  98, 245],   // blue
    [255, 236, 196],   // pale gold
    [148, 190, 255],   // pale blue
    [214, 154,  54],   // deep gold
    [ 18,  66, 220],   // deep blue
  ];

  function Fluid(canvas) {
    var ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0;
    var blobs = [];
    var pointer = { x: 0, y: 0, px: 0, py: 0, active: false, moved: false };
    var t = 0;
    var running = false, visible = true, raf = 0;

    function resize() {
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      w = Math.round(r.width);
      h = Math.round(r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // seed so the panel is never a flat empty rectangle before first input
      for (var i = 0; i < 22; i++) {
        spawn(w * (0.06 + 0.88 * (i / 22)), h * (0.34 + 0.38 * Math.sin(i * 1.7)), 0, 0, 1.5);
      }
    }

    function spawn(x, y, vx, vy, scale) {
      var tone = TONES[(Math.abs(Math.round(x + y + t)) % TONES.length)];
      blobs.push({
        x: x, y: y,
        vx: vx * 0.30, vy: vy * 0.30,
        r: (24 + Math.abs(vx + vy) * 1.15) * (scale || 1),
        life: 1,
        decay: 0.0085 + Math.random() * 0.007,
        c: tone,
      });
      if (blobs.length > 300) blobs.splice(0, blobs.length - 300);
    }

    function frame() {
      raf = 0;
      if (!running || !visible) return;
      draw();
      raf = requestAnimationFrame(frame);
    }

    function draw() {
      t += 1;

      // advection: the previous frame, nudged and grown a touch, is what makes
      // the dye smear instead of simply fading in place
      var drift = t * 0.0034;
      ctx.save();
      ctx.globalAlpha = 0.938;
      // 'copy' replaces the surface rather than compositing onto it, so the
      // alpha genuinely scales down each frame. With 'source-over' the old
      // frame would blend onto itself and the canvas would saturate opaque.
      ctx.globalCompositeOperation = 'copy';
      ctx.translate(w / 2 + Math.cos(drift) * 1.5, h / 2 + Math.sin(drift * 1.3) * 1.1);
      ctx.scale(1.0135, 1.0135);
      ctx.translate(-w / 2, -h / 2);
      ctx.filter = 'blur(0.4px)';
      ctx.drawImage(canvas, 0, 0, w, h);
      ctx.filter = 'none';
      ctx.restore();

      // idle life, so the surface still moves when nobody is touching it
      if (t % 11 === 0) {
        var a = t * 0.013;
        spawn(w * (0.5 + 0.42 * Math.cos(a)), h * (0.5 + 0.36 * Math.sin(a * 1.27)),
              Math.cos(a) * 14, Math.sin(a) * 14, 1.25);
      }

      ctx.globalCompositeOperation = 'lighter';
      for (var i = blobs.length - 1; i >= 0; i--) {
        var b = blobs[i];
        b.x += b.vx; b.y += b.vy;
        b.vx *= 0.945; b.vy *= 0.945;
        b.r *= 1.019;
        b.life -= b.decay;
        if (b.life <= 0) { blobs.splice(i, 1); continue; }

        var alpha = b.life * b.life * 0.34;
        var g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, 'rgba(' + b.c[0] + ',' + b.c[1] + ',' + b.c[2] + ',' + alpha.toFixed(3) + ')');
        g.addColorStop(0.55, 'rgba(' + b.c[0] + ',' + b.c[1] + ',' + b.c[2] + ',' + (alpha * 0.34).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + b.c[0] + ',' + b.c[1] + ',' + b.c[2] + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function start() { if (!running) { running = true; if (!raf) raf = requestAnimationFrame(frame); } }
    function stop() { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    function pointerMove(cx, cy) {
      var r = canvas.getBoundingClientRect();
      var x = cx - r.left, y = cy - r.top;
      if (x < -60 || y < -60 || x > r.width + 60 || y > r.height + 60) return;
      if (!pointer.active) { pointer.px = x; pointer.py = y; pointer.active = true; }
      var dx = x - pointer.px, dy = y - pointer.py;
      var dist = Math.sqrt(dx * dx + dy * dy);
      // lay dye along the whole path so a fast flick still draws a continuous streak
      var steps = Math.min(12, Math.max(1, Math.round(dist / 12)));
      for (var i = 1; i <= steps; i++) {
        spawn(pointer.px + dx * (i / steps), pointer.py + dy * (i / steps), dx, dy, 1);
      }
      pointer.px = x; pointer.py = y;
      pointer.moved = true;
    }

    // --- wiring -------------------------------------------------------------
    var host = canvas.closest('.fluid-wrap') || canvas.parentElement || canvas;
    var listenTarget = host.closest('section') || host;

    listenTarget.addEventListener('pointermove', function (e) { pointerMove(e.clientX, e.clientY); }, { passive: true });
    listenTarget.addEventListener('pointerleave', function () { pointer.active = false; }, { passive: true });
    listenTarget.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches[0]) pointerMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    window.addEventListener('resize', debounce(resize, 180), { passive: true });
    window.addEventListener('load', resize, { passive: true });
    // the hero grows as webfonts settle, so track the box rather than relying on
    // a window resize that may never come
    if ('ResizeObserver' in window) new ResizeObserver(debounce(resize, 120)).observe(canvas);
    document.addEventListener('visibilitychange', function () {
      visible = !document.hidden;
      if (visible) start(); else stop();
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { en.isIntersecting ? start() : stop(); });
      }, { threshold: 0 }).observe(canvas);
    }

    resize();
    start();
    // `step` renders a single frame independently of rAF — used to verify the
    // render path in environments where the tab never becomes visible
    canvas.__skyFluid = { spawn: spawn, step: draw, blobs: function () { return blobs.length; }, resize: resize };
  }

  function debounce(fn, ms) {
    var id;
    return function () { clearTimeout(id); id = setTimeout(fn, ms); };
  }

  function init() {
    var nodes = document.querySelectorAll('canvas.fluid-canvas');
    if (!nodes.length) return;
    if (REDUCED) {
      // the CSS gradient underneath already carries the look; skip the motion
      [].forEach.call(nodes, function (c) { c.style.display = 'none'; });
      return;
    }
    [].forEach.call(nodes, Fluid);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
