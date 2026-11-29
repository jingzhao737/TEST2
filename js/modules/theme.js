;/* THEME */
(function initTheme() {
  if (localStorage.getItem('theme') === 'light') {
    document.documentElement.classList.add('light');
  }
  let btn = document.getElementById('themeToggle');
  let wrapper = document.getElementById('themePullWrapper');
  let stringEl = document.getElementById('themePullString');
  let anchor = document.getElementById('navThemeAnchor');
  let menuBtn = document.getElementById('navMenuBtn');
  const backdrop = document.getElementById('themeBackdrop');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!btn) return;

  // Position the anchor div to align with the nav-menu-btn center
  function positionAnchor() {
    if (!anchor || !menuBtn) return;
    // Read from the nav element for the vertical position so button hover
    // effects (border/scale changes) don't shift the anchor downward
    const navEl = document.getElementById('nav');
    const navBottom = navEl ? navEl.getBoundingClientRect().bottom : menuBtn.getBoundingClientRect().bottom;
    const r = menuBtn.getBoundingClientRect();
    anchor.style.top = navBottom + 'px';
    anchor.style.left = (r.left + r.width / 2) + 'px';
  }
  positionAnchor();
  window.addEventListener('load', positionAnchor);
  window.addEventListener('resize', positionAnchor);
  window.addEventListener('scroll', positionAnchor, { passive: true });
  // Watch for nav class changes (e.g. 'scrolled' added/removed) instead of
  // polling every 500ms — avoids repositioning during menu-btn hover states
  var navEl = document.getElementById('nav');
  if (navEl) {
    new MutationObserver(positionAnchor).observe(navEl, { attributes: true, attributeFilter: ['class', 'style'] });
  }
  if (typeof ResizeObserver !== 'undefined' && menuBtn) {
    const ro = new ResizeObserver(() => positionAnchor());
    ro.observe(menuBtn);
    if (navEl) ro.observe(navEl);
  }

  // ── Audio ──
  let audioCtx = null;
  let clickBuffer = null;
  function initAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = window.__audioCtx || (window.__audioCtx = new AudioContextClass());
      }
    }
    if (audioCtx) {
      if (!clickBuffer) {
        fetch('sound/sound1/Ding.wav')
          .then(function(r) { return r.arrayBuffer(); })
          .then(function(buf) { return audioCtx.decodeAudioData(buf); })
          .then(function(b) { clickBuffer = b; })
          .catch(function() {});
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
    }
  }
  function playClick() {
    if (!audioCtx || !clickBuffer) return;
    let src = audioCtx.createBufferSource();
    let gain = audioCtx.createGain();
    src.buffer = clickBuffer;
    src.playbackRate.value = 0.92 + Math.random() * 0.16;
    gain.gain.setValueAtTime(0.4 + Math.random() * 0.2, audioCtx.currentTime);
    src.connect(gain).connect(window.__masterGainNode || audioCtx.destination);
    src.start(audioCtx.currentTime);
  }
  function playBounce() { playClick(); }

  let dragEnd = 40;
  let threshold = 60;
  let maxPull = 100;
  let resistance = 0.2;
  let dragging = false, startY = 0, pullY = 0, toggled = false;
  let inMotion = false;

  function setPull(v) {
    let raw = Math.max(0, v);
    if (raw <= dragEnd) {
      pullY = raw;
    } else {
      pullY = dragEnd + (raw - dragEnd) * resistance;
    }
    pullY = Math.min(pullY, maxPull);

    wrapper.style.transform = 'translateX(-50%) translateY(' + pullY + 'px)';
    stringEl.style.transform = 'translateX(-50%) scaleY(' + (1 + pullY / 14) + ')';
    if (pullY >= dragEnd && !toggled) {
      btn.style.borderColor = 'var(--accent)';
      btn.style.boxShadow = '0 0 16px var(--accent-glow)';
    } else if (pullY < dragEnd) {
      btn.style.borderColor = '';
      btn.style.boxShadow = '';
    }
    if (pullY >= threshold && !toggled) {
      toggled = true;
      doToggle();
      playClick();
      dragging = false;
      springBack();
      // Do NOT schedule overlay removal here — the user may still be holding the mouse.
      // onEnd (mouseup) is responsible for removing the overlay after release.
    }
  }

  function springBack() {
    inMotion = true;
    wrapper.style.transition = 'transform .7s cubic-bezier(.34,1.56,.64,1)';
    stringEl.style.transition = 'transform .7s cubic-bezier(.34,1.56,.64,1)';
    btn.style.transition = 'border-color .3s, box-shadow .3s';
    setPull(0);
    btn.style.borderColor = '';
    btn.style.boxShadow = '';
    setTimeout(function() {
      wrapper.style.transition = '';
      stringEl.style.transition = '';
      btn.style.transition = '';
      inMotion = false;
    }, 750);
  }

  function bounceBack() {
    inMotion = true;
    // Animate back with a nice spring — overshoot then settle
    wrapper.style.transition = 'transform .65s cubic-bezier(.34,1.56,.64,1)';
    stringEl.style.transition = 'transform .65s cubic-bezier(.34,1.56,.64,1)';
    btn.style.transition = 'border-color .3s, box-shadow .3s';
    setPull(0);
    btn.style.borderColor = '';
    btn.style.boxShadow = '';
    playBounce();
    setTimeout(function() {
      wrapper.style.transition = '';
      stringEl.style.transition = '';
      btn.style.transition = '';
      inMotion = false;
    }, 700);
  }

  function doToggle() {
    const previousBackground = backdrop && !reduceMotion.matches
      ? getComputedStyle(document.body).backgroundColor
      : null;
    document.documentElement.classList.toggle('light');
    const isLightMode = document.documentElement.classList.contains('light');
    localStorage.setItem('theme', isLightMode ? 'light' : 'dark');
    window.dispatchEvent(new CustomEvent('themeChanged', { detail: { isLight: isLightMode } }));
    if (previousBackground) {
      backdrop.style.backgroundColor = previousBackground;
      backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out' });
    }
  }

  // ── Drag Overlay ──
  // A fullscreen transparent div placed over all content during drag.
  // This ensures mouseup/click physically land on the overlay, not on
  // underlying elements like works cards, regardless of JS event order.
  let _dragOverlay = null;

  function _createOverlay() {
    if (_dragOverlay) return;
    _dragOverlay = document.createElement('div');
    _dragOverlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:9999', // Must exceed 3D-transformed work cards which can visually protrude above a z-index:150 plane in CSS 3D space
      'pointer-events:auto',
      'cursor:grabbing',
      'user-select:none',
      '-webkit-user-select:none'
    ].join(';');
    document.body.appendChild(_dragOverlay);
  }

  function _removeOverlay() {
    if (_dragOverlay) {
      _dragOverlay.remove();
      _dragOverlay = null;
    }
    window.__isDraggingTheme = false;
  }

  function onStart(e) {
    if (dragging || inMotion) return;
    initAudio();
    dragging = true; toggled = false;
    window.__isDraggingTheme = true;
    _createOverlay();
    e.preventDefault();
    wrapper.style.transition = 'none';
    stringEl.style.transition = 'none';
    btn.style.transition = 'none';
    btn.style.borderColor = '';
    btn.style.boxShadow = '';
    startY = e.touches ? e.touches[0].clientY : e.clientY;
  }

  function onMove(e) {
    if (!dragging) return;
    e.preventDefault();
    let y = e.touches ? e.touches[0].clientY : e.clientY;
    let dy = y - startY;
    setPull(dy);
  }

  function onEnd(e) {
    // Guard: exit only if there's truly no active drag session.
    // When threshold fires during mousemove, dragging becomes false but the
    // overlay is still live — we must schedule its removal here on mouseup.
    if (!dragging && !_dragOverlay) return;
    dragging = false;
    if (pullY > 0 && !toggled) {
      bounceBack();
    } else if (!inMotion) {
      springBack();
    }
    // Remove overlay after a short delay — long enough for the browser's
    // click event (which fires right after mouseup) to land on the overlay
    // harmlessly, short enough to not noticeably delay normal interaction.
    setTimeout(_removeOverlay, 150);
  }

  setPull(0);

  [wrapper, btn].forEach(function(el) {
    el.addEventListener('mousedown', onStart);
    el.addEventListener('touchstart', onStart, { passive: false });
  });
  document.addEventListener('mousemove', onMove);
  document.addEventListener('touchmove', onMove, { passive: false });
  document.addEventListener('mouseup', onEnd);
  document.addEventListener('touchend', onEnd);
  document.addEventListener('touchcancel', onEnd);
})();
