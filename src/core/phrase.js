/**
 * Phrase assembly, shared by both places that speak.
 *
 * Lives in `core/` because BOTH the commentary brain (`commentary/generator.js`) and the reflex
 * booth (`game/announcer.js`) need it, and `game/` may never import from `commentary/` — see the
 * architecture rules in CLAUDE.md. Duplicating six lines in two files would have been the other
 * option and would have drifted.
 *
 * A segmented template is a list of SEGMENTS, each an array of interchangeable alternatives. The
 * line is one pick from each, concatenated. An empty string in a segment means "leave it out".
 * Five segments of five alternatives is three thousand lines from one entry, which is the only
 * way to get several games without a repeat.
 */

/** Assemble one line from a template's segments. */
export function assemble(parts) {
  let out = '';
  for (const seg of parts) {
    if (!seg || !seg.length) continue;
    out += seg[Math.floor(Math.random() * seg.length)];
  }
  return tidy(out);
}

/** Collapse the seams: doubled spaces, and spaces left in front of punctuation. */
export const tidy = (s) => s.replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim();

/** A line has to start with a capital — templates often begin with a lowercase slot. */
export const capitalise = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** How many distinct lines a template can produce. Used by the coverage reports. */
export const variantCount = (t) =>
  (t?.parts ? t.parts.reduce((n, seg) => n * Math.max(1, seg.length), 1) : (t?.lines?.length || 0));
