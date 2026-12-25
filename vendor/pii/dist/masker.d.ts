import { type RedactOptions, type Redactor, type RedactorOptions } from "./redactor.js";
import { type Vault } from "./vault.js";
export interface MaskerOptions {
    /** A redactor you already have (or its promise). Without it one is created from `create` on the first model call. */
    redactor?: Redactor | Promise<Redactor>;
    /** Options for `createRedactor` when no `redactor` is given (size, sensitivity, allow, block, modelUrl, ...). */
    create?: RedactorOptions;
    /** How a span is replaced: `mode` "tag" (default, `[EMAIL]`), "mask" or "blank", or `replace`. With a vault only
     *  `{ mode: "tag" }`: anything else throws when the middleware is created. */
    redact?: RedactOptions;
    /** Numbered placeholders that are put back in the model's answer and tool calls (since 1.7.2). One vault per user or
     *  conversation: create the middleware with it for that conversation (pass a shared `redactor` so the model loads once).
     *  Never share a vault between users, or one user's values can come back in another user's answer. Keep it with
     *  `vault.toJSON()` between requests. If it is cleared while a call's messages are being masked, that call fails; an
     *  answer that arrives after a clear still gets the values of its own call. */
    vault?: Vault;
}
/** One model call's masking: the vault generation it started in and the placeholders it put in. */
export interface MaskContext {
    /** `vault.generation` when the call started; a text is not masked into a vault that was cleared since. */
    generation?: number;
    /** Collects the placeholders this call puts in (not the ones a model wrote). */
    tags?: Set<string>;
    /** Text a model wrote (an earlier answer, tool-call arguments): this vault's placeholders in it stay as they are, and
     *  what the middleware remembered for it (`vault.recall`) is sent instead of the restored text. Without such a record
     *  the known values are masked wherever they occur in it, also inside words and whatever their length. Other text
     *  (user, tool results) is read as received and has every placeholder-like part escaped. */
    model?: boolean;
    /** false: the text is already what the model wrote (remembered tool-call arguments), so it is not looked up again. */
    recall?: boolean;
    /** The developer's text (a system prompt): known values are hidden, placeholder-like text in it stays as written. */
    system?: boolean;
    /** The JSON trees this call built of objects that JSON writes in a form of their own (`plainTree`), by the object: an
     *  object read again in the same call (a model's request parameters are reported more than once) gives the tree of
     *  its first read, so what was read for masking is what is sent (since 1.7.2, release gate 8). */
    trees?: Map<object, unknown>;
}
export interface Masker {
    /** The text with what the model finds masked. */
    mask(text: string, context?: MaskContext): Promise<string>;
    /** With a vault and without the model: the vault's known values hidden (for roles that are not masked). */
    hide(text: string, context?: MaskContext): string;
    /** Every string inside a JSON-like value masked (`detect` true) or hidden; keys and other values are kept. With a vault,
     *  a string that is exactly a known value becomes its placeholder whatever its length. */
    value(value: unknown, context: MaskContext | undefined, detect: boolean, depth?: number): Promise<unknown>;
    /** JSON text with its string values masked as `value` does; keys, numbers and spacing stay as written. Text that is
     *  not valid JSON is masked as plain text. */
    json(text: string, context: MaskContext | undefined, detect: boolean): Promise<string>;
    /** Text that came from outside (a user message, a tool result). A JSON document is read value by value, with the whole
     *  document as context for the model, so that escapes ("\u00e9") and JSON syntax cannot hide a value or be cut by a
     *  placeholder; any other text is masked as it is. */
    received(text: string, context: MaskContext | undefined, detect: boolean): Promise<string>;
    /** JSON data that came from outside (a tool result): every string value masked, with the whole document as context
     *  for the model. An object that is not plain (a class instance, something with toJSON) is read as the JSON it gives. */
    data(value: unknown, context: MaskContext | undefined, detect: boolean): Promise<unknown>;
    /** The last pass over a message that is about to be sent: every string in it, whatever field it is in, has the values
     *  the vault holds hidden (no model call; placeholder-like text stays as it is). It covers what the steps before do
     *  not know how to read: a part type added by a later framework version, provider-specific data. Identifiers, binary
     *  data, signed parts (reasoning) and what a framework matches by name are left alone, in the framework's objects
     *  only: which objects those are is chosen from where they stand (`options.shapes`). Returns the same object when
     *  nothing changed; without a vault, always. */
    sweep<T>(value: T, context: MaskContext | undefined, options: SweepOptions): T;
    /** With a vault: a JSON schema of the call (a tool's input, a response format), built once into the plain JSON tree
     *  the provider writes (`plainTree`: a class instance, at the top too, a getter, a list read through a getter), with
     *  the known values hidden, without the model, in its descriptions, titles, comments and examples, through the
     *  keywords that hold schemas (`properties`, `items`, `anyOf`, `$defs`, ...). Property names, literal constraints
     *  (`const`, `enum`, `default`, `pattern`, also objects) and every other keyword stay as written; `keepTitle`: the
     *  title of the top schema too (a framework takes it as the schema's name). Returns the same object when it is plain
     *  and nothing changed; without a vault, always. */
    schema<T>(schema: T, context?: MaskContext, keepTitle?: boolean): T;
    /** With a vault: provider options, model settings or provider tools' arguments of the call, built once into the plain
     *  JSON tree the provider writes (`plainTree`; what LangChain reads itself, such as `signal` and `callbacks`, stays as
     *  it is), with the known values hidden in every string and key (an `openai.user`, a template variable, a metadata
     *  key) and in their numbers. The exceptions are exact paths from the top (`OPTION_PATHS`, the README's list; since
     *  1.7.2, release gate 8): identifiers and credentials a provider defines there stay as written, its numeric settings
     *  (`maxTokens`) stay numbers, and a JSON schema there is read as `schema` reads it (a library's schema object stays).
     *  The same name anywhere else is data. `top`: what the top keys are, providers (AI SDK provider options; `message`:
     *  of a message or a part, where a provider's `name` is the message's name, as `name` writes it), the request's
     *  fields (LangChain model settings) or provider tools' ids (`{ "openai.mcp": args }`, kept). A number that is a known
     *  value at a path `strings` names (a field the call's own adapter takes only as a string) fails the call (a
     *  placeholder would turn a request the adapter refuses into one it sends). Returns the same object when nothing
     *  changed; without a vault, always. */
    options<T>(value: T, context?: MaskContext, message?: boolean, top?: OptionsTop, strings?: (path: readonly string[]) => boolean): T;
    /** With a vault: the name of a message (LangChain `HumanMessage({ name })`, OpenAI-compatible `openaiCompatible.name`)
     *  with each known value in it replaced by its placeholder without brackets (`PERSON_1`), the form providers accept
     *  there; also a value written with "_", "-" or a capital where it has white space ("Kim_Minsu", "KimMinsu" for a
     *  known "Kim Minsu"). Such a placeholder is never restored, and is not one of the call's. */
    name(name: string, context?: MaskContext): string;
    /** One call of the middleware (since 1.7.3): what it keeps of the detector (`Kept`) is the results of the texts of the
     *  last call and at most 256 others. A middleware calls this when a call starts, and the function it returns when the
     *  call has read its texts (also when it failed). */
    begin(): () => void;
}
/** The middlewares' maskers, with how many texts each keeps the detector's results for: for tests (EQ6 b of the 1.7.3
 *  standard); the package does not export it. */
