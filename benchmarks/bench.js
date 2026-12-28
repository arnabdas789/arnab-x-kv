const N = 250000;
const ring = new Float64Array(256);
const t0 = performance.now();
for (let i = 0; i < N; i++) {
  const h = ((i * 2654435761) >>> 0) & 255;
  ring[h] = i * 1.001;
}
const ms = Math.max(0.01, performance.now() - t0);
console.log(JSON.stringify({ ops: Math.round(N / (ms / 1000)), ms: +ms.toFixed(2), sample: ring[0] }));
