const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const revealEasing = getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim();

for (const disclosure of document.querySelectorAll('details.scope, details.project-note')) {
  const content = disclosure.querySelector(':scope > :is(ul, .project-story, .case-detail)');
  if (!content) continue;

  let reveal;
  disclosure.addEventListener('toggle', () => {
    reveal?.cancel();
    if (!disclosure.open || reducedMotion.matches) return;

    reveal = content.animate(
      [
        { opacity: 0.1, transform: 'translateY(12px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 360, easing: revealEasing, fill: 'backwards' },
    );
  });
}

function openCaseFromHash() {
  const target = document.getElementById(location.hash.slice(1));
  if (!(target instanceof HTMLDetailsElement)) return;
  const parent = target.parentElement.closest('details');
  if (parent) parent.open = true;
  target.open = true;
  target.scrollIntoView({ block: 'start' });
}

openCaseFromHash();
window.addEventListener('hashchange', openCaseFromHash);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#work-"]');
  if (link && link.hash === location.hash) openCaseFromHash();
});
