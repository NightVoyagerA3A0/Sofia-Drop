export declare const MODEL_VERSION = "1.1.0";
export type Size = "nano" | "small" | "medium" | "large";
export type Variant = "q4" | "q4e";
export interface FileInfo {
    bytes: number;
    sha256: string;
    /** Size of the published gzip copy (<file>.gz); absent when none is published. bytes and sha256 describe the decompressed file. */
    gzBytes?: number;
}
export declare const MODEL_FILES: Record<Size, {
    q4: FileInfo;
    q4e: FileInfo;
    tokenizer: FileInfo;
}>;
