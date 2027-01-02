// Dark mode for every page except the editor, which has its own button in Settings; both share one choice, kept in this browser.
// A plain script in <head>, so the page is dark before anything is drawn.
(function () {
  var KEY = 'circuitdynamix.dark', root = document.documentElement;
  function saved() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function show(on) {
    root.classList.toggle('dark', on);
    if (document.body) document.body.classList.toggle('dark', on);
    var bar = document.querySelector('meta[name=theme-color]');
    if (bar) bar.content = on ? '#17191b' : '#ffc928';
    document.querySelectorAll('.dark-switch').forEach(function (b) { b.setAttribute('aria-pressed', on); });
  }
  show(saved());
  document.addEventListener('DOMContentLoaded', function () {
    show(saved());
    document.querySelectorAll('.dark-switch').forEach(function (b) {
      b.addEventListener('click', function () {
        var on = !root.classList.contains('dark');
        try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* storage is off: it lasts until the page is left */ }
        show(on);
      });
    });
  });
  addEventListener('storage', function (e) { if (e.key === KEY) show(saved()); });        // changed in another tab
  addEventListener('pageshow', function (e) { if (e.persisted) show(saved()); });         // changed on another page, then Back
})();
