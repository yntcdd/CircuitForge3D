// The robot's AI works in here, next to the page, so the 3D view stays smooth while it thinks. Started by robot-brain.js.
import { WebWorkerMLCEngineHandler } from '../vendor/webllm/web-llm.js';
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = msg => handler.onmessage(msg);
