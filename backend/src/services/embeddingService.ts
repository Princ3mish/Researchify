import { pipeline } from "@xenova/transformers";

// Module-level cache — model loads once, reused across all calls
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let embedder: any = null;

/**
 * Returns the cached embedder pipeline, initializing it on first call.
 * Uses Xenova/all-MiniLM-L6-v2: a compact 22M param sentence-embedding model
 * that runs fully on-device. First call downloads ~90MB; subsequent calls
 * return the cached instance immediately.
 */
export async function getEmbedder() {
  if (!embedder) {
    embedder = await pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2"
    );
    console.log("[Embedding Service] Model loaded");
  }
  return embedder;
}

/**
 * Computes a normalized sentence embedding for the given text.
 * Returns a plain number[] (the model output's .data property).
 */
export async function getEmbedding(text: string): Promise<number[]> {
  const model = await getEmbedder();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const output = await (model as any)(text, { pooling: "mean", normalize: true });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return Array.from((output as any).data as Float32Array);
}

/**
 * Standard cosine similarity between two equal-length vectors.
 * Returns a value in [-1, 1]; 1 = identical direction, 0 = orthogonal.
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    magA += vecA[i] * vecA[i];
    magB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}
