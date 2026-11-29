import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const section = document.querySelector('#work');
const cards = Array.from(section?.querySelectorAll('.work-card') ?? []);
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

if (cards.length) {
  const header = section.querySelector('.works-header');
  const animations = new Map();
  let finished = false;

  function finishEntrance() {
    if (finished) return;
    finished = true;
    for (const [card, animation] of animations) {
      animation.cancel();
      card.classList.remove('is-entering');
    }
    animations.clear();
    section.classList.remove('is-entry-pending', 'is-entering');
    header?.classList.add('anim-done');
    window.__recalculateWorksCoordinates?.();
    section.dispatchEvent(new Event('worksentrycomplete'));
    motionPreference.removeEventListener('change', onMotionChange);
  }

  function onMotionChange(event) {
    if (event.matches) finishEntrance();
  }

  function startEntrance() {
    if (finished || animations.size) return;
    header?.classList.add('anim-done');
    const flatLayout = window.innerWidth <= 1024;
    const keyframes = [
      {
        transform: flatLayout ? 'translate3d(28px, 22px, 0)' : 'translate3d(112px, 42px, 0) rotate(-4deg) scale(1.06)',
        opacity: 0,
        easing: 'cubic-bezier(.2,.68,.32,1)',
      },
      {
        transform: flatLayout ? 'translate3d(4px, -2px, 0)' : 'translate3d(16px, -4px, 0) rotate(-.75deg) scale(1.01)',
        opacity: 0.86,
        offset: 0.68,
        easing: 'cubic-bezier(.2,.65,.35,1)',
      },
      { transform: 'translate3d(0, 0, 0)', opacity: 1 },
    ];

    section.classList.add('is-entering');
    cards.forEach((card, index) => {
      card.classList.add('is-entering');
      const animation = card.animate(keyframes, {
        duration: flatLayout ? 300 : 380,
        delay: index * (flatLayout ? 46 : 65),
        fill: 'both',
      });
      animations.set(card, animation);
      animation.onfinish = () => {
        animation.cancel();
        card.classList.remove('is-entering');
        animations.delete(card);
        if (!animations.size) finishEntrance();
      };
    });
    section.classList.remove('is-entry-pending');
  }

  window.__finishWorksEntrance = finishEntrance;
  if (!motionPreference.matches && typeof cards[0].animate === 'function') {
    section.classList.add('is-entry-pending');
    motionPreference.addEventListener('change', onMotionChange);
    ScrollTrigger.create({ trigger: section, start: 'top 85%', once: true, onEnter: startEntrance });
  } else {
    finishEntrance();
  }
}
