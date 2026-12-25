export interface VaultEntry {
    /** The placeholder, e.g. "[PERSON_1]". */
    tag: string;
    /** Label family the placeholder was made for (PERSON_L2 shares PERSON's numbers). */
    label: string;
    /** The original text. */
    value: string;
}
/** A vault's whole state (`Vault.toJSON`). */
export interface VaultState {
    entries: VaultEntry[];
    replays: [string, unknown][];
    /** The highest number used in each family, numbers skipped for placeholders a model made up included. */
    counters?: Record<string, number>;
    /** The placeholders of values a model found that are shorter than the vault searches for at word edges, which are not
     *  found as a whole value elsewhere (`tagFound`). Since 1.7.2. */
    local?: string[];
}
/** Limits a restore to some placeholders, e.g. those this SDK put into the current model call (`only`). */
export interface RestoreOptions {
    /** Escape the values for the inside of a JSON string (tool-call arguments as JSON text). */
    json?: boolean;
    /** Restore only these placeholders; others stay as they are. A Map also fixes the values (a snapshot from `bindings`,
     *  so an answer that arrives after the vault was cleared and refilled still gets the values of its own call).
     *  Default: every placeholder of the vault, with its current value. */
    only?: ReadonlySet<string> | ReadonlyMap<string, string>;
}
/** Undoes masking in text that arrives in pieces (a streamed answer). A placeholder split across pieces is held back
 *  until it is complete, so `push` may return less than it was given; `flush` returns what is left. */
export interface VaultRestorer {
    push(chunk: string): string;
    flush(): string;
}
export interface Vault {
    /** Number of values in the vault. */
    readonly size: number;
    /** Goes up by one on every `clear`, so that work started before can tell its placeholders no longer resolve. */
    readonly generation: number;
    /** The placeholder for `value`, adding it under `label` (its family) when new. The same value keeps its first tag.
     *  An empty value has no placeholder (""). Numbers go up to 999,999,999,999; a family that has used them up (after
     *  an imported entry with that number) goes on as "[PERSON__1]". */
    tag(label: string, value: string): string;
    /** The value behind a placeholder, or undefined. */
    value(tag: string): string | undefined;
    /** Replaces the vault's placeholders in `text` with their values; other bracketed text is left as it is. */
    restore(text: string, options?: RestoreOptions): string;
    /** `restore` applied to every string inside a JSON-like value (objects and arrays are copied, keys are kept). */
    restoreValue<T>(value: T, options?: Omit<RestoreOptions, "json">): T;
    /** A restorer for a streamed text. It uses the values the vault holds when it is created, for the whole stream. */
    restorer(options?: RestoreOptions): VaultRestorer;
    /** The current values of these placeholders, as a snapshot for `only` (placeholders the vault does not hold are left out). */
    bindings(tags: Iterable<string>): Map<string, string>;
    /** Replaces the vault's known values in `text` with their placeholders (no model call). Same matching as the "vault"
     *  spans of `redact`: the text as written and in the spellings named at the top of this file (capitals, ASCII case
     *  where it does not matter, full width, NFC), at word edges, 3 characters or more (2 in scripts written without
     *  spaces, and two Hangul syllables). Known values
     *  that overlap ("Alex Kim" and "Kim Lee" in "Alex Kim Lee") are hidden together under a new placeholder. With
     *  `escape`, placeholder-like text in the rest of `text` is escaped as `escapeTags` does, except the placeholders in
     *  `keep`. `loose` as in `find`. */
    hide(text: string, options?: {
        escape?: boolean;
        keep?: ReadonlySet<string>;
        loose?: boolean;
    }): string;
    /** Remembers what the model wrote (`masked`) for a text or value the middleware gave back (restored or not), so that
     *  the next call sends the model's own text again instead of searching the returned one for known values. `key` is the
     *  returned text, or any key the caller chooses. The 4,096 used last are kept (`toJSON` carries them). With
     *  `generation`, nothing is stored if the vault was cleared since (returns false). */
    remember(key: string, masked: unknown, generation?: number): boolean;
    /** What `remember` stored for `key` (a copy), or undefined: also when two different wordings were stored for it. */
    recall(key: string): unknown;
    /** `hide` applied to every string inside a JSON-like value; a string that is exactly a known value is replaced
     *  whatever its length (a restored tool-call argument such as an ID "42"). */
    hideValue<T>(value: T): T;
    /** For the middlewares: the known value that `text` is as a whole, whatever its length and however it is written
     *  (its white space as any white space, a line break also as a comma and a comma also as a line break or left out; a
     *  number in another spelling; with JSON, URL or Python repr escapes; in the spellings `find` matches). When it can be
     *  read as more than one, the one held longest. */
    whole(text: string): {
        label: string;
        value: string;
    } | undefined;
    /** For the middlewares: when `value` was added, as its place among the values (smaller is older); undefined for a
     *  value the vault does not hold. */
    age(value: string): number | undefined;
    /** Where the known values occur in `text` (sorted, non-overlapping; overlapping occurrences are merged into one hit whose
     *  value is the merged text and whose label is the first one's). `loose`, for text a model wrote that the
     *  middleware has no record of: every known value wherever it occurs, inside longer words and whatever its length
     *  ("x42y"); this can mask more than needed, never less.
     *  `variants`, for the middlewares: also where a known value is written another way. Its white space may be any white
     *  space, each line break in it also a comma ("12 Main St\nSeoul" as "12 Main St, Seoul" or indented on two lines),
     *  and each comma before white space also a line break or nothing ("12 Main St, Seoul" over two lines or as "12 Main
     *  St Seoul"); a number may be written in any spelling ("8.21023456789e11" for 821023456789). The hit then carries the
     *  known value, not the text that was found. */
    find(text: string, options?: {
        loose?: boolean;
        variants?: boolean;
    }): {
        start: number;
        end: number;
        label: string;
        value: string;
    }[];
    /** The entries in the order they were added, for keeping a vault between requests (`createVault(entries)`). They hold
     *  the original values: store them only where the original text may be stored. */
    entries(): VaultEntry[];
    /** The entries and what `remember` stored, for keeping a vault that a middleware uses between requests
     *  (`createVault(vault.toJSON())`, or `JSON.stringify(vault)`). Holds the original values, like `entries`. */
    toJSON(): VaultState;
    clear(): void;
}
/** Text with every placeholder-like part ("[PERSON_1]") that was already in it turned into "［PERSON_1]", so that the
 *  model and the restore step can tell it from the placeholders the SDK puts in. Same length (one UTF-16 unit each). */
