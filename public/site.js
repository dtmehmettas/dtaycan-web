(function () {
  var menu = document.getElementById('menu');
  var burger = document.getElementById('burger');
  if (burger && menu) {
    function closeMenu() {
      menu.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) {
        closeMenu();
        burger.focus();
      }
    });
    burger.addEventListener('click', function () {
      var open = menu.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { closeMenu(); });
    });
  }
  var f = document.getElementById('randevuForm');
  if (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = f.querySelector('button'); var label = btn.textContent;
      document.getElementById('formOk').hidden = true;
      document.getElementById('formErr').hidden = true;
      btn.disabled = true;
      btn.textContent = f.dataset.pending || label;
      fetch('/randevu.php', { method: 'POST', body: new FormData(f) })
        .then(function (r) { if (!r.ok) throw Error(); return r.json(); })
        .then(function (j) { if (!j.ok) throw 0; f.reset(); document.getElementById('formOk').hidden = false; document.getElementById('formErr').hidden = true; })
        .catch(function () { document.getElementById('formErr').hidden = false; })
        .finally(function () { btn.disabled = false; btn.textContent = label; });
    });
  }
})();

// Giriş fotoğrafları: 6 sn'de bir yumuşak geçiş (hareket azaltma tercihinde sabit kalır)
(function () {
  var slides = document.querySelectorAll('.hero-slide');
  var dots = document.querySelectorAll('.hero-dots span');
  if (slides.length < 2 || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  var i = 0;
  setInterval(function () {
    slides[i].classList.remove('on'); if (dots[i]) dots[i].classList.remove('on');
    i = (i + 1) % slides.length;
    slides[i].classList.add('on'); if (dots[i]) dots[i].classList.add('on');
  }, 6000);
})();

// Basında: YouTube videosu tıklanınca yüklenir (çerezsiz gömme)
document.querySelectorAll('.yt[data-yt]').forEach(function (b) {
  b.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + b.getAttribute('data-yt') + '?autoplay=1&rel=0';
    f.allow = 'accelerometer; autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true; f.title = b.getAttribute('aria-label') || 'Video';
    b.innerHTML = ''; b.appendChild(f);
  });
});

// Dil menüsü
document.querySelectorAll('.lang').forEach(function (w) {
  var b = w.querySelector('.lang-btn'); if (!b) return;
  b.addEventListener('click', function (e) { e.stopPropagation(); var o = w.classList.toggle('open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); });
  document.addEventListener('click', function () { w.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); });
});
