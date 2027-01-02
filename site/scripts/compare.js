// The comparison page in a narrow window: the rows of each group
// (.cp-fold) fold away under their number, so the groups can be seen at a
// glance. They open on a press, by a link to their group and when the
// address names one of their rows. In a wide window they are open, and so
// they are everywhere without this script.
(function () {
  'use strict';
  var folds = Array.prototype.slice.call(document.querySelectorAll('.cp-fold'));
  var narrow = window.matchMedia('(max-width: 47.99rem)');
  var show = function (hash) {
    var target = document.getElementById(hash.slice(1));
    var group = target && target.closest('.cp-group');
    var fold = group && group.querySelector('.cp-fold');
    if (!fold || fold.open) return;
    fold.open = true;
    target.scrollIntoView();
  };
  var set = function () {
    folds.forEach(function (fold) {
      fold.open = !narrow.matches;
    });
    show(location.hash);
  };
  narrow.addEventListener('change', set);
  window.addEventListener('hashchange', function () {
    show(location.hash);
  });
  // A link to what the address names already changes no address.
  document.addEventListener('click', function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (link) show(link.getAttribute('href'));
  });
  set();
})();
