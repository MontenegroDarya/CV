const motion = matchMedia('(prefers-reduced-motion: reduce)');
const filters = [...document.querySelectorAll('[data-filter]')];
const projects = [...document.querySelectorAll('.project')];
const count = document.querySelector('.project-count');
const more = document.querySelector('.more-projects');
const previewSize = 4;
let selectedArea = filters[0].dataset.filter;
let showAll = false;

function matchingProjects() {
  return projects.filter(project => project.querySelector(`[data-area="${selectedArea}"]`));
}

function updateCatalog() {
  const matches = matchingProjects();
  const visible = showAll ? matches : matches.slice(0, previewSize);
  filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === selectedArea)));
  projects.forEach(project => {
    project.hidden = !visible.includes(project);
    project.querySelectorAll('[data-area]').forEach(fact => {
      fact.hidden = fact.dataset.area !== selectedArea;
    });
  });
  count.textContent = `Показано ${visible.length} из ${matches.length}`;
  more.hidden = matches.length <= previewSize;
  more.textContent = showAll ? 'Свернуть список' : `Показать ещё (${matches.length - previewSize})`;
  more.setAttribute('aria-expanded', String(showAll));
}

filters.forEach(button => {
  button.addEventListener('click', () => {
    if (button.dataset.filter === selectedArea) return;
    selectedArea = button.dataset.filter;
    showAll = false;
    projects.forEach(project => { project.open = false; });
    updateCatalog();
  });
});
more.addEventListener('click', () => {
  showAll = !showAll;
  updateCatalog();
  if (showAll) matchingProjects()[previewSize].querySelector('summary').focus();
});
updateCatalog();
document.querySelector('.project-controls').hidden = false;
document.querySelector('.list-footer').hidden = false;

function openDisclosure() {
  const target = document.getElementById(location.hash.slice(1));
  if (!(target instanceof HTMLDetailsElement)) return;
  if (target.classList.contains('project')) {
    if (!matchingProjects().includes(target)) selectedArea = target.querySelector('[data-area]').dataset.area;
    if (matchingProjects().indexOf(target) >= previewSize) showAll = true;
    updateCatalog();
  }
  target.open = true;
  target.scrollIntoView({ block: 'start' });
}
openDisclosure();
window.addEventListener('hashchange', openDisclosure);

const strip = document.querySelector('.client-strip');
const logoGroup = strip.querySelector('.logo-group');
const repeat = logoGroup.cloneNode(true);
repeat.setAttribute('aria-hidden', 'true');
repeat.querySelectorAll('a').forEach(link => { link.tabIndex = -1; });
logoGroup.after(repeat);
strip.classList.add('has-loop');
strip.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  openDisclosure();
  document.querySelector(link.hash + ' summary').focus({ preventScroll: true });
});

const posterLayers = [
  { type: 'SolidColor', props: { color: '#ffffff' } },
  { type: 'ContourLines', props: { levels: 6, lineWidth: 4.3 }, children: [
    { type: 'FlowingGradient', props: { colorA: '#ffffff', colorB: '#fc9d77', colorC: '#a148c9', colorD: '#d88aad', colorSpace: 'oklab', distortion: .8, seed: 70, speed: .35 } },
    { type: 'Grid', props: { blendMode: 'multiply', cells: 30, color: '#000000', opacity: .10, thickness: .4 } },
    { type: 'FilmGrain', props: { strength: .095 } },
  ] },
];
const sunriseLayers = [
  { type: 'FlowingGradient', props: {
    colorA: '#fcfaf5', colorB: '#ded9ce', colorC: '#948980', colorD: '#f7efdc',
    colorSpace: 'oklab', distortion: .55, seed: 24, speed: .17,
  } },
  { type: 'FilmGrain', props: { strength: .065 } },
];

const contact = document.querySelector('.contact');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
contact.addEventListener('pointermove', event => {
  if (motion.matches || !finePointer.matches) return;
  const bounds = contact.getBoundingClientRect();
  contact.style.setProperty('--sun-x', ((event.clientX - bounds.left) / bounds.width - .5) * 24 + 'px');
  contact.style.setProperty('--sun-y', ((event.clientY - bounds.top) / bounds.height - .5) * 16 + 'px');
});
contact.addEventListener('pointerleave', () => {
  contact.style.removeProperty('--sun-x');
  contact.style.removeProperty('--sun-y');
});

function observeShader(canvas, layers, { respectReducedMotion = true } = {}) {
  let instance;
  let pending = false;
  let visible = false;
  let failed = false;
  const enabled = () => visible && !document.hidden && !(respectReducedMotion && motion.matches);

  async function sync() {
    if (!enabled()) {
      instance?.pause();
      return;
    }
    if (instance) { instance.resume(); return; }
    if (pending || failed) return;
    pending = true;
    try {
      const { createShader } = await import('shaders/js');
      if (!enabled()) return;
      instance = await createShader(canvas, { components: layers }, {
        toneMapping: 'aces',
        disableTelemetry: true,
        onReady: () => { canvas.dataset.live = ''; },
        onError: () => { delete canvas.dataset.live; },
      });
      if (instance.getFailureReason()) delete canvas.dataset.live;
      if (!enabled()) instance.pause();
    } catch {
      failed = true;
      delete canvas.dataset.live;
    } finally {
      pending = false;
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  if (respectReducedMotion) motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
}
if ('gpu' in navigator) {
  observeShader(document.querySelector('[data-shader="poster"]'), posterLayers, { respectReducedMotion: false });
  if (!navigator.connection?.saveData) observeShader(contact.querySelector('canvas'), sunriseLayers);
}
