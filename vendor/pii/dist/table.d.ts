import type { Span } from "./types.js";
export type TableDelimiter = "auto" | "," | "\t" | ";" | "markdown";
/** Block-region winner key (option `block`): the smallest (start, length in code points, entry index) of its matches. */
export interface Key {
    start: number;
    len: number;
    index: number;
}
/** A span inside the pipeline; block regions carry a key (dropped at the API boundary). */
export type KSpan = Span & {
    key?: Key;
};
/** a's key sorts before b's: start ascending, then length descending, then entry index ascending. */
export declare function keyLess(a: Key, b: Key): boolean;
/** The precedence rule of every merge: a block span beats every other span and the smaller key wins among block spans;
 *  undefined when neither is a block span (the merge step's own rule decides). */
export declare function blockWins(x: KSpan, w: KSpan): boolean | undefined;
/** What the pipeline needs of validated user lists (js/src/lists.ts). */
export interface UserLists {
    readonly allowCount: number;
    readonly blockCount: number;
    /** text[start, end) in compared form is an allow entry whose families include label's. */
    allowed(text: string, start: number, end: number, label: string): boolean;
    /** Block regions of text[start, end), in start order. */
    blocks(text: string, start: number, end: number): KSpan[];
}
/** The allow filter: spans without a block match whose whole text is an allow entry of their label's family are dropped. */
export declare function allowFilter(text: string, spans: KSpan[], lists: UserLists | null): KSpan[];
/** Sorted, non-overlapping spans and block regions → one list: overlapping spans become one, with the label, source and key
 *  of its block region of the smallest key. */
export declare function mergeBlocks(spans: KSpan[], blocks: KSpan[]): KSpan[];
/** The steps of `detect` after combine: block regions of the whole text merged in, word widening and grapheme snapping, then
 *  the allow filter. */
export declare function finishDetect(text: string, spans: KSpan[], lists: UserLists | null, words: boolean): KSpan[];
export interface TableOptions {
    /** Field separator. "auto" (default) picks markdown when the text starts with pipe-table lines, else the one of
     *  ",", "\t", ";" that gives the most records with the first record's field count (at least 2 such records). */
    delimiter?: TableDelimiter;
    /** The first row is a header row: masked where the model finds PII, but never voted on or propagated into. Default true. */
    header?: boolean;
    /** Column vote: a short-value column whose cells are at least 80% covered by PERSON, EMAIL, PHONE or USERNAME spans in
     *  at least 80% of its non-empty cells (and at least 4 of them, 5 or more non-empty cells) gets every non-empty cell
     *  masked with that label (source "table"). false: whole-text detection clipped to cell values only. Default true. */
    vote?: boolean;
    /** "header": with a header row, each non-empty data cell of a column whose non-empty values are at least 80% distinct is
     *  also read on its own as "<header>: <value>", and those spans are added. Fewer misses on name, contact and ID columns,
     *  more PII-free cells masked, one more model call per such cell. Default "none". */
    context?: "none" | "header";
}
/** One cell: [start, end) is the value range (CSV: inside the quotes, "" kept as two units; markdown: trimmed). */
export interface Cell {
    row: number;
    col: number;
    start: number;
    end: number;
}
export interface Table {
    delimiter: "," | "\t" | ";" | "|";
    rows: number;
    /** In text order. */
    cells: Cell[];
}
/** The whitespace set of table mode (same in C): U+0009–000D, 0020, 00A0, 1680, 2000–200A, 2028, 2029, 202F, 205F, 3000, FEFF.
 *  All are BMP non-surrogates, so a UTF-16 unit test is exact. */
export declare function isSpace(c: number): boolean;
/** Code points in text[start, end) (a surrogate pair counts once). */
export declare function cpLength(text: string, start: number, end: number): number;
/** RFC 4180 parse with delimiter d. Records end at "\n" or "\r\n" outside quotes (a lone "\r" is ordinary). A quoted field's
 *  value runs to the closing quote; anything after it up to the next d or line break is skipped. Blank records (one field
 *  with an empty trimmed value) are not rows. `fields` = field count per row. */
