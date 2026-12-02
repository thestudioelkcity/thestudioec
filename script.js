// Mobile nav toggle
const navToggle = document.getElementById('navToggle');
const navList = document.getElementById('navList');
if (navToggle && navList) {
  navToggle.addEventListener('click', () => {
    const isOpen = navList.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });
  navList.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navList.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// Footer year
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ---------------------------------------------------------------
// Photo slideshow — powers the hero banner and the montage sections.
// Any element with class="photo-slideshow" gets picked up automatically.
// Missing image files just get skipped, no errors.
// ---------------------------------------------------------------
Array.from(document.querySelectorAll('.photo-slideshow')).forEach(container => {
  const slides = Array.from(container.querySelectorAll('img'));
  if (!slides.length) return;

  const SECONDS_PER_SLIDE = 6;

  const checks = slides.map(img => new Promise(resolve => {
    if (img.complete) {
      resolve({ img, ok: img.naturalWidth > 0 });
      return;
    }
    img.addEventListener('load', () => resolve({ img, ok: true }), { once: true });
    img.addEventListener('error', () => resolve({ img, ok: false }), { once: true });
  }));

  Promise.all(checks).then(results => {
    const working = [];
    results.forEach(({ img, ok }) => {
      if (ok) {
        working.push(img);
      } else {
        img.remove(); // missing slot — just isn't part of the rotation
      }
    });

    if (!working.length) return; // no photos at all — area stays empty, not broken

    const cycleDuration = working.length * SECONDS_PER_SLIDE;
    working.forEach((img, i) => {
      img.classList.add('is-active');
      img.style.setProperty('--hero-cycle-duration', `${cycleDuration}s`);
      img.style.setProperty('--hero-delay', `${i * SECONDS_PER_SLIDE}s`);
    });
  });
});

// ---------------------------------------------------------------
// Portfolio carousel — advances every 5s, Prev/Next arrows, click to enlarge.
// Same folder-drop pattern: photos go in resources/favorites/, named favorite-N.jpg.
// ---------------------------------------------------------------
Array.from(document.querySelectorAll('.carousel')).forEach(carousel => {
  const stage = carousel.querySelector('.carousel-stage');
  if (!stage) return;
  const allSlides = Array.from(stage.querySelectorAll('.carousel-slide'));
  if (!allSlides.length) return;

  const prevBtn = carousel.querySelector('.carousel-prev');
  const nextBtn = carousel.querySelector('.carousel-next');
  const counterEl = carousel.querySelector('.carousel-counter');
  const lightbox = document.getElementById(carousel.dataset.lightbox || '');

  const RESUME_DELAY_MS = 5000;
  const AUTO_ADVANCE_MS = 5000;

  const checks = allSlides.map(slide => new Promise(resolve => {
    const img = slide.querySelector('img');
    if (img.complete) {
      resolve({ slide, ok: img.naturalWidth > 0 });
      return;
    }
    img.addEventListener('load', () => resolve({ slide, ok: true }), { once: true });
    img.addEventListener('error', () => resolve({ slide, ok: false }), { once: true });
  }));

  Promise.all(checks).then(results => {
    const working = [];
    results.forEach(({ slide, ok }) => {
      if (ok) working.push(slide);
      else slide.remove(); // missing slot — its whole button/img pair is dropped
    });
    if (!working.length) return;

    let index = 0;
    let autoTimer = null;
    let resumeTimer = null;
    let lightboxOpen = false;
    let lastFocusedTrigger = null;

    function show(i) {
      working[index].classList.remove('is-active');
      index = (i + working.length) % working.length;
      working[index].classList.add('is-active');
      if (counterEl) counterEl.textContent = `${index + 1} / ${working.length}`;
    }
    show(0);

    function startAuto() {
      clearInterval(autoTimer);
      if (working.length < 2) return; // nothing to advance between
      autoTimer = setInterval(() => show(index + 1), AUTO_ADVANCE_MS);
    }

    function pauseThenScheduleResume() {
      clearInterval(autoTimer);
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        if (!lightboxOpen) startAuto();
      }, RESUME_DELAY_MS);
    }

    if (prevBtn) prevBtn.addEventListener('click', () => { show(index - 1); pauseThenScheduleResume(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { show(index + 1); pauseThenScheduleResume(); });

    // Swipe support (touch devices) — same pause/resume behavior as the buttons
    let touchStartX = null;
    stage.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', e => {
      if (touchStartX === null) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const SWIPE_THRESHOLD = 40; // px — small taps/scrolls shouldn't trigger a page change
      if (Math.abs(dx) > SWIPE_THRESHOLD) {
        dx < 0 ? show(index + 1) : show(index - 1); // swipe left = next, swipe right = prev
        pauseThenScheduleResume();
      }
      touchStartX = null;
    });

    // Real <button>, so Enter/Space work automatically — no extra code needed
    working.forEach(slide => {
      slide.addEventListener('click', () => {
        if (!lightbox) return;
        lightboxOpen = true;
        lastFocusedTrigger = slide;
        clearInterval(autoTimer);
        clearTimeout(resumeTimer);
        const img = slide.querySelector('img');
        const lbImg = lightbox.querySelector('img');
        lbImg.src = img.src;
        lbImg.alt = img.alt;
        lightbox.hidden = false;
        const closeBtn = lightbox.querySelector('.lightbox-close');
        if (closeBtn) closeBtn.focus(); // move focus into the dialog
      });
    });

    if (lightbox) {
      const closeBtn = lightbox.querySelector('.lightbox-close');
      const closeLightbox = () => {
        lightbox.hidden = true;
        lightboxOpen = false;
        pauseThenScheduleResume(); // starts the 5s countdown from the moment it's closed
        if (lastFocusedTrigger) lastFocusedTrigger.focus(); // return focus to where it came from
      };
      if (closeBtn) closeBtn.addEventListener('click', closeLightbox);

      // Keeps Tab from leaving the popup while it's open
      lightbox.addEventListener('keydown', e => {
        if (e.key === 'Tab' && closeBtn) {
          e.preventDefault();
          closeBtn.focus();
        }
      });
      lightbox.addEventListener('click', e => { if (e.target === lightbox) closeLightbox(); });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !lightbox.hidden) closeLightbox();
      });
    }

    startAuto();
  });
});

