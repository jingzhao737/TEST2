;// ═══════════ BACK TO TOP ═══════════
(function() {
  let btn = document.getElementById('backToTop');
  if (!btn) return;

  // Show after scrolling past hero
  let hero = document.getElementById('home');
  new IntersectionObserver(function(entries) {
    if (entries[0].isIntersecting) {
      btn.classList.remove('visible');
    } else {
      btn.classList.add('visible');
    }
  }, { threshold: 0 }).observe(hero);

  btn.addEventListener('click', function() {
    // Smooth scroll with custom easing via requestAnimationFrame
    let start = window.scrollY;
    let startTime = null;
    let duration = 1000;

    function step(ts) {
      if (!startTime) startTime = ts;
      let elapsed = ts - startTime;
      let progress = Math.min(elapsed / duration, 1);
      // Ease out quint — fast start, gentle landing
      let eased = 1 - Math.pow(1 - progress, 5);
      window.scrollTo(0, start * (1 - eased));
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    }

    requestAnimationFrame(step);
  });
})();


// --- custom scroll bar ---
(function(){
  const bar = document.getElementById('scrollBar');
  const thumb = document.getElementById('scrollThumb');
  if (!bar || !thumb) return;

  const root = document.documentElement;
  const ticksContainer = document.getElementById('scrollTicks');
  const dots = Array.from(bar.querySelectorAll('.scroll-dot-marker'));
  const markers = dots.map(dot => ({ dot, section: document.querySelector(dot.dataset.target), top: 0 }));
  let trackH = 0;
  let maxScroll = 0;
  let viewportHeight = 0;
  let needsMeasurement = true;
  let barFrame = 0;
  let barVisible;

  function renderBar() {
    barFrame = 0;
    const scrollTop = root.scrollTop;
    if (needsMeasurement) {
      needsMeasurement = false;
      viewportHeight = root.clientHeight;
      maxScroll = root.scrollHeight - viewportHeight;
      trackH = bar.getBoundingClientRect().height;
      for (const marker of markers) {
        if (marker.section) marker.top = marker.section.getBoundingClientRect().top + scrollTop;
      }
      if (maxScroll > 0) {
        for (const { dot, section, top } of markers) {
          if (section) dot.style.top = ((top + viewportHeight * 0.05) / maxScroll * 100) + '%';
        }
      }
      if (ticksContainer) {
        const ticks = document.createDocumentFragment();
        for (let i = 0; i < markers.length - 1 && maxScroll > 0; i++) {
          const a = markers[i];
          const b = markers[i + 1];
          if (!a.section || !b.section || a.top >= b.top) continue;
          for (let j = 1; j <= 3; j++) {
            const tick = document.createElement('div');
            tick.className = 'scroll-tick';
            tick.style.top = ((a.top + (b.top - a.top) * j / 4) / maxScroll * 100) + '%';
            ticks.appendChild(tick);
          }
        }
        ticksContainer.replaceChildren(ticks);
      }
    }

    if (maxScroll > 0) {
      thumb.style.setProperty('--scroll-translate-y', ((scrollTop / maxScroll - 0.5) * trackH) + 'px');
    }
    const visible = scrollTop >= viewportHeight * 0.5;
    if (visible !== barVisible) {
      barVisible = visible;
      bar.classList.toggle('is-scroll-visible', visible);
    }
  }

  function scheduleBar() {
    if (!barFrame) barFrame = requestAnimationFrame(renderBar);
  }

  function invalidateBar() {
    needsMeasurement = true;
    scheduleBar();
  }

  renderBar();
  window.addEventListener('scroll', scheduleBar, { passive: true });
  window.addEventListener('resize', invalidateBar, { passive: true });
  const resizeObserver = new ResizeObserver(invalidateBar);
  resizeObserver.observe(document.body);
  resizeObserver.observe(bar);
  for (const { section } of markers) {
    if (section) resizeObserver.observe(section);
  }
  document.fonts.ready.then(invalidateBar);

  // --- Add page bubbles to dot markers ---
  let dotLabels = { '#home': '00', '#work': '01', '#ice': '02', '#showcase': '03', '#motion': '04', '#about': '05' };

  // --- smooth wheel scroll (declared early for bubble click) ---
  let wheelTarget = document.documentElement.scrollTop;
  let wheelCurrent = wheelTarget;
  let wheelRaf = null;

  function startWheelLerp() {
    // Don't interfere with bubble-click lerpScroll
    if (lerpActive && bubbleLerpStartTime > 0) return;
    if (wheelRaf) return;
    wheelRaf = requestAnimationFrame(function tick() {
      // Yield to lerpScroll if it's handling a bubble click
      if (lerpActive && bubbleLerpStartTime > 0) { wheelRaf = null; return; }
      let diff = wheelTarget - wheelCurrent;
      if (Math.abs(diff) < 0.3) {
        wheelCurrent = wheelTarget;
        document.documentElement.scrollTop = wheelCurrent;
        wheelRaf = null;
        return;
      }
      wheelCurrent += diff * 0.065;
      document.documentElement.scrollTop = wheelCurrent;
      wheelRaf = requestAnimationFrame(tick);
    });
  }

  dots.forEach(function(dot){
    let targetId = dot.getAttribute('data-target');
    let label = dotLabels[targetId] || '';
    if (!label) return;
    let bubble = document.createElement('span');
    bubble.className = 'scroll-bubble';
    bubble.textContent = 'P' + label;
    dot.appendChild(bubble);
    // click bubble → smooth scroll with custom easing
    bubble.addEventListener('click', function(e){
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      scrollToSection(targetId);
    });
  });

  let dragging = false, startY = 0, startPageY = 0;
  let activeTimer = null;

  thumb.addEventListener('mousedown', function(e){
    dragging = true;
    startY = e.clientY;
    startPageY = window.scrollY;
    clearTimeout(activeTimer);
    activeTimer = setTimeout(function() { thumb.classList.add('active'); }, 150);
    e.preventDefault();
  });
  thumb.addEventListener('touchstart', function(e){
    dragging = true;
    startY = e.touches[0].clientY;
    startPageY = window.scrollY;
    clearTimeout(activeTimer);
    activeTimer = setTimeout(function() { thumb.classList.add('active'); }, 150);
    e.preventDefault();
  }, {passive: false});

  let targetScroll = 0;
  let currentScroll = 0;
  let lerpActive = false;

  let bubbleLerpStartTime = 0;
  let bubbleLerpDuration = 0;
  let bubbleLerpStartScroll = 0;

  function lerpScroll() {
    if (!lerpActive) return;
    let diff = targetScroll - currentScroll;
    let speed = 0.2;
    // snap damping: magnetic pull near dot anchors (drag only)
    if (dragging) {
      const snapZone = maxScroll * 0.06;
      for (const { section, top } of markers) {
        if (!section) continue;
        const dist = Math.abs(currentScroll - (top + viewportHeight * 0.05));
        if (dist < snapZone) {
          speed = 0.03 + (dist / snapZone) * 0.17;
          break;
        }
      }
    } else if (bubbleLerpStartTime > 0) {
      // easeInOutQuart: snappier acceleration, silky deceleration
      let elapsed = performance.now() - bubbleLerpStartTime;
      let progress = Math.min(elapsed / bubbleLerpDuration, 1);
      let eased = progress < 0.5
        ? 8 * progress * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 4) / 2;
      currentScroll = bubbleLerpStartScroll + (targetScroll - bubbleLerpStartScroll) * eased;
      if (progress >= 1) {
        currentScroll = targetScroll;
        lerpActive = false;
        bubbleLerpStartTime = 0;
      }
      document.documentElement.scrollTop = currentScroll;
      if (lerpActive) requestAnimationFrame(lerpScroll);
      return;
    }
    currentScroll += diff * speed;
    if (Math.abs(diff) < 0.5) {
      currentScroll = targetScroll;
      lerpActive = false;
    }
    document.documentElement.scrollTop = currentScroll;
    if (lerpActive) requestAnimationFrame(lerpScroll);
  }

  document.addEventListener('mousemove', function(e){
    if (!dragging) return;
    const dy = e.clientY - startY;
    if (maxScroll <= 0 || trackH <= 0) return;
    targetScroll = startPageY + dy / trackH * maxScroll;
    targetScroll = Math.max(0, Math.min(maxScroll, targetScroll));
    if (!lerpActive) {
      currentScroll = document.documentElement.scrollTop;
      lerpActive = true;
      requestAnimationFrame(lerpScroll);
    }
  });
  document.addEventListener('touchmove', function(e){
    if (!dragging) return;
    const dy = e.touches[0].clientY - startY;
    if (maxScroll <= 0 || trackH <= 0) return;
    targetScroll = startPageY + dy / trackH * maxScroll;
    targetScroll = Math.max(0, Math.min(maxScroll, targetScroll));
    if (!lerpActive) {
      currentScroll = document.documentElement.scrollTop;
      lerpActive = true;
      requestAnimationFrame(lerpScroll);
    }
  }, {passive: false});

  document.addEventListener('mouseup', function(){
    if (!dragging) return;
    dragging = false;
    clearTimeout(activeTimer);
    thumb.classList.remove('active');
  });
  document.addEventListener('touchend', function(){
    if (!dragging) return;
    dragging = false;
    clearTimeout(activeTimer);
    thumb.classList.remove('active');
  });

  bar.addEventListener('mousedown', function(e){
    // Skip if clicking thumb or bubble
    if (e.target === thumb || e.target.closest('.scroll-bubble') || e.target.closest('.scroll-dot-marker')) return;
    const rect = bar.getBoundingClientRect();
    const totalH = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const pct = (e.clientY - rect.top) / rect.height;
    document.documentElement.scrollTop = pct * totalH;
  });

  bar.addEventListener('click', function(e){
    if (e.target.closest('.scroll-bubble')) return;
    const dot = e.target.closest('.scroll-dot-marker');
    if (dot) scrollToSection(dot.dataset.target);
  });

  function scrollToSection(targetId) {
    const el = document.querySelector(targetId);
    if (!el) return;
    let totalH = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    let targetTop = el.getBoundingClientRect().top + document.documentElement.scrollTop - document.documentElement.clientHeight * 0.1;
    targetScroll = Math.max(0, Math.min(totalH, targetTop));
    bubbleLerpStartScroll = document.documentElement.scrollTop;
    let scrollDist = Math.abs(targetScroll - bubbleLerpStartScroll);
    let viewH = document.documentElement.clientHeight;
    let screens = scrollDist / viewH;
    bubbleLerpDuration = Math.max(600, Math.min(1800, 400 + screens * 320));
    bubbleLerpStartTime = performance.now();
    currentScroll = bubbleLerpStartScroll;
    if (!lerpActive) {
      lerpActive = true;
      lerpScroll();
    }
  }

  // --- smooth wheel scroll ---

  document.addEventListener('wheel', function(e) {
    if (dragging) return;
    // Don't interfere with bubble-click lerp animation
    if (lerpActive && bubbleLerpStartTime > 0) return;

    // Smooth scroll the details card if open
    const detail = document.getElementById('workDetail');
    if (detail && detail.classList.contains('open')) {
      const card = document.getElementById('workDetailScrollWrapper');
      if (card) {
        e.preventDefault();
        let maxScroll = card.scrollHeight - card.clientHeight;
        if (maxScroll <= 0) return;

        // Initialize or update wheel targets for the card
        if (window.__activeCardWheelRaf === undefined) {
          window.__activeCardWheelRaf = null;
          window.__cardWheelCurrent = card.scrollTop;
          window.__cardWheelTarget = card.scrollTop;
        }

        // Sync with actual scroll position if not animating or if user scrolled manually
        if (!window.__activeCardWheelRaf || Math.abs(card.scrollTop - window.__cardWheelCurrent) > 2) {
          window.__cardWheelCurrent = card.scrollTop;
          window.__cardWheelTarget = card.scrollTop;
        }

        window.__cardWheelTarget += e.deltaY * 1.2;
        window.__cardWheelTarget = Math.max(0, Math.min(maxScroll, window.__cardWheelTarget));

        if (!window.__activeCardWheelRaf) {
          window.__activeCardWheelRaf = requestAnimationFrame(function tickCard() {
            let diff = window.__cardWheelTarget - window.__cardWheelCurrent;
            if (Math.abs(diff) < 0.3) {
              window.__cardWheelCurrent = window.__cardWheelTarget;
              card.scrollTop = window.__cardWheelCurrent;
              window.__activeCardWheelRaf = null;
              return;
            }
            window.__cardWheelCurrent += diff * 0.065;
            card.scrollTop = window.__cardWheelCurrent;
            window.__activeCardWheelRaf = requestAnimationFrame(tickCard);
          });
        }
      }
      return;
    }

    e.preventDefault();
    if (!wheelRaf) {
      wheelCurrent = document.documentElement.scrollTop;
      wheelTarget = wheelCurrent;
    }
    wheelTarget += e.deltaY * 1.2;
    wheelTarget = Math.max(0, Math.min(maxScroll, wheelTarget));
    startWheelLerp();
  }, {passive: false});
})();
