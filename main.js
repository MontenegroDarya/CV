const motion = matchMedia('(prefers-reduced-motion: reduce)');
const desktopTabs = matchMedia('(min-width: 651px)');
const list = document.querySelector('.modes');
const tabs = [...list.querySelectorAll('button')];
const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
const services = document.querySelector('.services');
const palettes = [
  ['#734258', '#1e1123', '#25141c', '#453041', '#20181d'],
  ['#4e507f', '#171426', '#1d1835', '#38354b', '#1b1728'],
  ['#566e62', '#0e1d1b', '#20271e', '#323c35', '#17201d'],
];
let selected = 0;
let serviceShader;
let displayed = palettes[0];
let tween = 0;

function gradientProps(colors) {
  return Object.fromEntries(colors.map((color, i) => ['color' + 'ABCDE'[i], color]));
}

function mixColor(from, to, amount) {
  let hex = '#';
  for (const start of [1, 3, 5]) {
    const a = parseInt(from.slice(start, start + 2), 16);
    const b = parseInt(to.slice(start, start + 2), 16);
    hex += Math.round(a + (b - a) * amount).toString(16).padStart(2, '0');
  }
  return hex;
}

function showPalette(colors) {
  displayed = colors;
  services.style.setProperty('--glow', colors[0]);
  serviceShader?.update('mode-colors', gradientProps(colors));
}

function settlePalette() {
  cancelAnimationFrame(tween);
  showPalette(palettes[selected]);
}

function changePalette() {
  cancelAnimationFrame(tween);
  if (motion.matches || document.hidden) return settlePalette();
  const from = displayed;
  const to = palettes[selected];
  const start = performance.now();
  function frame(now) {
    const t = Math.min((now - start) / 900, 1);
    const eased = t * t * (3 - 2 * t);
    showPalette(from.map((color, i) => mixColor(color, to[i], eased)));
    if (t < 1) tween = requestAnimationFrame(frame);
  }
  tween = requestAnimationFrame(frame);
}

function selectTab(index) {
  const changed = selected !== index;
  selected = index;
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', String(index === i));
    tab.tabIndex = index === i ? 0 : -1;
    panels[i].hidden = index !== i;
  });
  if (changed) changePalette();
}

function orientTabs() {
  list.setAttribute('aria-orientation', desktopTabs.matches ? 'vertical' : 'horizontal');
}
list.setAttribute('role', 'tablist');
orientTabs();
desktopTabs.addEventListener('change', orientTabs);
tabs.forEach((tab, i) => {
  tab.setAttribute('role', 'tab');
  panels[i].setAttribute('role', 'tabpanel');
  panels[i].setAttribute('aria-labelledby', tab.id);
  tab.addEventListener('click', () => selectTab(i));
  tab.addEventListener('keydown', event => {
    const previous = desktopTabs.matches ? 'ArrowUp' : 'ArrowLeft';
    const next = desktopTabs.matches ? 'ArrowDown' : 'ArrowRight';
    const choices = { [previous]: (i + tabs.length - 1) % tabs.length, [next]: (i + 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(choices, event.key)) return;
    event.preventDefault();
    selectTab(choices[event.key]);
    tabs[selected].focus();
  });
});
selectTab(0);
list.hidden = false;
showPalette(displayed);

function openDisclosure(hash, focus = false) {
  const target = document.getElementById(hash.slice(1));
  if (!(target instanceof HTMLDetailsElement)) return;
  target.open = true;
  if (focus) target.querySelector('summary').focus({ preventScroll: true });
}
document.querySelectorAll('.service-link').forEach(link => {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    openDisclosure(link.hash, true);
    document.getElementById(link.hash.slice(1)).scrollIntoView({ block: 'start' });
  });
});
openDisclosure(location.hash);
window.addEventListener('hashchange', () => openDisclosure(location.hash));

const posterLayers = [
  { type: 'SolidColor', props: { color: '#ffffff' } },
  { type: 'ContourLines', props: { levels: 6, lineWidth: 4.3 }, children: [
    { type: 'FlowingGradient', props: { colorA: '#ffffff', colorB: '#fc9d77', colorC: '#a148c9', colorD: '#d88aad', colorSpace: 'oklab', distortion: .8, seed: 70, speed: .35 } },
    { type: 'Grid', props: { blendMode: 'multiply', cells: 30, color: '#000000', opacity: .10, thickness: .4 } },
    { type: 'FilmGrain', props: { strength: .095 } },
  ] },
];
const serviceLayers = [
  { type: 'Group', children: [
    { type: 'MultiPointGradient', id: 'mode-colors', props: { ...gradientProps(displayed), positionA: { x: 0, y: 0 }, positionB: { x: .71, y: .06 }, positionC: { x: .26, y: .73 }, positionD: { x: 1, y: 1 } } },
    { type: 'WaveDistortion', props: { angle: 21, speed: 1, strength: .4 } },
  ] },
  { type: 'FilmGrain', props: { strength: .075 } },
];

function observeShader(canvas, layers) {
  let instance;
  let pending = false;
  let visible = false;
  let failed = false;
  const isService = canvas.dataset.shader === 'services';
  const enabled = () => visible && !document.hidden && !motion.matches;

  async function sync() {
    if (!enabled()) {
      instance?.pause();
      if (isService) settlePalette();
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
      if (isService) {
        serviceShader = instance;
        showPalette(displayed);
      }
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
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
}
if ('gpu' in navigator && !navigator.connection?.saveData) {
  observeShader(document.querySelector('[data-shader="poster"]'), posterLayers);
  observeShader(document.querySelector('[data-shader="services"]'), serviceLayers);
}
motion.addEventListener('change', settlePalette);
