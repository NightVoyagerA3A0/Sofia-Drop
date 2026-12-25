/** Scripts written without spaces between words (Thai, Lao, Tibetan, Myanmar, Khmer, CJK, kana, Bopomofo, Yi): their letters
 *  never extend a span, since a "word" there would be a whole phrase. [lo, hi] pairs, sorted. */
export declare const NO_SPACE: readonly number[];
/** Word characters (Unicode 17.0 L, N, M outside NO_SPACE): sorted, disjoint [lo, hi] ranges, flattened. */
export declare const WORD_RANGES: Uint32Array;
/** Korean particles, copula endings and the honorifics 님 / 씨 / 들. A span that ends inside a Hangul word is not widened
 *  when the rest of the word is a run of these (「홍길동님께」 keeps 「님께」 = 님 + 께), since that rest is grammar, not part of
 *  the name; any other rest is widened (「남성」). At most 3 code points each. */
export declare const KO_PARTICLES: readonly string[];
/** Longer rests are always widened. */
export declare const MAX_PARTICLE_RUN = 12;
