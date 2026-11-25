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
