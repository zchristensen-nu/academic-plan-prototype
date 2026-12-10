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
