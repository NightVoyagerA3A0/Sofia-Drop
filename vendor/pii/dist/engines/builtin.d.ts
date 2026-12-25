import type { Engine } from "./engine.js";
export interface BuiltinEngineOptions {
    /** Use the fused multiply-add build. Default: where the browser supports relaxed SIMD. */
    relaxedSimd?: boolean;
}
export declare function relaxedSimdSupported(): boolean;
export declare function createBuiltinEngine(model: Uint8Array, nTags: number, options: BuiltinEngineOptions): Promise<Engine>;
