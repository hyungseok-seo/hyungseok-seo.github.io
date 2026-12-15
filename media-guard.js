// Limit casual saving of media without changing navigation or player controls.
(() => {
  const protectMedia = event => {
    if (event.target instanceof Element && event.target.closest('img, video')) {
      event.preventDefault();
    }
  };
  document.addEventListener('contextmenu', protectMedia, true);
  document.addEventListener('dragstart', protectMedia, true);
})();