export declare function escapeTags(text: string): string;
/** The vault placeholders in `text`, in order of appearance (duplicates kept). */
export declare function vaultTags(text: string): string[];
/** [start, end) of `text`, a span a detector found with `label`, without what its edges hold that is not part of the
 *  value: a model can mark "Kim Minsu." at the end of a sentence, an address with the " (" after it, a name with the
 *  quotation marks around it or a bytes literal's "b'", and the vault would learn that as the value. At either edge
 *  white space goes. Then, except in a SECRET (a password can end with "!" or hold brackets): sentence punctuation (at
 *  the start not a ".", and at the end of an ORG not its "." : "Tiffany & Co."); a bracket whose partner is not in the
 *  span, a bracket that opens at the end or closes at the start; a straight quotation mark that is the only one of its
 *  kind left in the span; a pair of brackets, or the only two of one straight quotation mark, around all the rest; and
 *  the "b'" of a Python bytes literal at the start. A date of birth that goes on into the time of its ISO timestamp
 *  ("1990-01-02T00") is cut at the date, the edge where the vault finds a known date in a timestamp. A bracket whose
 *  partner is inside stays ("(02) 1234-5678"). undefined when nothing but white space and punctuation is left; the span
 *  without its white space when what is left is too short to be found again (`findable`). One pass over the span (the
 *  bracket partners in an array): time in proportion to its length. The same in every package. */
export declare function valueEdges(text: string, start: number, end: number, label?: string): [number, number] | undefined;
/** `spans` of `text` with `valueEdges`, for the vault to learn; a span with nothing left is left out. A block-list span
 *  (its entry is exact) and a known value's span stay as they are. */
export declare function valueSpans<S extends {
    start: number;
    end: number;
    label?: string;
    source?: string;
}>(text: string, spans: readonly S[]): S[];
/** `text` with full-width ASCII (U+FF01 to U+FF5E) as ASCII and U+3000 as a space, as the vault reads it: one character
 *  for one, so a place in it is the same place in `text`. */
