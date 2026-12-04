import ManifoldModule from 'manifold';

export const engine = ManifoldModule().then(wasm => { wasm.setup(); return wasm; });
