import { type MaskerOptions } from "./masker.js";
export type PiiRole = "system" | "user" | "assistant" | "tool";
export interface PiiMiddlewareOptions extends MaskerOptions {
    /** Message roles to mask. Default `["user"]`, or `["user", "assistant", "tool"]` with a vault (earlier answers and
     *  tool results hold the restored values). "tool" masks tool results (text, JSON strings, text content items);
     *  "assistant" masks earlier answers' text and reasoning (with a vault also the strings of their tool-call inputs);
     *  "system" masks system messages. With a vault, roles left out still get the vault's known values hidden. */
    roles?: readonly PiiRole[];
    /** With a vault: tools whose call arguments get the values back before they run, by name or by a test. Default none:
     *  tools receive the placeholders. Name only tools that may see the values; a prompt injection in text the model reads
     *  can make the model put placeholders into any tool call. */
    restoreTools?: string | readonly string[] | ((toolName: string) => boolean);
    /** With a vault: also put the values back in the model's reasoning text. Default false (reasoning is often logged or
     *  traced). */
    restoreReasoning?: boolean;
    /** The middleware's `specificationVersion`. Default "v3" (AI SDK 6 and 7); pass "v2" for AI SDK 5. */
    specificationVersion?: string;
}
export interface PiiMiddleware<V extends string = "v3"> {
    readonly specificationVersion: V;
    /** Returns the call parameters with the chosen roles' text masked. The input is not changed. `model`: the wrapped model
     *  (`wrapLanguageModel` gives it), whose adapter decides which option fields take only strings. */
    transformParams<P>(options: {
        params: P;
        model?: unknown;
    }): Promise<P>;
    /** With a vault: the generated text (and tool-call inputs of `restoreTools`) with this call's placeholders put back. */
    wrapGenerate?<R>(options: {
        doGenerate: () => PromiseLike<R>;
        params?: unknown;
    }): Promise<R>;
    /** The same for a stream; a placeholder split across deltas is held back until it is complete. */
    wrapStream?<R>(options: {
        doStream: () => PromiseLike<R>;
        params?: unknown;
    }): Promise<R>;
}
export declare function piiMiddleware<V extends string = "v3">(options?: PiiMiddlewareOptions & {
    specificationVersion?: V;
}): PiiMiddleware<V>;
