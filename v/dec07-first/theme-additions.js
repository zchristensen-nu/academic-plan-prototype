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
   - "nu-drift" photos and "nu-meet" titles get --v (0 to 1 as they enter) and --c (distance from mid-screen). */
(function () {
	var q = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
	var openings = q('.nu-opening'), questions = q('.nu-lit'), drifts = q('.nu-drift, .nu-meet, .nu-par');
	if (!(openings.length + questions.length + drifts.length) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
			light(s.querySelector('p'), clamp(p / .3), 4); // first phrase lit on arrival; all lit before the hero starts to rise over it
		});
		questions.forEach(function (el) {
			var r = el.getBoundingClientRect();
			if (r.height && r.top < 2 * vh) light(el, clamp((vh * .95 - r.top) / (vh * .35)), 0); // all lit by the time it is 60% up the screen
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
	frame();
})();

/* Seven Strategies slider: every group "nu-strat-track" gets previous and next buttons (div "nu-strat-nav", placed before it).
   Each click moves the row by one card; the row itself also scrolls by swipe, trackpad and keyboard. */
document.querySelectorAll('.nu-strat-track').forEach(function (track) {
	var nav = document.createElement('div'), still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	nav.className = 'nu-strat-nav';
	[-1, 1].forEach(function (d) {
		var b = document.createElement('button');
		b.type = 'button'; b.textContent = d < 0 ? '\u2190' : '\u2192'; b.setAttribute('aria-label', d < 0 ? 'Previous strategy' : 'Next strategy');
		b.addEventListener('click', function () {
			var step = track.children[0].getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0);
			track.scrollBy({ left: d * step, behavior: still ? 'auto' : 'smooth' });
		});
		nav.append(b);
	});
	track.before(nav);
	track.tabIndex = 0; track.setAttribute('role', 'group'); track.setAttribute('aria-label', 'Seven strategies');
	function sync() { nav.firstChild.disabled = track.scrollLeft < 2; nav.lastChild.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 2; }
	track.addEventListener('scroll', sync, { passive: true }); window.addEventListener('resize', sync); sync();
});

/* Seven Strategies scroll: in every group "nu-steps", the strategy being read (the last one whose text has come up past
   the middle of the screen) gets .is-on, which shows its photo in the shared frame. */
(function () {
	var lists = Array.prototype.slice.call(document.querySelectorAll('.nu-steps')), queued = 0;
	if (!lists.length) return;
	lists.forEach(function (l) { l.classList.add('is-live'); l.children[0].classList.add('is-on'); });
	function frame() {
		queued = 0;
		var line = window.innerHeight * .5;
		lists.forEach(function (l) {
			if (!l.offsetParent) return;
			var on = 0;
			Array.prototype.forEach.call(l.children, function (st, i) { if (st.querySelector('.nu-step-body').getBoundingClientRect().top < line) on = i; });
			Array.prototype.forEach.call(l.children, function (st, i) { st.classList.toggle('is-on', i === on); });
		});
	}
	function kick() { if (!queued) queued = requestAnimationFrame(frame); }
	window.addEventListener('scroll', kick, { passive: true }); window.addEventListener('resize', kick); frame();
})();

/* Globe: every group "nu-globe" gets a canvas drawn as a horizon, the way the Global University System page does it: only the
   top of a large globe shows, rising from the bottom of the band, turned to the northern hemisphere where the 14 campuses are.
   It sways slowly so every campus stays in view; dragging turns it. Needs globe-data.js for the land outlines. */