export declare const keptTexts: WeakMap<object, () => number>;
/** A message name read with its joins as spaces (since 1.7.2, the review round's L1-A2): "_" and "-" between letters or
 *  digits, and a small letter followed by a capital ("Kim_Minsu", "kim-minsu" and "KimMinsu" are read as "Kim Minsu",
 *  "kim minsu" and "Kim Minsu"). `map[i]` is where the character `i` of the reading stands in the name (for a space put
 *  in, the character after it), and `map[text.length]` is the name's length. undefined when the name has no such
 *  join. */
export declare function nameReading(name: string): {
    text: string;
    map: number[];
} | undefined;
export interface SweepOptions {
    /** The framework whose objects the value holds: where its objects stand, and their types. */
    shapes: Shapes;
    /** What the value is: the framework's objects that may stand there (a message, its content, its tool calls). */
    root: Slot;
    /** The value is an object whose fields named here hold the framework's objects of the slot given, and whose other
     *  fields are data (the top of LangChain's additional_kwargs). */
    fields?: ReadonlyMap<string, Slot>;
}
/** A place where a framework's objects stand: the field of a message that holds its parts, the field of a tool result
 *  that holds its output, the field of a file part that holds its file data. */
export interface Slot {
    /** The types of the framework's objects that may stand there; undefined: any type of the framework. An object of
     *  another type there is not the framework's: every field but its type and provider options is data. */
    types?: ReadonlySet<string>;
    /** Whether an object without a type that stands there is the framework's (a message, a tool call, a function);
     *  otherwise it is data. */
    untyped?: boolean;
    /** The slot is in what came from outside (a tool's result, a user's message): an object there is the framework's only
     *  when it carries its type's own content (`Shapes.content`); any other typed object is a row of data, whatever its
     *  type (a storage API's `{ type: "file", id, name, owned_by }`). The slots inside such an object are too. */
    received?: boolean;
    /** In what came from outside: a block's `id` is the framework's identifier here (the blocks of a user's message, which
     *  the application builds); elsewhere there (what a tool returned) it is data, as no provider matches such a block by
     *  its id. Not carried into the slots inside a block. */
    ids?: boolean;
}
/** Where a framework's objects stand inside one another (since 1.7.2, the 23rd outside review). Which objects are the
 *  framework's is chosen from the object and the field they stand in, never from the `type` an object gives itself:
 *  a tool's JSON payload is data at every depth, whatever types its objects have
 *  ({ type: "json", data: { type: "text", name: "Kim Minsu" } }). */
