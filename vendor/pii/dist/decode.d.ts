import type { Encoding } from "./tokenizer.js";
import type { Span } from "./types.js";
export interface Window {
    start: number;
    ids: number[];
}
/** Splits a token sequence into windows of `window` tokens (including <s> and </s>) that overlap by `stride` tokens. */
export declare function makeWindows(ids: number[], bos: number, eos: number, window?: number, stride?: number): Window[];
/** Per-token tag index. Where windows overlap, a token takes the prediction of the window in which it sits farther
 *  from the edge. `logits` holds one [n_tokens + 2, n_tags] row-major block per window. `oBias` is added to the O logit,
 *  `personBias` to the PERSON and PERSON_L2 logits (tags 1–4). */
export declare function bestTags(nTokens: number, windows: Window[], logits: Float32Array[], nTags: number, oBias?: number, personBias?: number): Int32Array;
/** BIO tags -> character spans; then same-label spans separated only by whitespace are merged. */
export declare function decodeSpans(text: string, enc: Encoding, tags: Int32Array, tagNames: string[]): Span[];
export declare function mergeAdjacent(spans: Span[], text: string): Span[];
