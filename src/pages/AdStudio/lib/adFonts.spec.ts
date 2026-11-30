import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AD_STUDIO_FONTS, canonicalAdFontStyle, resolveAdFaceId, resolveAdFontFamily } from "./adFonts";
import { CANONICAL_FACE_OPTIONS } from '../../../lib/clipTypography/canonicalFaces';

describe("adFonts (ADS-08)", () => {
  it("maps playfair and playfair_display to the same CSS family stack", () => {
    const fromId = resolveAdFontFamily("playfair_display");
    const fromAlias = resolveAdFontFamily("playfair");
    const fromFamily = resolveAdFontFamily("Playfair Display");
    assert.equal(fromId, "Playfair Display, serif");
    assert.equal(fromAlias, fromId);
    assert.equal(fromFamily, fromId);
  });

  it("keeps sans-serif stacks for grotesk/display fonts", () => {
    assert.equal(resolveAdFontFamily("montserrat"), "Montserrat, sans-serif");
    assert.equal(resolveAdFontFamily("bebas_neue"), "Bebas Neue, sans-serif");
  });

  it('offers all 15 shared faces without silently changing their weight or italic style', () => {
    assert.equal(AD_STUDIO_FONTS.length, 15);
    assert.deepEqual(AD_STUDIO_FONTS, CANONICAL_FACE_OPTIONS);
    for (const face of AD_STUDIO_FONTS) {
      assert.equal(resolveAdFaceId(face.id, 300), face.id);
      const style = canonicalAdFontStyle(face.id);
      assert.equal(style.fontWeight, face.weight);
      assert.equal(style.fontStyle, face.style);
      assert.ok(resolveAdFontFamily(face.id).includes('NxClip T2 Canonical'));
    }
  });
});
