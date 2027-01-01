// Sets the light or dark theme the visitor chose, before the page is drawn.
// Without a choice the page follows the system's setting.
// The Simple / Technical choice is set here too, so a page whose texts
// differ by it is drawn in the visitor's choice at once.
try {
  var theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
  var depth = localStorage.getItem('depth');
  if (depth === 'simple' || depth === 'technical') document.documentElement.setAttribute('data-depth', depth);
} catch (error) {
  // Storage is not available: the page follows the system's setting.
}
