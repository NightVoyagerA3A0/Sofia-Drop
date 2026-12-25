import type { Span } from "./types.js";
export declare const REGEX_RULES: [label: string, pattern: RegExp][];
/** Pattern matches; a match that overlaps an earlier rule's match is skipped. */
export declare function regexSpans(text: string): Span[];
