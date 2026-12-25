import { type Progress } from "./loader.js";
import { type FileInfo, type Size, type Variant } from "./models.js";
import { type TableOptions } from "./table.js";
import { type AllowEntry, type BlockEntry } from "./lists.js";
import type { Label, Span } from "./types.js";
import { type Reading, type Vault } from "./vault.js";
import type { EngineName } from "./engines/engine.js";
import type { Ort } from "./engines/onnxruntime.js";
/** Tag list of the v1 models (index = model output). */
export declare const TAGS: string[];
export declare const LABELS: Label[];
/** Level 2 = indirect identifiers: a surname with a title, a nickname, initials (PERSON_L2) and public profile or page URLs (URL_L2). */
export declare const LEVEL1_LABELS: Label[];
export declare const DEFAULT_VARIANT: Record<Size, Variant>;
export interface RedactorOptions {
    /** What runs the model. "builtin": the package's own WebAssembly engine (about 13 KB brotli, JS and WebAssembly together,
     *  loaded on first use; fused multiply-add where the browser supports relaxed SIMD). "onnxruntime": onnxruntime-web (about
     *  2.4 MB of WebAssembly, loaded on first use). Both read the same model file and give the same spans. Default "builtin"
     *  (faster on the phones and laptops measured, Appendix P of the technical report). */
    engine?: EngineName;
    /** Model size: nano (≈2.6 MB), small (≈7 MB), medium (≈11 MB), large (≈15 MB). Default "medium". */
    size?: Size;
    /** Weight file: "q4" (4-bit layers, 8-bit embeddings) or "q4e" (4-bit embeddings too). Default: q4e for large and medium, q4 otherwise. */
    variant?: Variant;
    /** Base URL of the model folder (must end with "/"). Default: the Hugging Face repository newmean-ai/pii-<size> at the model version tag.
     *  Self-hosted copies are checked against the same SHA-256 values. */
    modelUrl?: string;
    /** Moves the decision threshold: > 0 masks more (fewer misses, more over-masking), < 0 masks less. Range about −1..1. Default 0.
     *  NaN and ±Infinity throw ("sensitivity must be a finite number"). */
    sensitivity?: number;
    /** Labels to mask. Default: all (LABELS). Use LEVEL1_LABELS to leave level 2 identifiers visible. Names that are not
     *  labels are ignored (the Python and Kotlin packages raise). */
    labels?: readonly string[];
    /** Also mask matches of a few patterns (email, URL, card/account, phone, Korean resident number). Default false: on the
     *  public test of newmean-pii-dataset they add almost no coverage and double over-masking (dates and timestamps match the account pattern). */
    regex?: boolean;
    /** false (default): emoji are taken out of the text the model reads, so the model does not read them as PII; spans keep the offsets of the input
     *  (an emoji inside a span splits it). true: the model reads the text as given (1.0 behaviour). */
    keepEmoji?: boolean;
    /** true: a span that starts or ends inside a word is widened to the whole word, so "R23" is masked whole instead of
     *  "[ID_NUMBER]23". A word is a run of letters, digits and marks, joined by apostrophes and hyphens; letters of scripts
     *  written without spaces (Chinese, Japanese, Thai, Khmer, …) never extend a span, and a word ends where Hangul meets
     *  digits or Latin letters ("010-1234-5678입니다" keeps 「입니다」), and Korean particles after a Hangul
     *  span stay ("홍길동님께" keeps 「님께」). Masks more characters. Default true (since 1.3.0); false: spans end where the model ends them (1.2 behaviour). */
    wholeWords?: boolean;
    /** true: on a text the model reads as at most 8 tokens (a survey answer, a table cell), the model needs stronger
     *  evidence to read it as a person's name, so short values such as 「경기」, 「남성」 or 「네이버」 are left alone; a lone
     *  name is missed a little more often (large: 98.9% → 96.5% of lone names found). Longer texts are unchanged. Default false. */
    strictShortNames?: boolean;
    /** Values you know are not PII in your data (survey categories: regions, brands, jobs). A span whose whole text is an
     *  entry is not masked; with `label`, only spans of that label family (PERSON covers PERSON_L2, URL covers URL_L2).
     *  ASCII letters are compared case-insensitively, nothing else is normalized: pass NFC text (`text.normalize("NFC")`;
     *  files exported on macOS may hold NFD Hangul). At most 10,000 entries of 1 to 64 code points. Since 1.4.0. */
    allow?: readonly AllowEntry[];
    /** Values you know are PII (an instructor's name): every occurrence that starts and ends on a word boundary is masked with
     *  the entry's label (source "block"), also where the model misses it and whatever `labels` enables. A Hangul entry
     *  also matches before Korean particles (「박지훈님께」 → 「[PERSON]님께」); a one-syllable entry such as 「김」 therefore
     *  masks 「김은」 and 「김도」 too. Exact forms only: 「박 지훈」 and 「박지훈」 are separate entries. Since 1.4.0. */
    block?: readonly BlockEntry[];
    /** Your name for the lists (1 to 128 code points), shown in `info.lists.id` for audit records; never derived from the
     *  entries. Since 1.4.0. */
    listsId?: string;
    /** Keep downloaded model files in the Cache API. Default true. */
    cache?: boolean;
    /** Check every model file against its published SHA-256. Default true. */
    verify?: boolean;
    onProgress?: (p: Progress) => void;
    /** builtin engine: use the fused multiply-add build. Default: where the browser supports relaxed SIMD. */
    relaxedSimd?: boolean;
    /** onnxruntime engine: where onnxruntime-web loads its .wasm file from (onnxruntime `env.wasm.wasmPaths`). Default: next to the bundle. */
    wasmPaths?: string;
    /** onnxruntime engine: WebAssembly threads (needs a cross-origin isolated page). Default: onnxruntime's choice. */
    threads?: number;
    /** The fetch used to download the model files. Default: globalThis.fetch. Pass one in Node to read self-hosted files,
     *  add headers, or serve the files from disk in tests. */
    fetch?: typeof fetch;
    /** onnxruntime engine, advanced: a preloaded onnxruntime-web module. */
    ort?: Ort;
}
export interface RedactOptions {
    /** "tag" → "[EMAIL]", "mask" → "*****" (one per character), "blank" → removed. Default "tag". */
    mode?: "tag" | "mask" | "blank";
    maskChar?: string;
    /** Custom replacement; overrides `mode`. */
    replace?: (span: Span, original: string) => string;
    /** Numbered placeholders that can be undone (since 1.7.2): each span becomes the vault's tag for its text
     *  ("[PERSON_1]", the same value always the same tag) and `vault.restore` puts the values back. Overrides `mode` and
     *  `replace`. In `redact` the vault's known values are also masked where they occur again and the model does not
     *  find them (spans with source "vault"); `redactTable` only numbers its spans. Placeholder-like text that was already
     *  in the input and is not masked comes out escaped ("［PERSON_1]"). */
    vault?: Vault;
    /** With `vault`: placeholders already in the text that stay as they are, for text a model wrote with this vault's
     *  placeholders (an earlier answer). Other placeholder-like text is escaped. */
    keep?: ReadonlySet<string>;
}
export interface RunStats {
    tokens: number;
    windows: number;
    ms: number;
}
/** What a redactor runs: package and model versions and the model files it checked. */
export interface RedactorInfo {
    /** This package's version (VERSION). */
    packageVersion: string;
    /** Model release (MODEL_VERSION; Hugging Face tag v<modelVersion>). */
    modelVersion: string;
    size: Size;
    variant: Variant;
    engine: EngineName;
    /** Where the files were read from (modelUrl or the Hugging Face URL). */
    modelUrl: string;
    /** Published size and SHA-256 of the two files. */
    files: {
        model: FileInfo & {
            path: string;
        };
        tokenizer: FileInfo & {
            path: string;
        };
    };
    /** true when the SHA-256 of both loaded files (downloaded or from the cache) was computed and matched `files`. false with
     *  `verify: false`, and where crypto.subtle is unavailable (insecure context): the files were then used unchecked, or
     *  checked by size only. */
    verified: boolean;
    /** Entries of the lists after merging duplicates, and the caller's listsId (null when not given). Since 1.4.0. */
    lists: {
        allow: number;
        block: number;
        id: string | null;
    };
}
export interface Redactor {
    readonly engine: EngineName;
    readonly size: Size;
    readonly variant: Variant;
    /** Model release (MODEL_VERSION), not the package version: use `info.packageVersion` or `VERSION` for that. */
    readonly version: string;
    readonly info: RedactorInfo;
    /** Spans to mask, sorted and non-overlapping, widened to whole grapheme clusters (an emoji sequence is masked whole).
     *  The widening needs Intl.Segmenter; where it is missing (Hermes builds without it, older browsers) spans stay on
     *  code point boundaries and may cover part of an emoji or combining sequence. */
    detect(text: string): Promise<Span[]>;
    redact(text: string, options?: RedactOptions): Promise<{
        text: string;
        spans: Span[];
    }>;
    /** Table mode for CSV, TSV, semicolon-separated and markdown pipe tables: the whole text is read at once (cells give each
     *  other context), spans are clipped to cell values, and a short-value column that the model reads as names, emails,
     *  phone numbers or usernames almost throughout is masked whole (source "table"). Grapheme widening stops at the cell
     *  value's edges. Text that is not a table gives the same spans as `detect`. */
    detectTable(text: string, table?: TableOptions): Promise<Span[]>;
    /** `detectTable` + redaction. Spans never cross cells, so delimiters, quotes and line breaks are kept and the output stays
     *  a valid table, as long as a custom `replace` does not insert the delimiter, a quote or a line break. */
    redactTable(text: string, table?: TableOptions, options?: RedactOptions): Promise<{
        text: string;
        spans: Span[];
    }>;
    /** Changes the threshold without reloading the model. NaN and ±Infinity throw, as in `RedactorOptions.sensitivity`. */
    setSensitivity(value: number): void;
    /** The sensitivity in use (`RedactorOptions.sensitivity`, or the last `setSensitivity`). Since 1.7.2. */
    readonly sensitivity: number;
    readonly lastRun: RunStats | null;
    dispose(): Promise<void>;
}
/** Model and regex spans → masking regions. Overlapping spans become one region; the model's label wins, and a regex
 *  label is used only where no model label of the same family (URL / URL_L2) covers the text. */