export declare const narrowed: (text: string) => string;
/** The text as the vault reads it: full-width ASCII (U+FF01 to U+FF5E) and U+3000 as ASCII, and in NFC (Hangul written
 *  as conjoining jamo composed into syllables, a decomposed accent composed). `map[i]` is where character i of the
 *  reading starts in the text (map[length] is the text's length); no map when the reading is the text. A character of
 *  a part that NFC leaves as it is stands at its own place (one for one: full width is read one character for one); the
 *  characters of a part that NFC composes all start where the part starts (`endIn` gives where a hit that ends inside
 *  them ends). */
export declare function vaultReading(text: string): {
    text: string;
    map?: Int32Array;
};
/** For the tests of EQ8 only (the package does not export it): the next walk of a search index throws `why`, so that a
 *  test can show that a call whose search fails sends nothing. */
export declare const failNextSearch: (why: string) => void;
/** Whether the value `v` at [start, end) of `text` is part of a longer number there: a dot between two digits joins
 *  them ("4524" in "4524.7" or in "1.4524"), and an exponent belongs to its number ("4524" in "1e+4524", and "-4524" in
 *  "1e-4524"). An exponent is a number: a value that is not one (an address, a phone number with spaces, "04524") is
 *  not joined to "<digit>e+" before it ("Unit+4E+12+Main+St" in a form field). A digit is any number character, as in
 *  a word. */
/** Whether `joinedToNumber` can be true for the value `v` in any text: only when `v` starts or ends with a digit or is a
 *  signed number (its first and last characters and its form are all it reads of `v`). A name is never joined. */
export declare function canJoinNumber(v: string): boolean;
export declare function joinedToNumber(text: string, start: number, end: number, v: string): boolean;
/** The placeholder for a text found in a text (what a model found, or a merged span): that of the known value it is in
 *  another spelling the vault matches (capitals, full-width, NFD: "KIM MINSU" for a known "Kim Minsu"), or its own.
 *  One value keeps one placeholder. A new value shorter than the vault searches for at word edges (3 characters, 2 in
 *  scripts written without spaces and two Hangul syllables) is masked where it was found and in model text without a
 *  record (the loose search), but not as a whole value elsewhere: not as a JSON value, number or key, a tool argument
 *  or a swept string ("0" that a model took for a date once must not turn every 0 of later tool data and tool calls
 *  into a placeholder). Values the application tags (`tag`) are found as a whole value whatever their length. */
export declare function tagFound(vault: Vault, label: string, value: string): string;
/** How far a known value of `vault` can reach in a text, for `escapedReadings`: its longest value in its longest
 *  spelling the vault matches (decomposed, in capitals), and room for its white space written another way. undefined
 *  for a vault that is not made by `createVault` (the whole text is read). */
export declare function vaultReach(vault: Vault): number | undefined;
/** A plain record (object literal, JSON.parse output or Object.create(null)), whose own string values are walked. */
export declare const isRecord: (v: unknown) => v is Record<string, unknown>;
/** `text` with `spans` (sorted, non-overlapping) replaced by the vault's placeholders, and the placeholders it put in.
 *  Placeholder-like text left in the gaps is escaped ("［PERSON_1]"), except the placeholders in `keep` (text a model
 *  wrote with this vault's placeholders): those stay as they are, and a span that covers one is cut around it. */
export declare function applyVault(text: string, spans: readonly {
    start: number;
    end: number;
    label: string;
}[], vault: Vault, keep?: ReadonlySet<string>): {
    text: string;
    tags: string[];
};
/** `s` as one new string in one piece, the same characters. A text put together piece by piece (`out += ...`) is held
 *  by V8 as a rope of its pieces, and `JSON.stringify` leaves its fast path, which writes data of any depth, for one
 *  that recurses as deep as the data does when the value it writes holds such a rope anywhere: a request body with
 *  data nested 8,000 deep beside a masked text then fails with "Maximum call stack size exceeded" in the provider's
 *  client, where the same body with the unmasked text is written (1.7.3, B5 (b) through the real adapters: LangChain.js
 *  and ChatAnthropic). Two halves joined give a string written in one piece in V8 and are the same text everywhere;
 *  V8 holds a text shorter than 13 characters in one piece always (from 13 on, `a + b` gives a rope). */
