/* =====================================================================
   Ayobami Shoyombo | Portfolio
   Menu toggle · scroll reveals · page-transition loader
   ===================================================================== */
(function () {
  'use strict';

  var body = document.body;

  /* ---------- Billie Jean hover floor ---------- */
  var billieFloor = document.getElementById('billieFloor');
  var billieTile = billieFloor && billieFloor.querySelector('.billie-floor__tile');
  var activeFloorCell = '';
  var queuedFloorCell = '';
  var queuedFloorX = 0;
  var queuedFloorY = 0;
  var floorFadeTimer = null;
  var isFloorFading = false;

  function lightQueuedFloorCell() {
    if (!billieTile || !queuedFloorCell) return;
    billieTile.style.setProperty('--floor-x', queuedFloorX + 'px');
    billieTile.style.setProperty('--floor-y', queuedFloorY + 'px');
    activeFloorCell = queuedFloorCell;
    queuedFloorCell = '';
    isFloorFading = false;
    requestAnimationFrame(function () {
      billieTile.classList.add('is-lit');
    });
  }

  function lightFloorCell(x, y) {
    if (!billieTile) return;
    var unit = billieTile.getBoundingClientRect().width || Math.max(48, Math.min(88, window.innerWidth * 0.05));
    var floorX = Math.floor(x / unit) * unit;
    var floorY = Math.floor(y / unit) * unit;
    var cell = floorX + ':' + floorY;
    if (cell === activeFloorCell || cell === queuedFloorCell) return;
    queuedFloorCell = cell;
    queuedFloorX = floorX;
    queuedFloorY = floorY;

    if (isFloorFading) return;

    if (!billieTile.classList.contains('is-lit')) {
      lightQueuedFloorCell();
      return;
    }

    billieTile.classList.remove('is-lit');
    activeFloorCell = '';
    isFloorFading = true;
    if (floorFadeTimer) clearTimeout(floorFadeTimer);
    floorFadeTimer = setTimeout(lightQueuedFloorCell, 400);
  }

  document.addEventListener('pointermove', function (event) {
    lightFloorCell(event.clientX, event.clientY);
  }, { passive: true });

  /* ---------- Mobile menu ---------- */
  var toggle = document.getElementById('menuToggle');
  var menu   = document.getElementById('mobileMenu');

  function openMenu() {
    body.classList.add('menu-open');
    body.style.overflow = 'hidden';                 // lock scroll
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Close menu');
    menu.setAttribute('aria-hidden', 'false');
  }

  function closeMenu() {
    body.classList.remove('menu-open');
    body.style.overflow = '';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
    menu.setAttribute('aria-hidden', 'true');
  }

  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      body.classList.contains('menu-open') ? closeMenu() : openMenu();
    });

    // Close when a menu link is tapped
    menu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    // Close on Escape
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && body.classList.contains('menu-open')) closeMenu();
    });

    // Reset menu state if resized up to desktop
    window.addEventListener('resize', function () {
      if (window.innerWidth > 820 && body.classList.contains('menu-open')) closeMenu();
    });
  }

  /* ---------- Scroll reveals ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    reveals.forEach(function (el) {
      if (el.getBoundingClientRect().top >= window.innerHeight) el.classList.add('awaiting-reveal');
      io.observe(el);
    });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let openingActive = false;

  const visiblePreviews = new Set();
  const previewPositions = new WeakMap();
  const previews = document.querySelectorAll('video[data-preview-src]');
  function updatePreviews() {
    const canAnimate = !reducedMotion.matches && !openingActive &&
      !document.hidden && !document.querySelector('.video-lightbox[open]');
    for (const video of previews) {
      if (visiblePreviews.has(video) && canAnimate) {
        if (!video.hasAttribute('src')) {
          video.src = video.dataset.previewSrc;
          video.currentTime = previewPositions.get(video) || 0;
        }
        if (video.paused) video.play().catch(() => video.classList.remove('is-playing'));
      } else if (video.hasAttribute('src')) {
        video.pause();
        // Keep a fully buffered loop ready to resume. Cancel partial downloads
        // so the next visible project gets the connection.
        const buffered = video.buffered;
        const fullyBuffered = buffered.length === 1 && buffered.start(0) < 0.1 &&
          buffered.end(0) >= video.duration - 0.1;
        if (!fullyBuffered) {
          previewPositions.set(video, video.currentTime);
          video.classList.remove('is-playing');
          video.removeAttribute('src');
          video.load();
        }
      }
    }
  }
  if ('IntersectionObserver' in window && previews.length) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.25) visiblePreviews.add(entry.target);
        else visiblePreviews.delete(entry.target);
      }
      updatePreviews();
    }, { threshold: [0, 0.25] });
    for (const video of previews) {
      video.addEventListener('playing', () => video.classList.add('is-playing'));
      observer.observe(video);
    }
    reducedMotion.addEventListener('change', updatePreviews);
    document.addEventListener('visibilitychange', updatePreviews);
  }

  /* Keep the two original opening scenes in sequence. Give the dance the
     first request, then buffer the lighter title film while the dance plays. */
  const stage = document.getElementById('pageLoader');
  const intro = document.getElementById('introSequence');
  if (stage && intro && !reducedMotion.matches) {
    const dance = stage.querySelector('video');
    const titles = intro.querySelector('video');
    const fill = stage.querySelector('.loader-fill');
    const percent = stage.querySelector('.loader-percent');
    const danceSeconds = 11.37;
    let stallTimer;
    let dancing = true;
    openingActive = true;
    stage.classList.remove('is-hidden');
    dance.playbackRate = 1.1;

    function finishOpening() {
      if (!openingActive) return;
      openingActive = false;
      clearTimeout(stallTimer);
      stage.classList.add('is-hidden');
      intro.classList.add('is-hidden');
      intro.setAttribute('aria-hidden', 'true');
      dance.pause();
      titles.pause();
      updatePreviews();
    }
    function watchForStall() {
      clearTimeout(stallTimer);
      stallTimer = setTimeout(finishOpening, 6000);
    }
    function playTitles() {
      if (!openingActive || !dancing) return;
      dancing = false;
      dance.pause();
      stage.classList.add('is-hidden');
      intro.classList.remove('is-hidden');
      intro.setAttribute('aria-hidden', 'false');
      watchForStall();
      titles.play().catch(finishOpening);
    }
    dance.addEventListener('playing', () => {
      if (!openingActive) return;
      titles.preload = 'auto';
    }, { once: true });
    dance.addEventListener('timeupdate', () => {
      if (!openingActive || !dancing) return;
      watchForStall();
      const progress = Math.min(1, dance.currentTime / (danceSeconds * dance.playbackRate));
      fill.style.transform = 'scaleX(' + progress + ')';
      percent.textContent = Math.round(progress * 100) + '%';
      if (progress === 1) playTitles();
    });
    dance.addEventListener('ended', playTitles);
    dance.addEventListener('error', playTitles);
    titles.addEventListener('timeupdate', () => {
      if (openingActive && !dancing) watchForStall();
    });
    titles.addEventListener('ended', finishOpening);
    titles.addEventListener('error', finishOpening);
    reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) finishOpening(); });
    window.addEventListener('pagehide', finishOpening, { once: true });
    watchForStall();
    dance.play().catch(finishOpening);
  }

  const filmLinks = document.querySelectorAll('[data-video-open]');
  if (filmLinks.length && typeof HTMLDialogElement === 'function') {
    const player = document.createElement('dialog');
    player.className = 'video-lightbox';
    player.setAttribute('aria-label', 'Video player');
    player.innerHTML =
      '<div class="video-lightbox__bar"><span class="video-lightbox__title"></span>' +
      '<select class="film-quality" aria-label="Video quality"><option value="stream">Data saver</option><option value="original">Original quality</option></select>' +
      '<button type="button" class="video-lightbox__close" aria-label="Close video">×</button></div>' +
      '<video class="video-lightbox__video" controls playsinline preload="none"></video>';
    document.body.appendChild(player);
    const video = player.querySelector('video');
    const quality = player.querySelector('select');
    let film;

    function playFilm(time = 0, play = true) {
      video.muted = false;
      video.src = quality.value === 'stream' && film.dataset.streamSrc ? film.dataset.streamSrc : film.href;
      video.currentTime = time;
      if (play) video.play().catch(() => {});
    }
    quality.addEventListener('change', () => playFilm(video.currentTime, !video.paused));
    player.querySelector('button').addEventListener('click', () => player.close());
    player.addEventListener('click', e => { if (e.target === player) player.close(); });
    player.addEventListener('close', () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      body.style.overflow = '';
      updatePreviews();
    });
    for (const link of filmLinks) {
      link.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        film = link;
        quality.hidden = !link.dataset.streamSrc;
        const preferStream = window.matchMedia('(pointer: coarse)').matches || connection?.saveData ||
          ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
        quality.value = preferStream && link.dataset.streamSrc ? 'stream' : 'original';
        player.classList.toggle('is-vertical', link.hasAttribute('data-video-vertical'));
        player.querySelector('.video-lightbox__title').textContent = link.dataset.videoTitle;
        player.showModal();
        body.style.overflow = 'hidden';
        updatePreviews();
        playFilm();
      });
    }
  }
})();
