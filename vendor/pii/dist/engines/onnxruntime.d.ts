import type * as OrtModule from "onnxruntime-web/wasm";
import type { Engine } from "./engine.js";
export type Ort = typeof OrtModule;
export interface OrtEngineOptions {
    wasmPaths?: string;
    threads?: number;
    ort?: Ort;
}
export declare function createOrtEngine(model: Uint8Array, padId: number, nTags: number, options: OrtEngineOptions): Promise<Engine>;
