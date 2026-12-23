const ort = window.ort;
if (ort?.env?.wasm && !window.crossOriginIsolated) {
  ort.env.wasm.numThreads = 1;
}
export default ort;
export const InferenceSession = ort?.InferenceSession;
export const Tensor = ort?.Tensor;
export const env = ort?.env;
