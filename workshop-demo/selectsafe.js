/* Dropdowns that redraw the screen (23 Dec, office iMac, Safari: picking an operator on Vehicles reloaded the page with "a
   problem occurred", every time). Safari tells the page a dropdown changed from inside its own menu code
   (WebPopupMenu::didChangeSelectedIndex, a known WebKit crash); our screens then redraw at once and throw away the very
   dropdown the menu still points at, and Safari's page process crashes. So a dropdown picked by hand is told a moment later
   instead, once Safari's menu has finished with it: the same change and input events, in the same order, on the same
   dropdown, so every screen works as before. Changes made by our own code (not by hand) go through as they always did.
   Loaded first, before any screen, on the office, the iPads and the customer portal. */
(function () {
  if (window.__selectSafe) return;
  window.__selectSafe = true;
  function later(e) {
    var t = e.target;
    if (!e.isTrusted || !t || t.tagName !== 'SELECT' || t.multiple || t.size > 1) return;
    e.stopImmediatePropagation();
    var type = e.type;
    setTimeout(function () { t.dispatchEvent(new Event(type, { bubbles: true })); }, 0);
  }
  window.addEventListener('input', later, true);
  window.addEventListener('change', later, true);
})();
