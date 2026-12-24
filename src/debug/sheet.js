/** Contact sheets: `const snap = DBG.sheet(3)` then `snap()` after each DBG.step, up to 3 x 3. */
export function sheet(n = 2) {
  const game = document.querySelector('canvas:not(#sheet)');
  let s = document.getElementById('sheet');
  if (!n) { s?.remove(); return null; }
  if (!s) {
    s = document.createElement('canvas');
    s.id = 'sheet';
    s.width = 1280;
    s.height = 720;
    s.style.cssText = 'position:fixed;left:0;top:0;z-index:9999';
    document.body.appendChild(s);
  }
  const x = s.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, 1280, 720);
  let k = 0;
  return () => {
    x.drawImage(game, (k % n) * (1280 / n), Math.floor(k / n) * (720 / n), 1280 / n, 720 / n);
    return ++k;
  };
}
