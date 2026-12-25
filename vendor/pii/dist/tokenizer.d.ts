export interface WebTokenizerFile {
    format: 1;
    type: "unigram";
    unk_id: number;
    bos_id: number;
    eos_id: number;
    pad_id: number;
    special: {
        content: string;
        id: number;
        lstrip: boolean;
        rstrip: boolean;
    }[];
    pieces: string;
    scores: string;
    charsmap: string;
}
export interface Encoding {
    ids: number[];
    /** [start, end) in UTF-16 code units of the original text, one pair per id */
    offsets: [number, number][];
}
export declare class Tokenizer {
    readonly unkId: number;
    readonly bosId: number;
    readonly eosId: number;
    readonly padId: number;
    readonly vocabSize: number;
    private scores;
    private root;
    private unkScore;
    private charsmap;
    private specialRe;
    private specialIds;
    constructor(file: WebTokenizerFile);
    /** Normalized characters, each aligned to the range of the original text it came from. */
    private normalize;
    /** Words after WhitespaceSplit + Metaspace, each starting with "▁". */
    private preTokenize;
    private viterbi;
    /** Token ids and original-text offsets, without <s> and </s>. */
    encode(text: string): Encoding;
}
