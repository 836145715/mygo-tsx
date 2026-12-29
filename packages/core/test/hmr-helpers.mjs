// Shared helpers for core HMR kernel tests. Builds the committed baseline
// (baseGeneration + prevHashes) from the kernel's current module registry so
// direct kernel.begin() calls satisfy the kernel's baseline validation.
export function kernelBaseline(kernel) {
  const stats = JSON.parse(kernel.statsJson());
  const prevHashes = {};
  const modules = stats.modules || {};
  for (const id of Object.keys(modules).sort()) {
    prevHashes[id] = modules[id].hash;
  }
  return { baseGeneration: stats.generation, prevHashes };
}

export function beginUpdate(kernel, generation, info) {
  kernel.begin(generation, { ...(info || {}), ...kernelBaseline(kernel) });
}
