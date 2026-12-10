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

/* Scroll behaviour for the Academic Plan's Key details page; theme-additions.css does the drawing.
   - "nu-opening" groups get --p (0 to 1) as they scroll through; their sentence is split into words and lit in step.
   - "nu-lit" paragraphs are lit the same way as they travel up the screen.
   - "nu-strat" groups (pinned on desktop) get one "nu-strat-item" marked .is-active, with --l for progress through it.
   - "nu-drift" photos get --v (0 to 1 as they enter) and --c (distance from mid-screen). */
(function () {
	var q = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
	var openings = q('.nu-opening'), questions = q('.nu-lit'), strats = q('.nu-strat'), runs = q('.nu-places, .nu-finale'), drifts = q('.nu-drift, .nu-meet');
	if (!(openings.length + questions.length + strats.length + runs.length + drifts.length) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	document.documentElement.classList.add('nu-on');
	q('.nu-opening p').concat(questions).forEach(function (p) { // plain sentence -> one span per word
		var words = p.textContent.trim().split(/\s+/);
		p.textContent = '';
		words.forEach(function (w, i) { var s = document.createElement('span'); s.textContent = w; p.append(s, i < words.length - 1 ? ' ' : ''); });
	});
	q('.nu-meet h1, .nu-meet h2').forEach(function (hd) { // each line of the title in its own block span
		hd.innerHTML = hd.innerHTML.split(/<br\s*\/?>/i).map(function (l) { return '<span>' + l + '</span>'; }).join('');
	});
	var bar = document.createElement('div'); bar.className = 'nu-progress'; bar.setAttribute('aria-hidden', 'true'); document.body.append(bar); // how far down the page
	var clamp = function (x) { return Math.min(1, Math.max(0, x)); };
	var light = function (el, k, min) { var w = q('span', el), n = Math.max(min, Math.round(k * w.length)); w.forEach(function (s, i) { s.classList.toggle('is-lit', i < n); }); };
	var held = function (el) { return getComputedStyle(el.parentNode).position === 'sticky'; };
	var queued = 0;
	function frame() {
		queued = 0;
		var vh = window.innerHeight;
		bar.style.transform = 'scaleX(' + clamp(window.scrollY / (document.documentElement.scrollHeight - vh)).toFixed(4) + ')';
		openings.forEach(function (s) {
			var r = s.getBoundingClientRect(), run = r.height - vh;
			if (run <= 0 || r.bottom < -vh || r.top > 2 * vh) return; // hidden or far off screen
			var p = clamp(-r.top / run);
			s.style.setProperty('--p', p.toFixed(4));
			if (s.nextElementSibling) s.nextElementSibling.style.setProperty('--p', p.toFixed(4)); // the hero opens over the sentence
			light(s.querySelector('p'), clamp(p / .4), 4); // first phrase lit on arrival; all lit before the hero starts to rise over it
		});
		runs.forEach(function (s) { // pinned bands: --p is how far through the band the scroll is
			var r = s.getBoundingClientRect(), run = r.height - vh;
			if (run <= 0 || r.bottom < -vh || r.top > 2 * vh) return;
			s.style.setProperty('--p', clamp(-r.top / run).toFixed(4));
			var el = s.querySelector('.nu-lit'); // the closing question, while its screen holds, is lit by the band's progress: done before its photo opens
			if (el && held(el)) light(el, clamp((vh * .45 - r.top) / (vh * .45 + run * .45)), 0);
		});
		questions.forEach(function (el) {
			if (held(el)) return;
			var r = el.getBoundingClientRect();
			if (r.height && r.top < 2 * vh) light(el, clamp((vh * .88 - r.top) / (vh * .45)), 0);
		});
		drifts.forEach(function (el) {
			var r = el.getBoundingClientRect();
			if (!r.height || r.bottom < -vh || r.top > 2 * vh) return;
			el.style.setProperty('--v', clamp((vh - r.top) / (vh * .6)).toFixed(3));
			el.style.setProperty('--c', ((r.top + r.height / 2 - vh / 2) / vh).toFixed(3));
		});
	}
	function kick() { if (!queued) queued = requestAnimationFrame(frame); }
	window.addEventListener('scroll', kick, { passive: true });
	window.addEventListener('resize', kick);
	window.addEventListener('load', kick);
	strats.forEach(function (s) { // tabs: clicking (or tabbing to) a strategy opens it and brings up its photo
		var items = q('.nu-strat-item', s), at = -1;
		function show(i) {
			if (i === at) return;
			var y = items[i].getBoundingClientRect().top; // accordion: closing the item above must not move the one just tapped
			items.forEach(function (it, k) {
				it.classList.toggle('is-done', k === at); // the one being left stays underneath while the new photo wipes over it
				it.classList.toggle('is-active', k === i);
				var a = it.querySelector('h3 a'); if (a) k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
			});
			at = i;
			var d = items[i].getBoundingClientRect().top - y; if (d) window.scrollBy(0, d);
		}
		items.forEach(function (it, i) {
			it.addEventListener('click', function (ev) { ev.preventDefault(); show(i); });
			var a = it.querySelector('h3 a'); if (a) a.addEventListener('focus', function () { show(i); });
		});
		s.addEventListener('keydown', function (ev) { // arrow keys step through the strategies
			var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key], a = d && items[at + d] && items[at + d].querySelector('h3 a');
			if (a) { ev.preventDefault(); show(at + d); a.focus(); }
		});
		show(0);
	});
	frame();
})();
