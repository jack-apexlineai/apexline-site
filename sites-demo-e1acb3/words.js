/* Three sites edition (6 Dec): this business says "technician", never "fitter". The screens are shared with the
   workshop demo, so the wording is changed in one place, as each piece of the page is drawn: every word on the page,
   plus tooltips and box hints. Nothing in the data is touched (a job still belongs to its technician by the same id),
   and nothing somebody typed into a box is changed. */
(function () {
  var RE = /fitter/i, ALL = /(F)(itter|ITTER)|(f)itter/g;
  function swap(t) {
    return t.replace(ALL, function (m, F, rest, f) {
      if (f) return 'technician';
      return rest === 'ITTER' ? 'TECHNICIAN' : 'Technician';
    });
  }
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1 };
  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  function text(n) {
    var p = n.parentNode;
    if (!p || SKIP[p.nodeName] || !RE.test(n.nodeValue)) return;
    if (p.isContentEditable) return;
    /* a choice in a list keeps the value the system knows it by: only the word shown changes */
    if (p.nodeName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.textContent);
    n.nodeValue = swap(n.nodeValue);
  }
  function attrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (v && RE.test(v)) el.setAttribute(ATTRS[i], swap(v));
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    attrs(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) text(n); else attrs(n); }
  }
  function title() { if (RE.test(document.title)) document.title = swap(document.title); }
  function start() {
    walk(document.body); title();
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'characterData') text(m.target);
        else if (m.type === 'attributes') attrs(m.target);
        else for (var k = 0; k < m.addedNodes.length; k++) walk(m.addedNodes[k]);
      }
      title();
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.WS = window.WS || {};
  window.WS.words = swap;   // for anything written straight to a file or a message
})();
