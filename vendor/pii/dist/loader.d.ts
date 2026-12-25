import type { FileInfo } from "./models.js";
export interface Progress {
    file: string;
    loaded: number;
    total: number;
    /** true when the file came from the browser cache */
    cached: boolean;
}
export interface LoadOptions {
    cache: boolean;
    verify: boolean;
    fetch: typeof fetch;
    onProgress?: (p: Progress) => void;
}
export declare const CACHE_NAME = "newmean-pii-models";
export interface Loaded {
    bytes: Uint8Array;
    /** The file's SHA-256 was computed and matched the pinned value. false when `verify` is off, no value is pinned for the
     *  file, or crypto.subtle is unavailable (only the size was checked then). */
    verified: boolean;
}
export declare function loadFile(url: string, name: string, info: FileInfo | undefined, opts: LoadOptions): Promise<Loaded>;
