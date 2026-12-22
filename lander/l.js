/* ApexLine lander system: shared behaviour for home, /workshops/ and /yards/.
   Every effect uses transform or opacity only, reads layout before it writes, and is off under prefers-reduced-motion. */
(function(){
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var IO = 'IntersectionObserver' in window;
  function $(s, r){ return (r || document).querySelector(s); }
  function $$(s, r){ return [].slice.call((r || document).querySelectorAll(s)); }
  if (calm) document.documentElement.dataset.calm = 1;

  /* reveal on scroll */
  var rvs = $$('.rv');
  if (IO && !calm) {
    var io = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -10% 0px', threshold: .01 });
    rvs.forEach(function(el){ io.observe(el); });
  } else rvs.forEach(function(el){ el.classList.add('in'); });

  /* statement: split into words that light up as the paragraph passes the middle of the screen */
  var big = $('#big'), words = [];
  if (big) (function split(node, hot){
    [].slice.call(node.childNodes).forEach(function(n){
      if (n.nodeType === 3) {
        var frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(function(t){ if (!t) return; if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; } var s = document.createElement('span'); s.className = 'w' + (hot ? ' hot' : ''); s.textContent = t; words.push(s); frag.appendChild(s); });
        node.replaceChild(frag, n);
      } else if (n.nodeType === 1) split(n, hot || n.hasAttribute('data-hot'));
    });
  })(big, false);

  /* one scroll loop: reads first, then writes */
  var nav = $('#nav'), stage = $('#stage'), scr = $('#scr'), ph = $('#ph'), back = $('#back');
  var glows = $$('.sky .glow'), sts = $$('.st'), frs = $$('.fr'), dots = $$('.dots i');
  var mcta = $('#mcta'), book = $('#book'), cur = 0, ticking = false;
  function frame(){
    ticking = false;
    var vh = window.innerHeight, y = window.scrollY;
    var r = stage ? stage.getBoundingClientRect() : null, br = big ? big.getBoundingClientRect() : null, bk = book ? book.getBoundingClientRect() : null;
    var gr = glows.map(function(g){ return g.parentNode.getBoundingClientRect(); });
    var best = cur, bd = 1e9;
    sts.forEach(function(s, i){ var rr = s.getBoundingClientRect(), d = Math.abs(rr.top + rr.height / 2 - vh / 2); if (d < bd) { bd = d; best = i; } });

    if (nav) nav.classList.toggle('scrolled', y > 8);
    if (!calm) {
      if (r && scr) {
        var e = 1 - Math.pow(1 - Math.min(1, Math.max(0, (vh - r.top) / (vh * .9))), 3);
        scr.style.transform = 'rotateX(' + (22 * (1 - e)).toFixed(2) + 'deg) scale(' + (.86 + .14 * e).toFixed(4) + ') translateY(' + (40 * (1 - e)).toFixed(1) + 'px)';
        if (ph) { ph.style.transform = 'translateY(' + (120 * (1 - e)).toFixed(1) + 'px)'; ph.style.opacity = Math.min(1, e * 1.6).toFixed(3); }
        if (back) back.style.transform = 'translateY(' + (60 * (1 - e)).toFixed(1) + 'px) scale(' + (.94 + .06 * e).toFixed(4) + ')';
      }
      glows.forEach(function(g, i){ var p = (gr[i].top + gr[i].height / 2 - vh / 2) / vh; g.style.translate = '0 ' + (p * -60).toFixed(1) + 'px'; });
    }
    if (br) {
      var bp = (vh * .78 - br.top) / (br.height + vh * .2);
      var lit = calm ? words.length : Math.round(Math.max(0, Math.min(1, bp)) * words.length);
      for (var i = 0; i < words.length; i++) words[i].classList.toggle('on', i < lit);
    }
    if (best !== cur || !frs.some(function(f){ return f.classList.contains('on'); })) {
      cur = best; sts.forEach(function(s, i){ s.classList.toggle('on', i === cur); }); frs.forEach(function(f, i){ f.classList.toggle('on', i === cur); }); dots.forEach(function(d, i){ d.classList.toggle('on', i === cur); });
    }
    if (mcta && bk) mcta.classList.toggle('show', y > vh * .9 && !(bk.top < vh && bk.bottom > 0));
  }
  function onScroll(){ if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll); frame();

  /* pause the background animations of any section that is off screen */
  if (IO) { var po = new IntersectionObserver(function(es){ es.forEach(function(e){ e.target.classList.toggle('paused', !e.isIntersecting); }); }, { rootMargin: '100px 0px' });
    $$('.atmo').forEach(function(s){ po.observe(s); }); }

  /* magnetic CTA: leans toward the cursor, the label leans further */
  if (fine && !calm) $$('.magnetic').forEach(function(b){
    var lbl = $('.lbl', b);
    b.addEventListener('pointermove', function(e){ var r = b.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; b.style.transform = 'translate(' + x * .16 + 'px,' + y * .26 + 'px)'; if (lbl) lbl.style.transform = 'translate(' + x * .08 + 'px,' + y * .12 + 'px)'; });
    b.addEventListener('pointerleave', function(){ b.style.transform = ''; if (lbl) lbl.style.transform = ''; });
  });

  /* origin-aware menu: grows out of the button you pressed */
  var p = $('#prod');
  if (p) {
    var pb = $('.prod-btn', p), pm = $('.prod-menu', p);
    var setMenu = function(open){
      if (open) { var b = pb.getBoundingClientRect(), m = pm.getBoundingClientRect(); pm.style.transformOrigin = (b.left + b.width / 2 - m.left) + 'px -6px'; }
      p.classList.toggle('open', open); pb.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    pb.addEventListener('click', function(e){ e.stopPropagation(); setMenu(!p.classList.contains('open')); });
    document.addEventListener('click', function(e){ if (!p.contains(e.target)) setMenu(false); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && p.classList.contains('open')) { setMenu(false); pb.focus(); } });
    p.addEventListener('focusout', function(e){ if (e.relatedTarget && !p.contains(e.relatedTarget)) setMenu(false); });
  }

  /* video: a small tile opens the film in a pop-up; streams in chunks (HLS), mp4 if that fails */
  var vb = $('#vplay'), vm = $('#vmodal');
  if (vb && vm) {
    var v = $('video', vm), vc = $('#vclose'), hls = vb.dataset.hls, mp4 = vb.dataset.mp4, srcSet = false;
    var setSrc = function(){
      if (srcSet) return; srcSet = true;
      if (v.canPlayType('application/vnd.apple.mpegurl')) { v.src = hls; v.play().catch(function(){}); return; }
      var s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js';
      s.onload = function(){ if (window.Hls && Hls.isSupported()) { var h = new Hls({ maxBufferLength: 30 }); h.loadSource(hls); h.attachMedia(v); h.on(Hls.Events.MANIFEST_PARSED, function(){ v.play().catch(function(){}); }); h.on(Hls.Events.ERROR, function(ev, d){ if (d && d.fatal) { h.destroy(); v.src = mp4; v.play().catch(function(){}); } }); } else { v.src = mp4; v.play().catch(function(){}); } };
      s.onerror = function(){ v.src = mp4; v.play().catch(function(){}); };
      document.head.appendChild(s);
    };
    var open = function(){ vm.hidden = false; document.body.style.overflow = 'hidden'; v.controls = true; if (srcSet) v.play().catch(function(){}); else setSrc(); vc.focus(); };
    var close = function(){ if (vm.hidden) return; v.pause(); vm.hidden = true; document.body.style.overflow = ''; vb.focus(); };
    vb.addEventListener('click', open); vc.addEventListener('click', close);
    vm.addEventListener('click', function(e){ if (e.target === vm) close(); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape') close(); });
  }

  /* Calendly: loaded only when the booking section is near, so the page stays fast on 4G */
  if (book && $('#cal')) {
    var calLoaded = false;
    var loadCal = function(){ if (calLoaded) return; calLoaded = true; var s = document.createElement('script'); s.src = 'https://assets.calendly.com/assets/external/widget.js'; s.async = true; document.body.appendChild(s); };
    if (IO) new IntersectionObserver(function(es, o){ if (es[0].isIntersecting){ o.disconnect(); loadCal(); } }, { rootMargin: '900px 0px' }).observe(book); else loadCal();
    if (location.hash === '#book') loadCal();
  }
})();
