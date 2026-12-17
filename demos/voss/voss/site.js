const slides = [
  { label: 'Kitchens', title: 'Spaces made for', emphasis: 'real life.',
    description: 'From a better kitchen to a whole-home renovation, make the rooms you live in work better for you.',
    service: 'Kitchen remodeling' },
  { label: 'Bathrooms', title: 'A quieter start', emphasis: 'to your day.',
    description: 'Rework a primary bathroom or refresh a guest bath with a walk-in shower, practical storage and finishes you’ll enjoy every day.',
    service: 'Bathroom remodeling' },
  { label: 'Whole Home', title: 'A home that', emphasis: 'flows together.',
    description: 'Connect rooms, flooring and finishes in one renovation plan shaped around how you live.',
    service: 'Whole-home remodeling' },
];

const hero = document.querySelector('.hero');
const frames = Array.from(hero.querySelectorAll('[data-frame]'));
const selectors = Array.from(hero.querySelectorAll('[data-slide]'));
const playButton = hero.querySelector('.play-toggle');
const heroTitle = document.querySelector('#hero-title');
const heroEmphasis = document.querySelector('#hero-emphasis');
const heroDescription = document.querySelector('#hero-description');
const slideStatus = document.querySelector('#slide-status');
const heroEstimate = document.querySelector('#hero-estimate');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let currentSlide = 0;
let autoPlay = !reducedMotion.matches;
let hovering = false;
let timer;

function showSlide(index, announce = false) {
  const slide = slides[index];
  currentSlide = index;
  frames.forEach((frame, frameIndex) => frame.classList.toggle('is-active', index === frameIndex));
  selectors.forEach((selector, selectorIndex) => {
    selector.setAttribute('aria-current', String(index === selectorIndex));
  });
  heroTitle.textContent = slide.title;
  heroEmphasis.textContent = slide.emphasis;
  heroDescription.textContent = slide.description;
  heroEstimate.dataset.service = slide.service;
  if (announce) slideStatus.textContent = `Slide ${index + 1} of ${slides.length}, ${slide.label}.`;
}

function resetTimer() {
  window.clearTimeout(timer);
  if (!autoPlay || hovering || document.hidden) return;
  timer = window.setTimeout(() => {
    showSlide((currentSlide + 1) % slides.length);
    resetTimer();
  }, 8500);
}

function setPlayback(playing) {
  autoPlay = playing;
  const label = playing ? 'Pause slideshow' : 'Play slideshow';
  playButton.dataset.playing = String(playing);
  playButton.setAttribute('aria-label', label);
  playButton.title = label;
  resetTimer();
}

selectors.forEach((selector, index) => selector.addEventListener('click', () => {
  setPlayback(false);
  showSlide(index, true);
}));
playButton.addEventListener('click', () => {
  setPlayback(!autoPlay);
});
hero.addEventListener('focusin', (event) => {
  if (event.target.matches(':focus-visible') && event.target !== playButton) {
    setPlayback(false);
  }
});
const heroCopy = hero.querySelector('.hero-copy');
heroCopy.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'mouse') return;
  hovering = true;
  resetTimer();
});
heroCopy.addEventListener('pointerleave', () => {
  hovering = false;
  resetTimer();
});
document.addEventListener('visibilitychange', resetTimer);
reducedMotion.addEventListener('change', (event) => setPlayback(!event.matches));
showSlide(0);
setPlayback(autoPlay);

const menuToggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('#site-menu');
const mobileNavigation = window.matchMedia('(max-width: 800px)');

function setMenu(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  menu.classList.toggle('is-open', open);
}

menuToggle.addEventListener('click', () => {
  setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
});
menu.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menuToggle.focus();
  }
});
mobileNavigation.addEventListener('change', () => setMenu(false));

const selectService = document.querySelector('#project-service');
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-service]');
  if (link) selectService.value = link.dataset.service;
});

const form = document.querySelector('#estimate-form');
const formStatus = document.querySelector('#form-status');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  formStatus.textContent = 'The preview request is ready. The information entered stays on this page.';
  formStatus.hidden = false;
});
form.addEventListener('input', () => {
  formStatus.hidden = true;
});
form.querySelector('button[type=submit]').disabled = false;