export declare function sequential(s: string): string;
/** One token of a JSON text: a string value, a number or a key. `value` is the decoded string, or the number as it
 *  is written; `key` is the key read last (what a value is, for whoever reads the values in context). */
export interface JsonToken {
    kind: "string" | "number" | "key";
    start: number;
    end: number;
    value: string;
    key?: string;
    /** For a key: the object it is a key of (a number per object of the text). */
    scope?: number;
}
/** The strings, numbers and keys of a JSON text, with where each token is; undefined when `text` is not valid JSON. For
 *  changing values inside JSON text while every other token and the spacing stay as written. */
export declare function jsonTokens(text: string): JsonToken[] | undefined;
/** The string values of a JSON text (not its keys or numbers); undefined when `text` is not valid JSON. */
export declare function jsonStringValues(text: string): JsonToken[] | undefined;
/** A way to read a text: the reading, and `map[i]`, where character i of it starts in the text (map[length] is the
 *  text's length), so that what is found in the reading can be replaced in the text without cutting an escape. */
export interface Reading {
    text: string;
    map: Int32Array;
    /** For a reading of a part of a text (`escapedReadings` with `reach`): the whole text. `map` then gives places in it,
     *  from the part's start (map[0]) to its end (map[length]); outside the part, the reading is the text as written. */
    base?: string;
    /** For a reading of a part of a text: where its escapes stand in the text, from the first to the end of the last. The
     *  rest of the part is there for what reaches out from them; what is found there alone is found in the text too. */
    core?: [number, number];
}
/** How many characters of `text` that are not white space no reading changes (every reading, with its white space as
 *  single spaces as a known value's white space is matched, is at least this long). Full-width ASCII is read as ASCII
 *  first, as `escapedReadings` reads it. */
export declare function unchangedLength(text: string): number;
export declare const isSpaceCode: (c: number) => boolean;
/** Other ways to read `text`, for finding the vault's known values where they were written with escapes: JSON inside
 *  other text, a log field, JSON inside a JSON string, a URL, a Python repr. Quotation marks are not paired, so a stray
 *  one cannot hide anything. One step is one of: (1) every JSON escape decoded wherever it stands, with any number of
 *  backslashes before it ("\n", "\\n", "\"", "\u00e9"); (2) the text unescaped once as a JSON string is ("DOMAIN\\kim"
 *  as "DOMAIN\kim"); (3) the text as part of a URL ("kim%40example.com"), with "+" as it is (a path); (4) the same with
 *  "+" as a space (a form field: "name=Kim+Minsu"); (5) the text unescaped once as a Python repr is, with "\xNN" and
 *  "\UNNNNNNNN" too, a run of "\xNN" that makes a UTF-8 character read as that character (what LangChain writes with
 *  str() for a tool's bytes, set or dict: b'Jos\xc3\xa9', 'Kim\xa0Minsu'). Steps are put on top of one another, up to
 *  four deep, because encodings nest: JSON in a form field ("%7B%22user%22%3A%22CORP%5C%5Ckim%22%7D"), a form field in
 *  JSON ("name=Kim\u002BMinsu"), JSON inside a JSON string. Every reading within four steps is given, nearest first,
 *  and those that say the same once: escapes elsewhere in the text cannot use up what is read.
 *  `reach`, for searching known values (the longest of them, and some room for its white space written another way):
 *  the work is bounded by reading parts of the text instead of all of it. Each part is a run of escapes, with the runs
 *  that stand within `reach` of it (and those that keep the part within 4,096 characters) and what stands within
 *  `reach` around them, read on its own (`base`, `map` and `core` place it in the text). Distances count a run of white
 *  space as one character, as a known value's white space is matched whatever its run. A value that reaches no further
 *  than `reach` past the escapes it is written with is found in it as in the whole text, and escapes far away from it
 *  make no more readings of it; a text with escapes everywhere is read whole. Full-width ASCII is read as ASCII before
 *  any step ("kim％40example.com"). A reading can be wrong (in "C:\new" there is no line break, in "1+1" no space):
 *  readings are only used to find more to mask, never less. */
