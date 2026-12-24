import { exportCareer, importCareer } from '../season/persist.js';

/**
 * CAREERS AS FILES. A save belongs to one browser at one web address, so this is how a career moves
 * to another browser or another computer, and how anybody backs one up. The file goes to the
 * player's own downloads and nowhere else.
 */

export function careerToFile(slot) {
  const f = exportCareer(slot);
  if (!f) return null;
  const url = URL.createObjectURL(new Blob([f.text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = f.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return f.name;
}

/** The biggest file worth reading. A real career is about a tenth of this. */
const TOO_BIG = 8e6;
let picker = null;

/**
 * Ask for a file and put the career in it into a slot of its own. `done` gets what `importCareer`
 * says. False when the browser will not open the window: it only does that for a key or a click.
 */
export function careerFromFile(done) {
  if (navigator.userActivation && !navigator.userActivation.isActive) return false;
  picker?.remove();
  picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.style.display = 'none';
  picker.addEventListener('change', async () => {
    const file = picker.files[0];
    if (!file) return;
    if (file.size > TOO_BIG) { done({ ok: false, why: 'THAT IS NOT A GRIDIRON BLITZ CAREER' }); return; }
    try { done(importCareer(await file.text())); } catch { done({ ok: false, why: 'THAT FILE WOULD NOT OPEN' }); }
  });
  document.body.append(picker);
  picker.click();
  return true;
}
