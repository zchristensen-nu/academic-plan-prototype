/* review-only: the Versions tab closes on Escape or a click elsewhere; "Read the full plan" opens the latest full plan */
(function () {
  var d = document.querySelector('.versions'), full = document.currentScript.dataset.fullPlan;
  document.addEventListener('click', function (ev) {
    if (d.open && !d.contains(ev.target)) d.open = false;
    if (ev.target.closest('a[href="#full-plan"]')) { ev.preventDefault(); location.href = full; }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
})();