export declare function combine(model: Span[], regex: Span[], enabled: Set<string>): Span[];
/** Adds the vault's known values to `spans` (source "vault"). A known value that detected spans cover only in part
 *  ("Kim" of a known "Kim Minsu") is masked whole: the overlapping spans are merged into one span over both, which keeps
 *  the known value's placeholder when the merged span is exactly that value. `drop`: known values found that are left
 *  out (for the middlewares: a number joined to a longer one in another reading of the text). */
export declare function withVaultSpans(text: string, spans: Span[], vault: Vault, options?: {
    loose?: boolean;
    drop?: (hit: {
        start: number;
        end: number;
        value: string;
    }) => boolean;
}): Span[];
/** The spans a model found, each without what its boundary took from around the value (`valueSpans`), so that the vault
 *  learns the value and an answer gets it back without that. The same as model_values in the Python package. */
export declare function modelValues<S extends {
    start: number;
    end: number;
    label: string;
    source?: string;
}>(text: string, spans: readonly S[]): S[];
/** `text` masked with a vault: the spans the model found plus the vault's known values, and then every value this text
 *  added to the vault masked wherever it occurs again in it ("I met Alice. Say Alice twice." when the model finds only
 *  the first "Alice"). The found spans lose what their edges hold that is not part of the value first (`valueSpans`:
 *  "Kim Minsu." at the end of a sentence is the value "Kim Minsu"). `spans` are the final ones; `tags` the placeholders
 *  put in. */
