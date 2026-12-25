import { type MaskerOptions } from "./masker.js";
export type PiiMessageRole = "user" | "assistant" | "tool";
export interface PiiMiddlewareOptions extends MaskerOptions {
    /** Message kinds to mask. Default `["user"]`, or `["user", "assistant", "tool"]` with a vault; "tool" masks tool
     *  results, "assistant" earlier model answers and their reasoning (with a vault also the strings of their tool-call
     *  arguments). With a vault, kinds left out still get the vault's known values hidden. */
    roles?: readonly PiiMessageRole[];
    /** With a vault: tools whose call arguments get the values back before they run: a name, names, or a test. Default
     *  none. Name only tools that may see the values; a prompt injection in text the model reads can make the model put
     *  placeholders into any tool call. */
    restoreTools?: string | readonly string[] | ((toolName: string) => boolean);
    /** With a vault: also put the values back in reasoning blocks. Default false. */
    restoreReasoning?: boolean;
}
export declare function piiMiddleware(options?: PiiMiddlewareOptions): import("langchain").AgentMiddleware<undefined, undefined, unknown, readonly (import("@langchain/core/tools").ClientTool | import("@langchain/core/tools").ServerTool)[], readonly []>;
