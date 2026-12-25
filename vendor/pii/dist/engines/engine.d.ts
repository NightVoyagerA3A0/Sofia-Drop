export type EngineName = "builtin" | "onnxruntime";
export interface Engine {
    readonly name: EngineName;
    /** Logits per window: one [ids.length, nTags] row-major block each. */
    run(windows: {
        ids: number[];
    }[]): Promise<Float32Array[]>;
    dispose(): Promise<void>;
}
