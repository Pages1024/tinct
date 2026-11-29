/* =========================================================================
   Tinct. 个人网站 — 交互脚本
   纯原生 JavaScript，无任何依赖。按功能分块，每块都能独立看懂。

   目录：
   01 工具函数      02 顶部进度条与导航状态   03 移动端抽屉菜单
   04 滚动淡入      05 Hero 粒子背景          06 首屏打字机
   07 复制到剪贴板  08 问卷星留言板          09 回到顶部      10 页脚年份
   ========================================================================= */
(function () {
  'use strict';

  /* ------------------------------------------------------- 01 工具函数 */
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /** 用户是否开启了系统级「减少动态效果」 */
  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** 节流：让高频事件（滚动/缩放）不至于每帧都执行回调 */
  function throttle(fn, wait = 120) {
    let last = 0, timer = null;
    return function (...args) {
      const now = Date.now();
      const remain = wait - (now - last);
      if (remain <= 0) {
        last = now;
        fn.apply(this, args);
      } else if (!timer) {
        timer = setTimeout(() => {
          last = Date.now();
          timer = null;
          fn.apply(this, args);
        }, remain);
      }
    };
  }

  /** 轻提示气泡 */
  const toastEl = $('#toast');
  let toastTimer = null;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2200);
  }

  /* ------------------------------------- 02 顶部进度条 & 导航栏状态 */
  const nav = $('#nav');
  const progressBar = $('#progressBar');
  const sections = $$('main section[id]');
  const navLinks = $$('[data-nav]');

  function onScroll() {
    const y = window.scrollY || document.documentElement.scrollTop;

    // 导航栏背景（滚动超过 8px 才生效，避免顶部闪烁）
    if (nav) nav.classList.toggle('is-stuck', y > 8);

    // 阅读进度（0% → 100%）
    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0;
      progressBar.style.width = pct + '%';
    }

    // 当前所处区块 → 高亮对应导航项
    const line = y + window.innerHeight * 0.32;
    let currentId = sections.length ? sections[0].id : '';
    for (const sec of sections) {
      if (sec.offsetTop <= line) currentId = sec.id;
    }
    navLinks.forEach((a) => {
      a.classList.toggle('is-active', a.getAttribute('href') === '#' + currentId);
    });

    // 回到顶部按钮
    if (toTop) toTop.classList.toggle('is-on', y > 560);
  }

  /* --------------------------------------------- 03 移动端抽屉菜单 */
  const burger = $('#burger');
  const drawer = $('#drawer');
  const backdrop = $('#drawerBackdrop');
  let lastFocused = null;

  function openDrawer() {
    if (!drawer || !burger) return;
    lastFocused = document.activeElement;
    drawer.hidden = false;
    backdrop.hidden = false;
    // 下一帧再加类，保证 transition 能触发
    requestAnimationFrame(() => {
      drawer.classList.add('is-open');
      backdrop.classList.add('is-open');
    });
    burger.classList.add('is-open');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', '关闭菜单');
    document.body.style.overflow = 'hidden';
    const first = drawer.querySelector('a, button');
    if (first) first.focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (!drawer || !burger || drawer.hidden) return;
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', '打开菜单');
    document.body.style.overflow = '';
    // 等动画播完再真正隐藏
    setTimeout(() => {
      drawer.hidden = true;
      backdrop.hidden = true;
    }, 340);
    if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
  }

  if (burger) {
    burger.addEventListener('click', () => {
      drawer.classList.contains('is-open') ? closeDrawer() : openDrawer();
    });
  }
  if (backdrop) backdrop.addEventListener('click', closeDrawer);
  // 点击菜单里的链接后自动关闭
  if (drawer) $$('a', drawer).forEach((a) => a.addEventListener('click', closeDrawer));

  // ESC 关闭 + 键盘焦点锁定在抽屉内
  document.addEventListener('keydown', (e) => {
    if (!drawer || drawer.hidden) return;

    if (e.key === 'Escape') { closeDrawer(); return; }

    if (e.key === 'Tab') {
      const focusable = $$('a, button', drawer).filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  });

  // 视口变宽（回到桌面端布局）时收起抽屉，避免状态错乱
  window.addEventListener('resize', throttle(() => {
    if (window.innerWidth > 760) closeDrawer();
  }, 200));

  /* --------------------------------------------------- 04 滚动淡入 */
  const revealEls = $$('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        // 同一组元素做一点错位延迟，观感更自然
        const delay = Number(el.dataset.delay || 0);
        setTimeout(() => el.classList.add('is-in'), delay);
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });

    revealEls.forEach((el, i) => {
      // 项目/联系区里成组的元素依次出现
      if (!el.dataset.delay && el.matches('.card, .contact-card')) el.dataset.delay = String((i % 4) * 70);
      io.observe(el);
    });
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
  }

  /* ------------------------------------------- 05 Hero 粒子背景 */
  (function heroCanvas() {
    const canvas = $('#heroCanvas');
    if (!canvas || prefersReducedMotion()) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = 1, w = 0, h = 0, dots = [], rafId = null, running = false;

    const COLOR_DOT  = 'rgba(125, 211, 252, 0.85)';
    const COLOR_LINE = '38, 189, 248';

    function resize() {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2); // 限制到 2x，兼顾清晰度与性能
      w = rect.width;
      h = rect.height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }

    function build() {
      // 粒子数量按面积自适应，手机端自动变少
      const count = Math.round(Math.min(78, Math.max(24, (w * h) / 16000)));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        r: Math.random() * 1.6 + 0.7
      }));
    }

    const LINK_DIST = 132; // 超过这个距离就不连线，避免画面过乱

    function draw() {
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        d.x += d.vx;
        d.y += d.vy;

        // 碰到边界反弹
        if (d.x < 0 || d.x > w) d.vx *= -1;
        if (d.y < 0 || d.y > h) d.vy *= -1;

        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = COLOR_DOT;
        ctx.fill();

        // 近邻连线：越近越亮
        for (let j = i + 1; j < dots.length; j++) {
          const o = dots[j];
          const dx = d.x - o.x, dy = d.y - o.y;
          const dist = Math.hypot(dx, dy);
          if (dist < LINK_DIST) {
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(' + COLOR_LINE + ',' + (0.16 * (1 - dist / LINK_DIST)).toFixed(3) + ')';
            ctx.lineWidth = 1;
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(o.x, o.y);
            ctx.stroke();
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    }

    function start() {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(draw);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    }

    resize();
    start();

    window.addEventListener('resize', throttle(resize, 220));

    // 首屏滚出视口 / 切到后台时暂停，省电省 CPU
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        entry.isIntersecting && !document.hidden ? start() : stop();
      }, { threshold: 0 }).observe(canvas);
    }
    document.addEventListener('visibilitychange', () => {
      document.hidden ? stop() : start();
    });
  })();

  /* --------------------------------------------- 06 首屏打字机 */
  (function typewriter() {
    const el = $('#typeWriter');
    if (!el) return;

    const WORDS = ['C++ 学习者', '网页开发爱好者', '工具制造者', '初中生'];

    // 开了「减少动态效果」就只显示第一个词，不做逐字动画
    if (prefersReducedMotion()) { el.textContent = WORDS[0]; return; }

    let wordIndex = 0, charIndex = 0, deleting = false;

    function tick() {
      const word = WORDS[wordIndex];

      if (!deleting) {
        charIndex++;
        el.textContent = word.slice(0, charIndex);
        if (charIndex === word.length) {
          deleting = true;
          return setTimeout(tick, 1500); // 打完停一下
        }
      } else {
        charIndex--;
        el.textContent = word.slice(0, charIndex);
        if (charIndex === 0) {
          deleting = false;
          wordIndex = (wordIndex + 1) % WORDS.length;
        }
      }
      setTimeout(tick, deleting ? 45 : 95);
    }

    // 页面切到后台时停止输入，回来再继续（省 CPU，避免回到前台疯狂补帧）
    let paused = false;
    document.addEventListener('visibilitychange', () => { paused = document.hidden; });
    const guarded = function () {
      if (paused) return setTimeout(guarded, 400);
      tick();
    };
    setTimeout(guarded, 700);
  })();

  /* ------------------------------------------ 07 复制到剪贴板 */
  function copyText(text) {
    // 现代浏览器优先用 Clipboard API（需要 https 或 localhost）
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    // 兜底：临时 textarea + execCommand（file:// 打开时也能用）
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy') ? resolve() : reject(new Error('copy failed'));
      } catch (err) {
        reject(err);
      } finally {
        document.body.removeChild(ta);
      }
    });
  }

  $$('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const value = btn.getAttribute('data-copy');
      copyText(value)
        .then(() => toast('已复制：' + value))
        .catch(() => toast('复制失败，请手动选择：' + value));
    });
  });

  /* --------------------------------------- 08 问卷星留言板 */
  (function surveyBoard() {
    const board = $('#survey');
    if (!board) return;

    // 问卷链接写在 HTML 的 data-wjx-url 上，改的时候不用进 JS 文件
    const url = (board.getAttribute('data-wjx-url') || '').trim();
    const modeAttr = (board.getAttribute('data-wjx-mode') || 'auto').trim().toLowerCase();

    const idle = $('#surveyIdle');
    const wrap = $('#surveyFrameWrap');
    const fallback = $('#surveyFallback');
    const hint = $('#surveyHint');
    const startBtn = $('#surveyStart');   // 内嵌模式：点了才注入 iframe
    const goBtn = $('#surveyGo');         // 跳转模式：直接新标签页打开
    const modeNote = $('#surveyModeNote');
    const inlineLink = $('#surveyOpenInline');

    /* 判断这条链接能不能安全地 iframe 嵌入。

       背景：问卷星主站返回 X-Frame-Options: SAMEORIGIN，
       普通分享链接（/vm/xxx.aspx）直接塞进 iframe 会被浏览器挡掉、显示空白。
       官方另外提供了「iframe 嵌入代码」，其 src 带 source=iframe 参数，
       才是被允许跨站嵌入的那一个。所以这里按链接特征分两种模式。 */
    const EMBED_RE = /[?&]source=iframe\b|wjx\.cn\/jq\/|sojump\.com\/jq\//i;

    function resolveMode() {
      if (modeAttr === 'embed' || modeAttr === 'link') return modeAttr; // 手动指定优先
      return EMBED_RE.test(url) ? 'embed' : 'link';                     // 默认自动判断
    }

    /* 情况一：还没填问卷链接 → 换成兜底联系方式，别给人看一个空框 */
    if (!url) {
      if (idle) idle.hidden = true;
      if (hint) hint.hidden = true;
      if (fallback) fallback.hidden = false;
      return;
    }

    /* 所有「在新窗口打开」的链接统一指向问卷 */
    $$('.js-wjx-open', board).forEach((a) => { a.href = url; });

    const mode = resolveMode();

    /* ---------- 模式 B：跳转模式（最稳，手机体验也更好） ---------- */
    if (mode === 'link') {
      if (startBtn) startBtn.hidden = true;
      if (goBtn) {
        goBtn.hidden = false;
        goBtn.href = url;
      }
      // 大按钮本身已经是「新窗口打开」，下面那条小链接就多余了
      if (inlineLink) inlineLink.hidden = true;
      if (modeNote) modeNote.hidden = false;
      return;
    }

    /* ---------- 模式 A：内嵌模式 ---------- */
    if (goBtn) goBtn.hidden = true;
    if (startBtn) startBtn.hidden = false;   // HTML 里两个按钮默认都藏起来，这里放开内嵌那个

    if (!startBtn || !wrap) return;

    startBtn.addEventListener('click', () => {
      if (wrap.dataset.loaded === '1') return; // 只加载一次
      wrap.dataset.loaded = '1';

      const loader = document.createElement('div');
      loader.className = 'survey__loading';
      loader.textContent = '问卷加载中…';

      const iframe = document.createElement('iframe');
      iframe.className = 'survey__frame';
      iframe.src = url;
      iframe.title = '留言问卷（问卷星）';
      iframe.setAttribute('loading', 'lazy');

      let done = false;
      iframe.addEventListener('load', () => { done = true; loader.remove(); });

      // 网络慢，或者问卷星被浏览器策略拦了，都别让人对着空白干等
      setTimeout(() => {
        if (!done && loader.isConnected) {
          loader.textContent = '加载有点慢，可以直接点上方「在新窗口打开」';
        }
      }, 9000);

      wrap.appendChild(loader);
      wrap.appendChild(iframe);

      idle.hidden = true;
      wrap.hidden = false;
    });
  })();

  /* --------------------------------------------- 09 回到顶部 */
  const toTop = $('#toTop');
  if (toTop) {
    toTop.addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth'
      });
    });
  }

  /* --------------------------------------------- 10 页脚年份 */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* --------------------------------------------- 启动滚动逻辑 */
  window.addEventListener('scroll', throttle(onScroll, 90), { passive: true });
  window.addEventListener('resize', throttle(onScroll, 200));
  onScroll(); // 首次进入（例如带 #hash 刷新）时立即同步一次状态
})();
