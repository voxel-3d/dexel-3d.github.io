import ManifoldModule from 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.5/manifold.js';
import {buildLithophane} from './lithophane-geometry.js';

let engine;
function getSolidEngine() {
  engine ??= ManifoldModule().then(wasm=>{wasm.setup();return wasm;});
  return engine;
}

self.onmessage = async ({data:{settings,image}}) => {
  try {
    const wasm=settings.style==='relief'||settings.panel==='stand' ? await getSolidEngine() : null;
    const model=buildLithophane(wasm,settings,image);
    const transfers=new Set();
    for (const part of [...model.parts,...model.stl]) {
      for (const name of ['positions','indices','light']) if (part[name]) transfers.add(part[name].buffer);
    }
    self.postMessage({model},[...transfers]);
  } catch (error) {
    self.postMessage({error:error.message||'Не удалось построить сетку.'});
  }
};
