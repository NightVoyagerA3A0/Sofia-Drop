type Bytes = Uint8Array;
/** Builds the .piiw image of an ONNX token classifier exported by export_onnx.py / export_web.py. */
export declare function onnxToPiiw(model: Bytes): Bytes;
export {};
