/* Student videos + photo gallery. Content comes from assets/media.json (update it with tools/add_media.py). */
(function () {
  var targets = document.querySelectorAll('[data-media]');
  if (!targets.length) return;
  var ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }

  /* ---- videos: one plays at a time, with sound and native controls ---- */
  function renderVideos(box, list, limit) {
    box.innerHTML = '';
    list.slice(0, limit || list.length).forEach(function (v, i) {
      var label = (v.title || 'Student review') + ' ' + (i + 1);
      var card = el('<div class="mx-vcard"><video preload="none" playsinline poster="' + esc(v.poster) + '"><source src="' + esc(v.src) + '" type="video/mp4"></video>' +
        '<button type="button" class="mx-vplay" aria-label="Play ' + esc(label) + '"><span class="mx-pbtn">' + ICON.play + '</span>' +
        '<span class="mx-vmeta"><b>' + esc(v.title || 'Student review') + '</b><span>' + esc(v.duration || '') + '</span></span></button></div>');
      var video = card.querySelector('video');
      card.querySelector('.mx-vplay').addEventListener('click', function () {
        document.querySelectorAll('.mx-vcard video').forEach(function (o) { if (o !== video) o.pause(); });
        card.classList.add('is-playing'); video.controls = true; video.play();
      });
      video.addEventListener('play', function () { document.querySelectorAll('.mx-vcard video').forEach(function (o) { if (o !== video) o.pause(); }); });
      video.addEventListener('ended', function () { card.classList.remove('is-playing'); video.controls = false; video.load(); });
      box.appendChild(card);
    });
  }

  /* ---- lightbox ---- */
  var lb, lbImg, lbCap, lbCount, set = [], at = 0, lastFocus = null;
  function buildLightbox() {
    lb = el('<div class="mx-lb" role="dialog" aria-modal="true" aria-label="Photo viewer"><span class="mx-count"></span><figure><img alt=""><figcaption></figcaption></figure>' +
      '<button type="button" class="mx-x" aria-label="Close">' + ICON.x + '</button><button type="button" class="mx-prev" aria-label="Previous photo">' + ICON.prev + '</button>' +
      '<button type="button" class="mx-next" aria-label="Next photo">' + ICON.next + '</button></div>');
    document.body.appendChild(lb);
    lbImg = lb.querySelector('img'); lbCap = lb.querySelector('figcaption'); lbCount = lb.querySelector('.mx-count');
    lb.querySelector('.mx-x').onclick = close;
    lb.querySelector('.mx-prev').onclick = function () { show(at - 1); };
    lb.querySelector('.mx-next').onclick = function () { show(at + 1); };
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.hasAttribute('open')) return;
      if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(at - 1); else if (e.key === 'ArrowRight') show(at + 1);
      else if (e.key === 'Tab') { var b = lb.querySelectorAll('button'), f = b[0], l = b[b.length - 1]; if (e.shiftKey && document.activeElement === f) { l.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === l) { f.focus(); e.preventDefault(); } }
    });
    var sx = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1)); sx = null; });
  }
  function show(i) { at = (i + set.length) % set.length; var p = set[at]; lbImg.src = p.src; lbImg.alt = p.alt || ''; lbCap.textContent = p.alt || ''; lbCount.textContent = (at + 1) + ' / ' + set.length; }
  function open(photos, i, from) { if (!lb) buildLightbox(); set = photos; lastFocus = from; show(i); lb.setAttribute('open', ''); document.body.style.overflow = 'hidden'; lb.querySelector('.mx-x').focus(); }
  function close() { lb.removeAttribute('open'); document.body.style.overflow = ''; if (lastFocus) lastFocus.focus(); }

  function thumb(p, photos, i) {
    var b = el('<button type="button" class="mx-ph" aria-label="Open photo: ' + esc(p.alt) + '"><img src="' + esc(p.thumb || p.src) + '" alt="' + esc(p.alt) + '" loading="lazy" width="' + (p.w || 640) + '" height="' + (p.h || 427) + '"></button>');
    b.addEventListener('click', function () { open(photos, i, b); });
    return b;
  }
  function renderLatest(box, albums, limit) {
    var a = albums[0]; box.innerHTML = '';
    if (!a || !a.photos.length) return;
    var tag = document.querySelector('[data-media-albumtag]');
    if (tag) tag.innerHTML = 'Latest album: <b>' + esc(a.title) + '</b> · ' + esc(a.date);
    var total = albums.reduce(function (n, x) { return n + x.photos.length; }, 0);
    a.photos.slice(0, limit).forEach(function (p, i) { box.appendChild(thumb(p, a.photos, i)); });
    box.appendChild(el('<a class="mx-more" href="gallery">View full gallery<span>' + total + ' photos · ' + albums.length + (albums.length === 1 ? ' album' : ' albums') + '</span></a>'));
  }
  function renderAlbums(box, albums) {
    box.innerHTML = '';
    if (!albums.length) { box.appendChild(el('<p class="mx-empty">New photos are coming soon.</p>')); return; }
    albums.forEach(function (a) {
      var sec = el('<section class="mx-album" id="album-' + esc(a.id) + '"><div class="mx-album-head"><h2>' + esc(a.title) + '</h2><span>' + esc(a.date) + ' · ' + a.photos.length + ' photos</span></div><div class="mx-grid"></div></section>');
      var g = sec.querySelector('.mx-grid');
      a.photos.forEach(function (p, i) { g.appendChild(thumb(p, a.photos, i)); });
      box.appendChild(sec);
    });
  }

  function renderFeatured(box, f) {
    box.innerHTML = '';
    if (!f || !f.photos || !f.photos.length) { var sec = box.closest('section'); if (sec) sec.hidden = true; return; }
    var head = el('<div class="mx-head"><div><span class="mx-eyebrow">Featured</span><h2 class="mx-title mx-feat-title">' + esc(f.title) + '</h2>' +
      (f.subtitle ? '<p class="mx-sub">' + esc(f.subtitle) + '</p>' : '') + '</div>' +
      (f.download ? '<a class="btn btn-primary lift mx-dl" href="' + esc(f.download) + '" download>' + esc(f.download_label || 'Download') + '</a>' : '') + '</div>');
    var grid = el('<div class="mx-feat"></div>');
    f.photos.forEach(function (p, i) {
      var b = el('<button type="button" class="mx-ph mx-page" aria-label="Open full screen: ' + esc(p.alt) + '"><img src="' + esc(p.src) + '" alt="' + esc(p.alt) + '" width="' + (p.w || 760) + '" height="' + (p.h || 1024) + '"></button>');
      b.addEventListener('click', function () { open(f.photos, i, b); });
      grid.appendChild(b);
    });
    box.appendChild(head); box.appendChild(grid);
  }

  fetch('assets/media.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
    targets.forEach(function (box) {
      var kind = box.getAttribute('data-media'), limit = parseInt(box.getAttribute('data-limit') || '0', 10);
      if (kind === 'videos') renderVideos(box, d.videos || [], limit);
      else if (kind === 'latest') renderLatest(box, d.albums || [], limit || 7);
      else if (kind === 'albums') renderAlbums(box, d.albums || []);
      else if (kind === 'featured') renderFeatured(box, d.featured);
    });
  }).catch(function () { targets.forEach(function (box) { box.innerHTML = '<p class="mx-empty">Photos and videos could not be loaded right now.</p>'; }); });
})();