export interface Shapes {
    /** Every type of the framework's objects. */
    types: ReadonlySet<string>;
    /** The types whose `name` is an identifier that the framework or the provider matches (a tool's or a function's
     *  name). In an object of another type, `name` is text. */
    named: ReadonlySet<string>;
    /** The types whose `data` is the content of a file (base64, bytes, a URL object), as opposed to a payload. */
    files: ReadonlySet<string>;
    /** The objects that may stand in the field `field` of an object of the type `type` (undefined: an object without a
     *  type), or undefined when that field holds data. */
    slot(type: string | undefined, field: string): Slot | undefined;
    /** For the slots of what came from outside (`Slot.received`): the fields that hold the own content of each type of
     *  the framework's objects that may stand there. A type that is not here is never the framework's there. */
    content?: ReadonlyMap<string, readonly string[]>;
}
/** A name of a message (LangChain `HumanMessage({ name })`) with the known values replaced by their placeholders
 *  written without brackets (`PERSON_1`): providers take only letters, digits, `_` and `-` there. `hidden` is the name
 *  after the known values were hidden in it. Such a placeholder is never restored. */
export declare function bareTags(name: string, hidden: string, lower?: boolean): string;
/** The types of the AI SDK's own objects in a prompt (provider specifications v2, v3 and v4): message parts, tool
 *  outputs, the items of a "content" output, and the data of a file (AI SDK 7). */
export declare const AI_SDK_TYPES: ReadonlySet<string>;
/** The types of LangChain's content blocks and of the provider blocks it passes on (standard blocks, the block types a
 *  tool message takes, Anthropic, OpenAI chat and Responses, Google), and of the shapes inside them (sources,
 *  citations, tool calls). The same list is in python/src/newmean_pii/langchain.py. */
export declare const LANGCHAIN_TYPES: ReadonlySet<string>;
/** The AI SDK's objects in a prompt, the value given to the last pass being one message. */
export declare const AI_SDK_SHAPES: Shapes;
/** A message of the AI SDK: the value the AI SDK middleware gives the last pass. */
export declare const AI_SDK_MESSAGE: Slot;
/** The fields that hold the own content of each LangChain block type that what came from outside may hold. */
export declare const LANGCHAIN_CONTENT_FIELDS: ReadonlyMap<string, readonly string[]>;
/** Whether `x` (a typed object in what came from outside) is a block of LangChain or a provider: its type is one such a
 *  place may hold, and it has that type's own content. Otherwise it is a row of data, whatever type it gives itself. */
export declare const carriesContent: (x: Record<string, unknown>, content?: ReadonlyMap<string, readonly string[]>) => boolean;
/** LangChain's content blocks and the provider blocks it passes on. The same in python/src/newmean_pii/langchain.py. */
export declare const LANGCHAIN_SHAPES: Shapes;
/** The content of a LangChain message: its blocks. */
export declare const LANGCHAIN_CONTENT: Slot;
/** The content of a LangChain message that came from outside (a tool's result, a user's message): its blocks, which
 *  are blocks only when they carry their own content (`carriesContent`). */