export declare function parseCsv(text: string, d: "," | "\t" | ";", maxRows?: number): Table & {
    fields: number[];
};
/** Markdown pipe table: lines (split at "\n", one trailing "\r" dropped) that start with "|" after trimming. Cells are the
 *  segments between consecutive pipes, plus the one after the last pipe when the line does not end with "|"; a cell's range
 *  is its trimmed segment (an all-space segment: an empty cell at the segment start). Separator lines ("|---|:--:|") and
 *  lines without cells are not rows; other lines are ignored. */
export declare function parseMarkdown(text: string): Table;
/** Auto-detected delimiter, or null when the text does not look like a table. */
export declare function detectDelimiter(text: string): Table["delimiter"] | null;
/** Throws on a delimiter option that is not one of TableDelimiter. */
export declare function checkDelimiter(delimiter: TableDelimiter): void;
/** Parsed table, or null when the text is not a table (no delimiter found, or fewer than 2 rows). */
export declare function parseTable(text: string, delimiter?: TableDelimiter): Table | null;
/** Whole-text spans (sorted, non-overlapping, before grapheme snapping) → table-mode spans: clipped to cell values, plus
 *  column-vote propagation (source "table"). Returns `spans` unchanged when the text is not a table. */
export declare function tableSpans(text: string, spans: Span[], options?: TableOptions, enabled?: Set<string>): Span[];
/** Table mode after whole-text detection, as `Redactor.detectTable` returns it: `tableSpans`, then grapheme snapping kept
 *  inside each cell value (a value starting with a combining mark or ending with a Prepend character shares a cluster with
 *  the delimiter or quote next to it; snapping never takes that in). Not a table: `snapGraphemes(text, spans)`. */
/** Header context: for each non-empty data cell of a column whose non-empty values are at least 80% distinct (values compared
 *  trimmed, ASCII letters folded), the text "<header>: <value>" (just the value when the header cell is empty), and the
 *  offset of the value in it. Same as header_context_spans in native/core/src/api.c. */
export declare function headerContextCells(text: string, t: Table): {
    cell: Cell;
    text: string;
    offset: number;
}[];
export declare function detectTableSpans(text: string, spans: Span[], options?: TableOptions, enabled?: Set<string>, extra?: Span[], words?: boolean, lists?: UserLists | null): KSpan[];
export { KO_PARTICLES, MAX_PARTICLE_RUN, NO_SPACE } from "./word_tables.js";
/** A letter, digit or mark (Unicode 17.0 L, N, M) outside NO_SPACE. */
export declare function isWordChar(c: number): boolean;
/** Hangul syllables and jamo. A word ends where Hangul meets another word character, so a Korean particle or ending written
 *  onto a number, address or Latin name ("010-1234-5678입니다", "kim@example.com으로") is not masked with it. */
export declare const isHangul: (c: number) => boolean;
/** Whether `rest` is a run of KO_PARTICLES (at most MAX_PARTICLE_RUN code points). */
export declare function particlesOnly(rest: string): boolean;
/** Start of the word that the code point at `i` belongs to (UTF-16 index); `i` itself when that code point is not a word
 *  character. */
export declare function wordStart(text: string, i: number): number;
/** End of the word that the code point before `i` belongs to; `i` itself when that code point is not a word character, or
 *  when it is Hangul and the rest of the word is particles only (particlesOnly). */
export declare function wordEnd(text: string, i: number): number;
/** Widens every span to whole extended grapheme clusters (start back to its cluster start, end forward to the end of the
 *  cluster holding the last code point), then merges spans that now overlap. A merged group keeps the label and source of
 *  its winner: each next span replaces the winner only when its original (pre-snap) length in code points is strictly
 *  greater, so ties keep the earlier span. Empty spans stay as they are. `cells` (table mode, in text order): a span inside
 *  a cell's value range is clamped to that range after widening, so snapping never crosses a delimiter, quote or line break.
 *  Without Intl.Segmenter (e.g. Hermes builds without it, older browsers) the bounds are not moved to cluster edges: they
 *  are still on code points, but a span may cover part of an emoji sequence or combining sequence.
 *  `words` (option wholeWords): before that, a span that starts or ends inside a word is widened to the whole word
 *  (isWordChar: letters, digits and marks, joined by apostrophes and hyphens; not in scripts written without spaces; a word
 *  ends where Hangul meets another word character; a Hangul end is kept when the rest of the word is particles only). */
export declare function snapGraphemes(text: string, spans: KSpan[], cells?: readonly {
    start: number;
    end: number;
}[], words?: boolean): KSpan[];