export declare function escapedReadings(text: string, reach?: number): Reading[];
/** A JSON number in plain decimal form, digit for digit and without going through a float: "8.21023456789e11" and
 *  "821023456789.0" as "821023456789", "1.25e1" as "12.5", "0e-1" and "-0.0" as "0", "1.50" as "1.5". A number with an
 *  exponent beyond 64, zero too, and anything that is not a number stays as it is written. */
export declare function plainNumber(written: string): string;
/** `text` read through the Unicode escapes in it: "Jos\u00e9" as "José", wherever the escape stands (a stray quotation
 *  mark must not hide it) and however many times its backslash was escaped again (JSON inside a JSON string); the
 *  backslashes that stand before the escape's own stay ("DOMAIN\\\uae40" keeps "DOMAIN\\"). Python repr escapes too,
 *  as LangChain writes a tool's value with str() ("Kim\xa0Minsu", b'Jos\xc3\xa9' as UTF-8, "\U0001f600"), each
 *  after one backslash. undefined when there is nothing to decode. Other escapes ("\n", "\t") are not touched:
 *  outside a JSON document a backslash is a backslash ("ACME\tkim", a path). */
export declare function jsonEscapesView(text: string): Reading | undefined;
/** The placeholder-like parts of `text` and where they stand. */
export declare function tagRanges(text: string): {
    start: number;
    end: number;
    tag: string;
}[];
/** A part of a text, from `a` to `b` in the text as it is written, and the value it stands for (what it reads as). */
export interface ValueRange {
    a: number;
    b: number;
    label: string;
    value: string;
}
/** `text` with `ranges` of it (in order) replaced by the vault's placeholders for their values, and each of `brackets`
 *  outside the ranges, the opening bracket of placeholder-like text that was already there, by the escaped bracket. A
 *  range that starts inside the one before it is cut to what is left of it. */
export declare function applyVaultRanges(text: string, ranges: readonly ValueRange[], vault: Vault, brackets?: readonly (readonly [number, number])[]): {
    text: string;
    tags: string[];
};
/** The tokens of `text` (keys, strings, numbers) when it is one JSON object or array; undefined for any other text
 *  ("[PERSON_1] said", a bare string or number, JSON with text around it). */
export declare function jsonDocument(text: string): JsonToken[] | undefined;
/** `text` with the string values at `tokens` replaced by `values` (same order); a value that did not change keeps its
 *  token as written. */
export declare function replaceJsonStrings(text: string, tokens: readonly {
    start: number;
    end: number;
    value: string;
}[], values: readonly string[]): string;
/** JSON text with the vault's placeholders restored inside complete string values only: keys, numbers and everything
 *  else stay as written (a placeholder may be written with escapes, "\\u005bPERSON_1]"). Text that is not valid JSON
 *  (cut off, for one) is returned as it is, still masked. */
export declare function restoreJson(vault: Vault, text: string, only?: RestoreOptions["only"]): string;
/** An answer's text with the placeholders restored: a JSON document (structured output) in its string values, so that a
 *  value with a quote or a line break leaves it valid JSON; any other text as it is. */
export declare function restoreAnswer(vault: Vault, text: string, only?: RestoreOptions["only"]): string;
/** For text a model wrote that is a JSON document (an earlier structured answer): the text with every number in it that
 *  holds something to mask written as a JSON string, and `found` (spans of the text) moved with it, so that the
 *  placeholder goes into a string and the answer stays valid JSON (`{"phone": 2025550148}` becomes
 *  `{"phone": "[PHONE_1]"}`). Something to mask: a span of `found`, or a value the vault holds (`find` with `variants`,
 *  and `loose` as given: inside a longer number too). undefined when no number holds any. */
export declare function quoteNumbers<S extends {
    start: number;
    end: number;
}>(text: string, found: readonly S[], vault: Vault, loose: boolean): {
    text: string;
    found: S[];
} | undefined;
/** For the tests only (the package does not export it): `fn` is told the length of each text whose search lets go of
 *  what it made on the way; undefined stops it. */
export declare const onLetGo: (fn: ((length: number) => void) | undefined) => void;
export declare function createVault(state?: readonly VaultEntry[] | VaultState): Vault;