export declare const LANGCHAIN_RECEIVED: Slot;
/** The content of a user's message (HumanMessage, ChatMessage): received as `LANGCHAIN_RECEIVED` is, and a block's `id`
 *  there stays at its authorized path (release gate 4 of 1.7.1). */
export declare const LANGCHAIN_USER: Slot;
/** A LangChain message's tool calls (also those of OpenAI in additional_kwargs, { type: "function", function }). */
export declare const LANGCHAIN_TOOL_CALLS: Slot;
/** The fields at the top of a LangChain message's additional_kwargs that are the framework's (OpenAI tool calls); the
 *  others are data. */
export declare const LANGCHAIN_KWARGS: ReadonlyMap<string, Slot>;
/** A JSON schema without the constraints a placeholder cannot meet (`format`, `pattern`), through the keywords that
 *  hold schemas; the same object when it has none (since 1.7.2, the review round's L3-B5). */
export declare function relaxedSchema(schema: unknown): unknown;
/** A path from the top of the options or settings: a key or an index, "*" for any one key or index, "**" (last) for
 *  the value there and everything below it. */
type OptionPath = readonly string[];
/** The paths of one kind of options: identifiers and credentials (a string, number or boolean there is sent as written;
 *  the keys along the path stay too), numeric settings (a number there stays a number) and JSON schemas (read as
 *  `schema` reads them: property names and literal constraints as written; a library's schema object, Zod or Standard
 *  Schema, stays as it is, for the framework writes it). */
export interface OptionPaths {
    ids: readonly OptionPath[];
    numbers: readonly OptionPath[];
    schemas: readonly OptionPath[];
}
/** The exact paths of each kind of options: AI SDK provider options of a call and of a message or a part, the
 *  arguments of AI SDK provider tools, and LangChain model settings (what the README lists; the tests plant a value at
 *  each path and away from it). */
export declare const OPTION_PATHS: Readonly<Record<"call" | "message" | "tools" | "settings", OptionPaths>>;
/** What the top keys of options are: provider names (AI SDK provider options), the request's fields (LangChain model
 *  settings), or the ids of provider tools whose arguments these are (AI SDK, `{ "openai.mcp": args }`). */
export type OptionsTop = "providers" | "settings" | "tools";
/** A schema object of a library (Zod, a Standard Schema) and not JSON: the framework writes it as a JSON schema. */
export declare const librarySchema: (x: unknown) => boolean;
/** For tests only (the package does not export it): another depth limit, to compare the two walks; the old one back. */
export declare const setDeep: (n: number) => number;
/** Whether `x` (plain data) holds arrays and objects nested more than `n` deep, looked at with a stack of its own; an
 *  object met again is looked at once (a loop is left to the walk, which fails on it as before). */
export declare const deeperThan: (x: unknown, n: number) => boolean;
/** `value` as the JSON it gives (what a provider would send for it: a class instance's own enumerable fields, what
 *  `toJSON` gives, a `Date` as its ISO text), built once by `plainTree`: `value` itself only when it is plain JSON data,
 *  which reads the same each time. Input JSON cannot write fails with a TypeError (since 1.7.2, release gate 8: a value
 *  JSON could not write, and a plain object whose getters were read to tell, was given back as it was, and read again
 *  by the provider's writer). */
export declare const jsonForm: (value: unknown) => unknown;
export interface TreeOptions {
    /** Where a framework's objects stand: the file data of its objects (bytes, a URL object) stays as it is, and a class
     *  instance where one of its objects stands also gives the fields its class gives by getters, which converters read
     *  by name (`get text()`). Without it the value is data at every depth. */
    how?: SweepOptions;
    /** A value that is not data and stays as it is (an option the framework reads itself, a schema of a library), by
     *  its path from the top. */
    keep?: (path: readonly (string | number)[], value: unknown) => boolean;
    /** The name of the value in the error, for the path ("providerOptions"). */
    where?: string;
    /** The trees already built in this call, by the object (`MaskContext.trees`; only without `how`): an object met again
     *  gives the tree of its first read (its `toJSON` is not called again, its getters are not read again), walked as this
     *  call walks it, and an object read here for the first time that is not plain data leaves its tree there. */
    memo?: Map<object, unknown>;
}
/** Whether `read`, what reading the field `k` of `o` gave, is what `o` stores there, so that a writer that reads it
 *  again gets it too: a value field (of its own or of its prototypes) holding `read`, of an object that is not a Proxy
 *  where the runtime can tell. A getter, a Proxy, or a field whose read gave another value than its descriptor holds
 *  (a Proxy the runtime cannot tell) is not: the object is then copied with what was read (since 1.7.2, the
 *  confirmation of release gate 8). */
