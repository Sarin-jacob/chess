/// <reference lib="webworker" />
// Runs the heterodox search (hsearch.ts) off the main thread.
import { think, type HeresyRequest, type HeresyResponse } from './hsearch';

export type { HeresyRequest, HeresyResponse };

self.onmessage = (e: MessageEvent<HeresyRequest>) => {
  const { id, pos, variant, level, ms, depth } = e.data;
  (self as DedicatedWorkerGlobalScope).postMessage({ id, ...think(pos, variant, level, ms, depth) } satisfies HeresyResponse);
};
