/* Active state for a sticky contents list: any group with class "nu-toc" whose links point at #anchors on the page.
   Marks the link for the section crossing the upper part of the viewport with aria-current="location". */
document.querySelectorAll('.nu-toc').forEach(function (toc) {
	var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
	var byId = {};
	links.forEach(function (a) {
		var target = document.getElementById(a.getAttribute('href').slice(1));
		if (target) byId[target.id] = a;
	});
	if (!('IntersectionObserver' in window)) return;
	var observer = new IntersectionObserver(function (entries) {
		entries.forEach(function (entry) {
			if (!entry.isIntersecting) return;
			links.forEach(function (a) { a.removeAttribute('aria-current'); });
			var current = byId[entry.target.id];
			current.setAttribute('aria-current', 'location');
			// phones: the list is a horizontal bar; keep the current item in view
			var bar = current.closest('.wp-block-group');
			if (bar && bar.scrollWidth > bar.clientWidth) {
				var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
				// the bar is sticky, so it is the item's offsetParent; 20px keeps the bar's side padding visible
				bar.scrollTo({ left: current.parentElement.offsetLeft - 20, behavior: still ? 'auto' : 'smooth' });
			}
		});
	}, { rootMargin: '-30% 0px -60% 0px' }); // a band 30–40% down the screen: one section at a time
	Object.keys(byId).forEach(function (id) { observer.observe(document.getElementById(id)); });
});

/* Scroll scenes for the Academic Plan's Key details page; theme-additions.css does the drawing.
   - "nu-window" and "nu-opening" groups get --p (0 to 1) as they scroll through the screen.
   - The opening's sentence is split into words, lit in step with --p. */
(function () {
	var scenes = document.querySelectorAll('.nu-window, .nu-opening');
	if (!scenes.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	document.documentElement.classList.add('nu-windows-on');
	document.querySelectorAll('.nu-opening p').forEach(function (p) { // plain sentence -> one span per word
		var words = p.textContent.trim().split(/\s+/);
		p.textContent = '';
		words.forEach(function (w, i) { var s = document.createElement('span'); s.textContent = w; p.append(s, i < words.length - 1 ? ' ' : ''); });
	});
	var queued = 0;
	function frame() {
		queued = 0;
		var vh = window.innerHeight;
		scenes.forEach(function (s) {
			var r = s.getBoundingClientRect(), run = r.height - vh;
			if (run <= 0 || r.bottom < -vh || r.top > 2 * vh) return; // hidden or far off screen
			var p = Math.min(1, Math.max(0, -r.top / run));
			s.style.setProperty('--p', p.toFixed(4));
			var words = s.classList.contains('nu-opening') ? s.querySelectorAll('p > span') : [];
			var lit = Math.max(4, Math.round(Math.min(1, p / .4) * words.length)); // first phrase lit on arrival; all lit before the hero starts to rise over it
			words.forEach(function (w, i) { w.classList.toggle('is-lit', i < lit); });
		});
	}
	function kick() { if (!queued) queued = requestAnimationFrame(frame); }
	window.addEventListener('scroll', kick, { passive: true });
	window.addEventListener('resize', kick);
	frame();
})();
