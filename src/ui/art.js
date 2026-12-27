// One decoded sheet for all the club marks. The game can start before either sheet arrives.
function sheet(url) {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.src = url;
  return img;
}
const badges = sheet(new URL('../emblems.webp', import.meta.url).href);
const modes = sheet(new URL('../modes.webp', import.meta.url).href);
export const haveBadges = () => !!badges?.naturalWidth && badges.complete;

export function emblem(ctx, cell, x, y, r) {
  if (!haveBadges() || cell < 0 || cell >= 48) return false;
  ctx.drawImage(badges, cell % 8 * 192, Math.floor(cell / 8) * 192, 192, 192,
    x - r, y - r, 2 * r, 2 * r);
  return true;
}

export function modeArt(ctx, i, x, y, w, h) {
  if (!modes?.naturalWidth || !modes.complete) return;
  const scale = Math.max(w / 754, h / 320);
  const sw = w / scale, sh = h / scale;
  ctx.drawImage(modes, i % 2 * 768 + 384 - sw / 2, Math.floor(i / 2) * 341 + 167 - sh / 2,
    sw, sh, x, y, w, h);
}
