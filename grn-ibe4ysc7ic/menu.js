/* GRN Personal HQ: arrange your own menu (27 Dec, Jack: "make it fully customizable ... you can drag and drop and adjust it all yourself").
   Settings > Your menu. Hold the dots beside a section and drag it, with a mouse or a finger, into any place in any group.
   The order is saved in his account (the 'nav_order' pref), so it follows him to every device. The side menu, the phone
   menu and the dartboard all read it. Reset to default puts the built-in order back (Mindset under Today).
   The coach's view-only login never sees Settings and cannot save it. */
(function () {
  var G = window.GRN, esc = G.esc, $ = G.$, $$ = G.$$;
  var GRIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
  var NAME = { '': 'At the top' };
  function same(a, b) { return a.length === b.length && a.every(function (x, i) { return x.k === b[i].k && x.g === b[i].g; }); }

  G.menuBox = function () {
    if (G.isViewer && G.isViewer()) return '';
    var cur = G.sections(), custom = !same(cur, G.navDefault());
    return '<div class="box" id="navBox"><div class="box-h"><h2>Your menu</h2><div class="r"><button class="btn ghost sm" id="navReset"' + (custom ? '' : ' disabled') + '>Reset to default</button></div></div>' +
      '<p class="note nv-tip">Hold the dots <span class="nv-tg">' + GRIP + '</span> beside a section and drag it where you want it, in any group. Your side menu, phone menu and dartboard all follow, on every device.</p>' +
      '<div class="nvl" id="navList">' + G.GROUPS.map(function (g) {
        var its = cur.filter(function (x) { return x.g === g; });
        return '<div class="nvg" data-ng="' + esc(g) + '"><div class="nvh">' + esc(NAME[g] !== undefined ? NAME[g] : g) + '</div><div class="nvi-l" data-nl>' +
          its.map(function (x) { return '<div class="nvi" data-nk="' + x.k + '"><button class="pgrip" data-ngrip aria-label="Move ' + esc(x.t) + '. Drag, or use the up and down arrow keys" title="Hold and drag to move">' + GRIP + '</button><svg class="nvic" viewBox="0 0 24 24">' + x.i + '</svg><span>' + esc(x.t) + '</span></div>'; }).join('') +
          '<div class="nv-empty">Drop a section here</div></div></div>';
      }).join('') + '</div></div>';
  };

  function readOrder(list) { return $$('[data-nk]', list).map(function (el) { return [el.dataset.nk, el.closest('[data-ng]').dataset.ng]; }); }
  function save(list, msg) {
    if (G.isViewer && G.isViewer()) { G.toast('View only'); return G.render(); }
    var ord = readOrder(list), def = G.navDefault(), isDef = ord.length === def.length && ord.every(function (x, i) { return x[0] === def[i].k && x[1] === def[i].g; });
    return G.setPref('nav_order', isDef ? null : ord).then(function () { G.toast(msg || 'Menu saved'); G.render(); }).catch(function (e) { G.fail(e); G.render(); });
  }

  G.menuWire = function (pg) {
    var box = $('#navBox', pg); if (!box) return;
    var list = $('#navList', box), st = null, raf = 0;
    if (/^#settings\/menu/.test(location.hash) && box.scrollIntoView) setTimeout(function () { box.scrollIntoView({ block: 'start', behavior: 'smooth' }); box.classList.add('nv-flash'); }, 60);
    $('#navReset', box).addEventListener('click', function () {
      if (!confirm('Put the menu back to the default order?')) return;
      G.setPref('nav_order', null).then(function () { G.toast('Menu back to the default order'); G.render(); }).catch(G.fail);
    });
    var place = function () {
      if (!st) return;
      var under = document.elementFromPoint(st.x, st.y); if (!under) return;
      var row = under.closest('[data-nk]');
      if (row && row !== st.el && list.contains(row)) { var r = row.getBoundingClientRect(); row.parentNode.insertBefore(st.el, st.y < r.top + r.height / 2 ? row : row.nextSibling); return; }
      var grp = under.closest('[data-ng]'); if (!grp || !list.contains(grp)) return;
      var l = $('[data-nl]', grp); if (st.el.parentNode === l && !under.closest('.nvh')) return;
      var its = $$('[data-nk]', l).filter(function (x) { return x !== st.el; });
      // Over a heading: go to the top of that group. Anywhere else in the group: go to the end of it.
      if (under.closest('.nvh')) l.insertBefore(st.el, its[0] || $('.nv-empty', l)); else l.insertBefore(st.el, $('.nv-empty', l));
    };
    var edge = function () { if (!st) return; var y = st.y, h = window.innerHeight, v = y < 90 ? -Math.ceil((90 - y) / 6) : y > h - 90 ? Math.ceil((y - (h - 90)) / 6) : 0; if (v) { window.scrollBy(0, v); place(); } raf = requestAnimationFrame(edge); };
    var end = function (ok) {
      if (!st) return; var s0 = st; st = null; cancelAnimationFrame(raf);
      s0.el.classList.remove('dragging'); list.classList.remove('nv-drag');
      if (!ok) return G.render();
      if (JSON.stringify(readOrder(list)) === s0.before) return G.render();
      save(list, 'Menu saved');
    };
    var onMove = function (e) {
      if (!st || e.pointerId !== st.id) return; st.x = e.clientX; st.y = e.clientY;
      if (!st.moved) { if (Math.abs(st.x - st.sx) + Math.abs(st.y - st.sy) < 6) return; st.moved = true; st.el.classList.add('dragging'); list.classList.add('nv-drag'); raf = requestAnimationFrame(edge); }
      e.preventDefault(); place();
    };
    var unhook = function () { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onCancel); };
    var onUp = function (e) { if (!st || e.pointerId !== st.id) return; unhook(); if (st.moved) end(true); else st = null; };
    var onCancel = function () { unhook(); if (st) { if (st.moved) end(false); else st = null; } };
    $$('[data-ngrip]', list).forEach(function (h) {
      var el = h.closest('[data-nk]');
      h.addEventListener('pointerdown', function (e) {
        if (e.button > 0 || st) return; e.preventDefault();
        st = { el: el, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, id: e.pointerId, moved: false, before: JSON.stringify(readOrder(list)) };
        window.addEventListener('pointermove', onMove, { passive: false }); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onCancel);
      });
      // Keys: up and down move one place, and across into the next group at its edge.
      h.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault();
        var up = e.key === 'ArrowUp', l = el.parentNode, sibs = $$('[data-nk]', l), i = sibs.indexOf(el), to = sibs[i + (up ? -1 : 1)];
        if (to) l.insertBefore(el, up ? to : to.nextSibling);
        else {
          var gs = $$('[data-ng]', list), gi = gs.indexOf(el.closest('[data-ng]')), ng = gs[gi + (up ? -1 : 1)]; if (!ng) return;
          var nl = $('[data-nl]', ng), nits = $$('[data-nk]', nl);
          nl.insertBefore(el, up ? $('.nv-empty', nl) : (nits[0] || $('.nv-empty', nl)));
        }
        var k = el.dataset.nk;
        save(list, 'Menu saved').then(function () { var again = $('[data-nk="' + k + '"] [data-ngrip]'); if (again) again.focus(); });
      });
    });
  };
})();
