// After editing this file, change ?v=... on the script.js link in every page (Cloudflare caches this file for hours).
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

// Member quotes: hide the section until it has a quote (fallback for browsers without CSS :has)
document.querySelectorAll('.member-quotes').forEach(sec => {
  if (!sec.querySelector('.member-quote')) sec.hidden = true;
});

// Footer year
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ---------------------------------------------------------------
// Photo slideshow — powers the hero banner and the montage sections.
// Any element with class="photo-slideshow" gets picked up automatically.
//
// Markup: the FIRST photo uses src="...", every photo after it uses src="data:," plus
// data-src="..." so it isn't downloaded until it's about to be shown.
// Photos load one at a time, only while the slideshow is on screen.
// Missing image files just get skipped, no errors.
// ---------------------------------------------------------------
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

Array.from(document.querySelectorAll('.photo-slideshow')).forEach(container => {
  let slides = Array.from(container.querySelectorAll('img'));
  if (!slides.length) return;

  const SLIDE_MS = 6000;
  let current = null;   // the photo showing right now
  let timer = null;
  let busy = false;
  let onScreen = false;

  // Load one photo (only once). Resolves true if it exists, false if the slot is empty.
  const loading = new Map();
  function load(img) {
    if (loading.has(img)) return loading.get(img);
    const p = new Promise(resolve => {
      // data-src photos carry a blank placeholder src="data:," until their turn comes.
      const want = img.dataset.src;
      const swap = want && img.getAttribute('src') !== want;
      if (!swap && img.complete) { resolve(img.naturalWidth > 0); return; }
      img.addEventListener('load', () => resolve(true), { once: true });
      img.addEventListener('error', () => resolve(false), { once: true });
      if (swap) img.src = want;
      else if (!img.getAttribute('src')) resolve(false);
    });
    loading.set(img, p);
    return p;
  }

  // The next photo after `from` that actually exists; empty slots are removed on the way.
  async function findNext(from) {
    const start = slides.indexOf(from);
    const order = slides.slice(start + 1).concat(slides.slice(0, start + 1));
    for (const img of order) {
      if (await load(img)) return img;
      img.remove(); // missing slot — just isn't part of the rotation
      slides = slides.filter(s => s !== img);
    }
    return null; // no photos at all — area stays empty, not broken
  }

  function schedule() {
    clearTimeout(timer);
    if (reduceMotion || !onScreen || document.hidden || slides.length < 2) return;
    timer = setTimeout(advance, SLIDE_MS);
  }

  async function advance() {
    if (busy) return;
    busy = true;
    const next = await findNext(current);
    busy = false;
    if (!next) return;
    if (next !== current) {
      if (current) current.classList.remove('is-active');
      next.classList.add('is-active');
      current = next;
      container.classList.add('is-running');
    }
    // Start fetching the following photo now, so it's ready when its turn comes.
    if (!reduceMotion && slides.length > 1) {
      load(slides[(slides.indexOf(current) + 1) % slides.length]);
    }
    schedule();
  }

  function setOnScreen(visible) {
    onScreen = visible;
    if (visible && !current) advance();
    else schedule();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      setOnScreen(entries[entries.length - 1].isIntersecting);
    }, { rootMargin: '200px 0px' }).observe(container);
  } else {
    setOnScreen(true);
  }
  document.addEventListener('visibilitychange', schedule);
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
    { name: "Website Anniversary", month: 12, day: 12, type: "silver" },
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

// ---------------------------------------------------------------
// Monthly schedule — reads resources/schedule.txt and builds the list
// in #monthlySchedule on the homepage. Format is explained at the top
// of schedule.txt. If the file can't be read, the Facebook fallback
// that's already in the HTML stays put.
// ---------------------------------------------------------------
const scheduleBox = document.getElementById('monthlySchedule');
if (scheduleBox) {
  const esc = t => t.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Escape first, then turn email addresses and web links into links
  const linkify = t => esc(t)
    .replace(/\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g, m => `<a href="mailto:${m}">${m}</a>`)
    .replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)]/g, m => `<a href="${m}" target="_blank" rel="noopener">${m}</a>`);

  // ?t= skips Cloudflare's cache so Annie's edits show right away
  fetch('resources/schedule.txt?t=' + Date.now())
    .then(r => r.ok ? r.text() : Promise.reject(r.status))
    .then(text => {
      let month = '';
      const events = [], notes = [];
      text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(raw => {
        const line = raw.trim();
        if (!line || line.startsWith('#')) return;
        const tag = line.match(/^(month|note)\s*:\s*(.*)$/i);
        if (tag) {
          if (tag[1].toLowerCase() === 'month') month = tag[2];
          else if (tag[2]) notes.push(tag[2]);
          return;
        }
        const bar = line.indexOf('|');
        events.push(bar === -1
          ? { when: '', what: line }
          : { when: line.slice(0, bar).trim(), what: line.slice(bar + 1).trim() });
      });
      if (!month && !events.length && !notes.length) return; // empty file: keep the fallback

      let html = month ? `<h3 class="schedule-month">${esc(month)}</h3>` : '';
      if (events.length) {
        html += '<ul class="schedule-list">' + events.map(e =>
          `<li>${e.when ? `<b>${esc(e.when)}</b> ` : ''}${linkify(e.what)}</li>`).join('') + '</ul>';
      }
      html += notes.map(n => `<p class="schedule-extra">${linkify(n)}</p>`).join('');
      scheduleBox.innerHTML = html;
    })
    .catch(() => { /* leave the fallback text */ });
}
