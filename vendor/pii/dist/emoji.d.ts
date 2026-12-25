import type { Span } from "./types.js";
/** An emoji run is an Extended_Pictographic or Regional_Indicator code point and the emoji code points after it
 *  (pictographs, regional indicators, ZWJ, variation selectors, skin tones, tag characters, the keycap mark). A keycap (a
 *  digit, "#" or "*", an optional U+FE0F, U+20E3) is read as its bare character: its marks are taken out. Returns the text
 *  without runs and keycap marks and, per remaining code unit, its index in `text`; null when nothing was taken out. */
export declare function stripEmoji(text: string): {
    text: string;
    keep: number[];
} | null;
/** Spans of the stripped text back in `text`'s offsets, split where a run fell inside one (keycap marks never split: a span
 *  over a keycap's character covers its marks too); at a split the pieces lose the white space next to the run, and a piece
 *  left empty is dropped. */
export declare function restoreSpans(text: string, spans: Span[], keep: readonly number[]): Span[];
