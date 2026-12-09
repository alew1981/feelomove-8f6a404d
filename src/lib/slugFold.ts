/**
 * Letras que NFD no descompone (ł, ø, ß, đ, æ, œ, þ) y que la BD sí translitera
 * (generate_seo_slug usa unaccent desde 2026-12-08): Łódź → lodz, Malmö → malmo, Straße → strasse.
 * Aplicar antes de normalize("NFD") para que los slugs de la web coincidan con los de la BD.
 */
const MAP: Record<string, string> = {
  ł: "l", Ł: "L", ø: "o", Ø: "O", ß: "ss", đ: "d", Đ: "D", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE", þ: "th", Þ: "TH",
};
export const foldSpecialChars = (s: string): string => s.replace(/[łŁøØßđĐæÆœŒþÞ]/g, (c) => MAP[c] || c);
