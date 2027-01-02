// The robot's own AI: a small open model (Qwen3.5-2B, Apache 2.0) that runs in this browser on the graphics chip, with WebLLM.
// Nothing that is typed leaves the computer. The model is fetched once from Hugging Face, about 1.1 GB, and only after somebody asked for it.
// It is pinned to one revision, and the engine and its program are our own copies in vendor/webllm, so nobody else can change them.

export const MODEL = 'Qwen3.5-2B-q4f16_1-MLC', SIZE_GB = 1.1;
const FILES = new URL('../vendor/webllm/', import.meta.url), CONFIG = {
  model_list: [{
    model: `https://huggingface.co/mlc-ai/${MODEL}/resolve/dd74e9c8a20c4546df85c844103bff87b6dcacad/`, model_id: MODEL,
    model_lib: new URL('Qwen3.5-2B-q4f16_1_cs1k-webgpu.wasm', FILES).href,
    overrides: { context_window_size: 4096, max_history_size: 1, conv_config: { stop_token_ids: [248046, 248044] } },
  }],
};
export const AI_CACHE = 'circuitdynamix-ai';                                         // sw.js looks here too, so the AI also works without internet
let library = null, engine = null, starting = null, worker = null;
const lib = () => (library ??= import('../vendor/webllm/web-llm.js').catch(err => { library = null; throw err; }));

/** '' when this computer can run it, or the reason why not: 'browser', 'chip' */
export async function cannot() {
  if (!navigator.gpu || !window.Worker || !('caches' in window)) return 'browser';
  const chip = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null);
  return chip && chip.features.has('shader-f16') && chip.limits.maxBufferSize >= 2 ** 30 ? '' : 'chip';
}
/** is it on this computer already? */
export const isHere = async () => (await lib()).hasModelInCache(MODEL, CONFIG).catch(() => false);
export const isOn = () => !!engine;

/** starts it, and fetches it first when it is not here yet; onStep(share from 0 to 1, fetching); warmUp: a question to ask quietly once */
export function start(onStep = () => {}, warmUp = null) {
  return starting ??= (async () => {
    const { CreateWebWorkerMLCEngine } = await lib(), here = await isHere();
    navigator.storage?.persist?.().catch(() => {});                                  // so that the browser does not throw it away by itself
    worker = new Worker(new URL('./robot-brain-worker.js', import.meta.url), { type: 'module' });
    const failed = new Promise((_, no) => { worker.onerror = e => no(new Error(e.message || 'The worker stopped')); });
    engine = await Promise.race([CreateWebWorkerMLCEngine(worker, MODEL, { appConfig: CONFIG, initProgressCallback: r => onStep(r.progress ?? 0, !here) }), failed]);
    caches.open(AI_CACHE).then(c => c.addAll([new URL('web-llm.js', FILES), new URL('Qwen3.5-2B-q4f16_1_cs1k-webgpu.wasm', FILES), new URL('./robot-brain-worker.js', import.meta.url)].map(u => u.origin + u.pathname))).catch(() => {});
    if (warmUp) await think(...warmUp, 20).catch(() => {});
  })().catch(err => { stop(); throw err; });
}
/** stops it and gives the memory back */
export function stop() { worker?.terminate(); worker = engine = starting = null; }
/** takes the model off this computer */
export async function forget() { stop(); for (const name of await caches.keys()) if (name === AI_CACHE || name.startsWith('webllm/')) await caches.delete(name); }
export const interrupt = () => engine?.interruptGenerate();

/** one answer, as an object in the shape of the schema */
export async function think(messages, schema, max = 500) {
  const r = await engine.chat.completions.create({
    messages, temperature: 0.1, top_p: 0.9, max_tokens: max, seed: 7,
    response_format: { type: 'json_object', schema: JSON.stringify(schema) }, extra_body: { enable_thinking: false },
  });
  if (r.choices[0].finish_reason === 'abort') return null;
  return JSON.parse(r.choices[0].message.content.replace(/^\s*<think>[\s\S]*?<\/think>/, ''));        // the model opens with an empty thought
}