(function () {
	var D = window.NU_GLOBE, boxes = document.querySelectorAll('.nu-globe');
	if (!D || !boxes.length) return;
	var CAMPUSES = [[42.34, -71.09, 'Boston'], [42.42, -70.91, 'Nahant'], [42.5, -71.2, 'Burlington'], [43.66, -70.26, 'Portland'],
		[35.23, -80.84, 'Charlotte'], [38.88, -77.11, 'Arlington'], [25.77, -80.19, 'Miami'], [43.65, -79.38, 'Toronto'],
		[49.28, -123.12, 'Vancouver'], [47.62, -122.34, 'Seattle'], [37.34, -121.89, 'Silicon Valley'], [37.78, -122.18, 'Oakland'],
		[51.51, -0.07, 'London'], [40.77, -73.96, 'New York City']];
	var RAD = Math.PI / 180, still = window.matchMedia('(prefers-reduced-motion: reduce)').matches, HOME = -62, LAT = -2;
	var OFF = { Boston: [44, 30], Burlington: [-22, -46], Nahant: [52, 2], Portland: [40, -34], 'New York City': [40, 34], Arlington: [-60, 10], Toronto: [-14, 0],
		Vancouver: [14, -12], Seattle: [14, 12], Oakland: [14, -13], 'Silicon Valley': [14, 13] }; // label offsets for campuses within a fingertip of each other
	boxes.forEach(function (box) {
		// colours from the band the globe sits in: its text colour draws, its background is the ground
		var band = box.closest('.has-background') || box, INK = getComputedStyle(band).color, GROUND = getComputedStyle(band).backgroundColor;
		var light = /^rgba?\((\d+)/.test(GROUND) && +RegExp.$1 > 128, SPHERE = light ? ['#f4f4f4', '#e6e6e6'] : ['#2a2629', GROUND];
		var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
		cv.setAttribute('role', 'img');
		cv.setAttribute('aria-label', 'The top of a globe, turned to North America and the North Atlantic, with a pin on each of Northeastern’s 14 campuses.');
		box.append(cv);
		var W = 0, H = 0, R = 0, cx = 0, cy = 0, lon = HOME, t = 0, drag = null, taken = false, seen = false, raf = 0;
		function size() {
			var d = Math.min(window.devicePixelRatio || 1, 2), top = 28; W = cv.clientWidth; H = cv.clientHeight;
			var chord = Math.min(W, 1500) * .98, depth = H - top; // the globe's cut edge spans the band; its top clears the text above
			R = Math.max((chord * chord / 4 + depth * depth) / (2 * depth), W * .62); cx = W / 2; cy = top + R;
			cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0);
		}
		function at(la, lo) { // [x, y, facing the viewer > 0]
			var f = la * RAD, l = (lo - lon) * RAD, f0 = LAT * RAD;
			return [cx + R * Math.cos(f) * Math.sin(l), cy - R * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l)),
				Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l)];
		}
		function label(text, x, y) { // a pill beside the pin; crowded neighbours get theirs set off on a short line
			var o = OFF[text], k = Math.min(1, R / 700), w = ctx.measureText(text).width + 14, h = 22;
			var ox = o ? o[0] * k : 12, oy = o ? o[1] * k : 0, bx = ox < 0 ? x + ox - w : x + ox, by = y + oy - h / 2;
			if (o) { ctx.globalAlpha = .5; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ox < 0 ? bx + w : bx, y + oy); ctx.stroke(); }
			ctx.globalAlpha = light ? .92 : .8; ctx.fillStyle = GROUND; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, h / 2); else ctx.rect(bx, by, w, h); ctx.fill();
			ctx.globalAlpha = 1; ctx.fillStyle = INK; ctx.fillText(text, bx + 7, by + h / 2 + .5);
		}
		function draw() {
			var la, lo, q, pen;
			ctx.clearRect(0, 0, W, H);
			var g = ctx.createRadialGradient(cx - R * .3, cy - R * .7, R * .1, cx, cy, R);
			g.addColorStop(0, SPHERE[0]); g.addColorStop(1, SPHERE[1]);
			ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = g; ctx.fill();
			ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
			ctx.strokeStyle = INK; ctx.globalAlpha = .06; ctx.lineWidth = 1; // graticule
			for (lo = -180; lo < 180; lo += 30) { ctx.beginPath(); pen = false; for (la = -90; la <= 90; la += 4) { q = at(la, lo); if (q[2] > 0) { pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true; } else pen = false; } ctx.stroke(); }
			for (la = -60; la <= 60; la += 30) { ctx.beginPath(); pen = false; for (lo = -180; lo <= 180; lo += 4) { q = at(la, lo); if (q[2] > 0) { pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true; } else pen = false; } ctx.stroke(); }
			var arc = function (a0, a1) { var d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; ctx.arc(cx, cy, R, a0, a0 + d, d < 0); };
			ctx.fillStyle = INK; ctx.beginPath();
			D.land.forEach(function (ring) { // visible stretches joined along the horizon, so rings that wrap the far side close correctly
				var started = false, firstA = null, lastA = null, exitA = null;
				ring.forEach(function (pt) {
					var s = at(pt[1], pt[0]);
					if (s[2] > 0) {
						var a = Math.atan2(s[1] - cy, s[0] - cx);
						if (!started) { ctx.moveTo(s[0], s[1]); started = true; firstA = a; }
						else if (exitA !== null) { arc(exitA, a); ctx.lineTo(s[0], s[1]); exitA = null; }
						else ctx.lineTo(s[0], s[1]);
						lastA = a;
					} else if (started && exitA === null) exitA = lastA;
				});
				if (!started) return;
				if (exitA !== null) arc(exitA, firstA);
				ctx.closePath();
			});
			ctx.globalAlpha = light ? .13 : .1; ctx.fill(); ctx.globalAlpha = light ? .2 : .16; ctx.stroke();
			ctx.restore();
			ctx.globalAlpha = .22; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
			var pins = CAMPUSES.map(function (k) { return [at(k[0], k[1]), k[2]]; }).filter(function (k) { return k[0][2] > .05; });
			pins.forEach(function (k) { // solid pin, soft halo, a ground-coloured ring so neighbours stay distinct
				var p = k[0];
				ctx.beginPath(); ctx.arc(p[0], p[1], 13, 0, 7); ctx.fillStyle = INK; ctx.globalAlpha = .16; ctx.fill();
				ctx.beginPath(); ctx.arc(p[0], p[1], 6.5, 0, 7); ctx.fillStyle = GROUND; ctx.globalAlpha = 1; ctx.fill();
				ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 7); ctx.fillStyle = INK; ctx.fill();
			});
			if (W >= 700) { // phones: too tight to name the pins
				ctx.font = "600 13px 'FF Real Head', 'Inter Tight', Lato, sans-serif"; ctx.textBaseline = 'middle';
				pins.forEach(function (k) { label(k[1], k[0][0], k[0][1]); });
			}
			var fade = ctx.createLinearGradient(0, H * .84, 0, H); // the globe dissolves into the band's colour instead of being cut off
			fade.addColorStop(0, GROUND.replace('rgb(', 'rgba(').replace(')', ', 0)')); fade.addColorStop(1, GROUND);
			ctx.fillStyle = fade; ctx.fillRect(0, H * .84, W, H * .16 + 1);
		}
		function tick() {
			raf = 0;
			if (!taken) { t += 1 / 60; lon = HOME + 7 * Math.sin(t / 6); } // a slow sway; every campus stays on screen
			draw();
			if (seen && !still && !taken) raf = requestAnimationFrame(tick);
		}
		cv.addEventListener('pointerdown', function (ev) { drag = [ev.clientX, lon]; taken = true; cv.setPointerCapture(ev.pointerId); });
		cv.addEventListener('pointermove', function (ev) {
			if (!drag) return;
			lon = drag[1] - (ev.clientX - drag[0]) / R / RAD;
			if (!raf) raf = requestAnimationFrame(function () { raf = 0; draw(); });
		});
		['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = null; }); });
		window.addEventListener('resize', function () { size(); draw(); });
		size(); draw();
		if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen && cv.clientWidth !== W) size(); if (seen && !raf && !still && !taken) tick(); }).observe(cv);
	});
})();
