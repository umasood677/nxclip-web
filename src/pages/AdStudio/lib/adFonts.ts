import { CANONICAL_FACE_OPTIONS } from '../../../lib/clipTypography/canonicalFaces';
import { canonicalBrowserFamily } from '../../../lib/clipTypography/canonicalLayout';

/** Shared with Image/Clip; exact weight and style are part of the saved identity. */
export const AD_STUDIO_FONTS = CANONICAL_FACE_OPTIONS;

export function resolveAdFaceId(id = 'montserrat', weight: number | string = 700): string {
  const exact = AD_STUDIO_FONTS.find(face => face.id === id);
  if (exact) return exact.id;
  const family = id.toLowerCase().replaceAll('_', '-').replaceAll(' ', '-');
  const alias = family === 'impact' ? 'anton' : family === 'playfair' ? 'playfair-display' : family;
  const options = AD_STUDIO_FONTS.filter(face => face.id.startsWith(`${alias}-`) && face.style === 'normal');
  return [...options].sort((a, b) => Math.abs(a.weight - Number(weight)) - Math.abs(b.weight - Number(weight)))[0]?.id ?? 'montserrat-800-normal';
}

export function canonicalAdFontStyle(id?: string) {
  const face = AD_STUDIO_FONTS.find(face => face.id === id);
  return face ? { fontFamily: `"${canonicalBrowserFamily(face.id)}"`, fontWeight: face.weight, fontStyle: face.style, fontSynthesis: 'none' as const } : {};
}

const SERIF_FAMILIES = new Set(["Playfair Display"]);

function normalizeFontKey(fontIdOrFamily: string): string {
  return fontIdOrFamily.toLowerCase().replace(/\s+/g, "_");
}

export function resolveAdFontFamily(fontIdOrFamily?: string): string {
  if (!fontIdOrFamily) return "Montserrat, sans-serif";
  const exact = AD_STUDIO_FONTS.find(face => face.id === fontIdOrFamily);
  if (exact) return `"${canonicalBrowserFamily(exact.id)}"`;
  const key = normalizeFontKey(fontIdOrFamily);
  const hit = AD_STUDIO_FONTS.find(
    (f) =>
      f.id === fontIdOrFamily ||
      f.id === key ||
      normalizeFontKey(f.family) === key ||
      f.family.toLowerCase() === fontIdOrFamily.toLowerCase() ||
      (key.includes("playfair") && f.family === "Playfair Display"),
  );
  if (hit) {
    const stack = SERIF_FAMILIES.has(hit.family) ? "serif" : "sans-serif";
    return `${hit.family}, ${stack}`;
  }
  const fallbackStack = key.includes("playfair") ? "serif" : "sans-serif";
  return `${fontIdOrFamily}, ${fallbackStack}`;
}
