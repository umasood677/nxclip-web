import parity from './parity-font-lock.json';

/** 15 canonical faces for Clip Studio authoring (weight/style encoded in face id). */
export const CANONICAL_FACE_OPTIONS = [...parity.faces].sort((a,b)=>Number(b.id==='playfair-display-400-italic')-Number(a.id==='playfair-display-400-italic')).map((face) => ({
  id: face.id as string,
  label: `${face.family} ${face.weight}${face.style === 'italic' ? ' Italic' : ''}`,
  family: face.family as string,
  weight: face.weight as number,
  style: face.style as string,
}));

export type CanonicalFaceId = (typeof CANONICAL_FACE_OPTIONS)[number]['id'];

export const CANONICAL_FACE_DEFAULT: CanonicalFaceId =
  (CANONICAL_FACE_OPTIONS.find((f) => f.id === 'bebas-neue-400-normal')?.id ??
    CANONICAL_FACE_OPTIONS[0]?.id) as CanonicalFaceId;

/** Preferred face for new Clip Studio text; persisted face IDs are preserved. */
export const CLIP_TEXT_FACE_DEFAULT: CanonicalFaceId =
  CANONICAL_FACE_OPTIONS.find(face=>face.id==='playfair-display-400-italic')?.id ?? CANONICAL_FACE_DEFAULT;
