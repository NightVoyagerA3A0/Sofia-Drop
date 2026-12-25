import { type KSpan, type UserLists } from "./table.js";
import type { Label, Span } from "./types.js";
export type AllowEntry = string | {
    text: string;
    label?: Label;
};
export interface BlockEntry {
    text: string;
    label: Label;
}
export type ListErrorReason = "bad_shape" | "too_long" | "bad_text" | "empty" | "edge_space" | "unknown_label" | "too_many" | "label_conflict" | "in_both" | "bad_lists_id";
/** An invalid `allow`, `block` or `listsId` option. Carries where and why, never the entry's text. */
export declare class ListError extends Error {
    readonly list: "allow" | "block" | "meta";
    /** Entry index in that list; undefined for `listsId` and for errors about the list itself. */
    readonly index: number | undefined;
    readonly reason: ListErrorReason;
    constructor(list: "allow" | "block" | "meta", index: number | undefined, reason: ListErrorReason);
}
/** Validated lists: the allow forms with their families, and a trie of the block forms. */
export declare class Lists implements UserLists {
    readonly allowCount: number;
    readonly blockCount: number;
    private readonly allow;
    private readonly root;
    private readonly blockLabel;
    private readonly blockIndex;
    /** Validates in the order of Section 3: allow, then block, then the checks across entries. Throws ListError. */
    constructor(allow: unknown, block: unknown);
    private blockTerm;
    /** text[start, end) in compared form is an allow entry whose families include label's. */
    allowed(text: string, start: number, end: number, label: string): boolean;
    /** Block regions of text[start, end) (UTF-16 offsets): every match that starts and ends on a word boundary of the range,
     *  overlapping ones unioned, each region with the label and key of its smallest key. In start order. */
    blocks(text: string, start: number, end: number): KSpan[];
}
/** Validates listsId (checked first, before the lists): 1 to 128 code points, no U+0000, unpaired surrogate or line break. */
export declare function checkListsId(id: unknown): string | null;
/** Fresh public span objects (no internal key). */
export declare const publicSpans: (spans: KSpan[]) => Span[];