// ---------------------------------------------------------------
// Seasonal accent — colors the small glaze-drip on the wordmark's rule
// (in every header/footer) based on today's date. Runs automatically,
// no maintenance needed most of the year.
//
// To add a one-day recurring event (an anniversary, a themed day):
// copy a line in SPECIAL_DATES below, change the name/month/day/type,
// done. "type" must be either "gold" or "silver" (or extend the CSS
// seasonal-* classes in styles.css to add a new metallic option).
// ---------------------------------------------------------------
(function setSeasonalAccent() {
  const SPECIAL_DATES = [
    { name: "Website Anniversary", month: 9, day: 4, type: "silver" }, // update the day if launch slips
    { name: "Studio Anniversary",  month: 8, day: 1, type: "gold" },
  ];

  const root = document.documentElement;

  // Preview mode, for testing/screenshots only — add ?preview=spring (or
  // summer, fall, winter, gold, silver) to any page's URL and reload to see
  // that look immediately. Has zero effect for real visitors who don't add
  // this themselves; the real date-based logic below still runs normally
  // for everyone else.
  const searchMatch = window.location.search.match(/[?&]preview=([a-z]+)/i);
  const preview = searchMatch ? searchMatch[1].toLowerCase() : null;
  const seasons = ['spring', 'summer', 'fall', 'winter'];
  const metallics = ['gold', 'silver'];

  if (metallics.includes(preview)) {
    root.classList.add('seasonal-metallic', 'seasonal-' + preview);
    return;
  }
  if (seasons.includes(preview)) {
    root.classList.add('seasonal-' + preview);
    return;
  }

  const now = new Date();
  const month = now.getMonth() + 1; // JS months are 0-indexed, ours aren't
  const day = now.getDate();

  const override = SPECIAL_DATES.find(d => d.month === month && d.day === day);

  if (override) {
    root.classList.add('seasonal-metallic', 'seasonal-' + override.type);
    return;
  }

  let season;
  if (month >= 3 && month <= 5) season = 'spring';
  else if (month >= 6 && month <= 8) season = 'summer';
  else if (month >= 9 && month <= 11) season = 'fall';
  else season = 'winter';

  root.classList.add('seasonal-' + season);
})();