export declare function redactWithVault(text: string, given: Span[], vault: Vault, options?: {
    keep?: ReadonlySet<string>;
    loose?: boolean;
    drop?: (hit: {
        start: number;
        end: number;
        value: string;
    }) => boolean;
}): {
    text: string;
    spans: Span[];
    tags: string[];
};
/** `text` masked with a vault in every way it can be read. `found` are the detected spans of the text as it is written.
 *  `through`, when the text holds Unicode escapes: its reading through them (`jsonEscapesView`) and the spans detected
 *  in that reading (the model is then given that reading, and `found` is empty). Both readings count for the values the
 *  vault holds, because "\u1234" is a letter in JSON and a folder in "C:\Users\u1234". Each is masked as
 *  `redactWithVault` does, and then the vault's known values are searched in every reading of the text, the others too
 *  (`escapedReadings`: a value with a line break, written as "\n" in a log field or in JSON inside other text; a value
 *  in a URL), and also where they are written another way (`find` with `variants`).
 *  What one reading finds takes in the ranges of another that cover part of it, so a detector that finds only
 *  "12 Main St" in "12 Main St\nSeoul 04524" cannot cut a known address in two. The placeholders go into the text as it
 *  is written, each over whole escapes. `keep`: placeholders that stay as they are; other placeholder-like text is
 *  escaped. */
export declare function redactReadings(text: string, given: Span[], vault: Vault, options?: {
    keep?: ReadonlySet<string>;
    loose?: boolean;
    through?: {
        view: Reading;
        found: Span[];
    };
}): {
    text: string;
    tags: string[];
};
/** Throws if `vault` was cleared since its generation was `started`: placeholders must not be written into a vault that
 *  was cleared while the text was read (they would belong to whatever uses the vault now). */
export declare function vaultUnchanged(vault: Vault | undefined, started: number | undefined): void;
export declare function applyRedaction(text: string, spans: Span[], options?: RedactOptions): string;
export declare function createRedactor(options?: RedactorOptions): Promise<Redactor>;