export declare const storedAs: (o: object, k: string, read: unknown) => boolean;
/** `value` built once into the plain JSON tree a provider writes of it (since 1.7.2, release gate 4: "each data slot
 *  is materialized once as provider-compatible JSON, and that tree is sent"), read the way `JSON.stringify` reads it
 *  (since 1.7.2, release gate 8: a Proxy gave the provider's writer through its `get` another value than the one its
 *  descriptor held, and the walker had read the descriptor). A value: `toJSON` read once and, when it is a function,
 *  called once and what it gives used in its place; a boxed primitive by its internal slot (its `valueOf` or
 *  `toString` runs as there); `NaN` and `Infinity` as null; `undefined`, functions and symbols left out of objects and
 *  null in lists. A list: its `length` read once, then each index read once, in order. An object: its own keys, then
 *  each string key's descriptor for whether it is enumerable, then the value of each enumerable key read once by
 *  property access, in order. Every read goes through property access, so a getter runs and a Proxy's traps answer as
 *  they do for `JSON.stringify` (a class instance by its own enumerable fields, a `Date` as its ISO text, `Map`, `Set`
 *  and bytes as JSON writes them), and what was read is what is masked and sent. Data is read depth first in JSON's
 *  order; where a framework's object may stand (`how`), its fields are read first, since its `type` decides how each is
 *  read. A list or an object that is not plain data (a getter, at an index too, a hole, a field of its own that JSON
 *  does not write, a Proxy where the runtime can tell, a field whose read gave another value than its descriptor holds)
 *  is rebuilt from what was read. Plain JSON data is returned as it is (the same objects).
 *  Input JSON cannot write fails with a clear TypeError before anything is sent: a BigInt (as in `JSON.stringify`, unless
 *  `BigInt.prototype.toJSON` writes it), an object that refers to itself, a `toJSON`, a getter or a Proxy trap that
 *  throws. */
export declare function plainTree(value: unknown, o?: TreeOptions): unknown;
/** The placeholders of a record the middleware sends instead of what the app passed back (`given`: an earlier answer, its
 *  reasoning or a tool call's input, restored), that the earlier call restored in it: the record with them restored is
 *  `given` (`kind`: how the earlier call restored it, as an answer's text, as reasoning or as tool input). They are put
 *  into this call by the middleware, as they would be if it masked `given` again, so they count as this call's own and
 *  an answer to them is restored (since 1.7.2, the review of 1.7.1: after a reload from `toJSON()`, which keeps the
 *  records, they were not, while after one from `entries()` they were). Placeholders the record holds as `given` holds
 *  them (made up by the model, of another call) do not count; when the record does not restore to `given`, none does. */
export declare function recordTags(v: Vault, record: unknown, given: unknown, kind: "answer" | "text" | "value"): string[];
/** Whether `x` is an object that JSON writes in a form of its own: a class instance, or an object with `toJSON` (binary
 *  data aside: bytes are not text). Such an object is read as `jsonForm` gives it. */
export declare const writtenOtherwise: (x: unknown) => boolean;
/** `x`, an object where the framework's blocks may stand, as a provider is sent it: the JSON it gives (`jsonForm`), and
 *  for a class instance without `toJSON` also the block fields that JSON leaves out and converters read by name (a
 *  getter of its class, `get text()`), so that what masking reads is what a converter sends (since 1.7.2, the 24th
 *  outside review, A2). */
export declare const blockForm: (x: unknown) => unknown;
export declare function createMasker(options: MaskerOptions): Masker;
/** Tool names whose call arguments get the values back: a name, a list of names or a test (`restoreTools`). */
export declare function toolTest(rt: string | readonly string[] | ((toolName: string) => boolean) | undefined): (name: unknown) => boolean;
export {};
