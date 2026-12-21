/* Context stays visible. Edges come from the author, never from layout order. */
(() => {
  'use strict';
  const data = JSON.parse(document.getElementById('pv-graph').textContent);
  const all = Object.keys(data.scenes), index = new Map();
  const entries = Object.entries(data.scenes);
  for (const [scene, edges] of entries) {
    const nodes = new Set([scene, ...edges.flat()]);
    for (const key of nodes) {
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(scene);
    }
  }
  let current = null;
  const related = key => [...(index.get(key) || [])];
  const edges = key => (Object.hasOwn(data.scenes,key) ? data.scenes[key] : []).map(edge=>edge.slice());
  function select(key) {
    if (key !== null && !all.includes(key)) throw new RangeError('Unknown scene ' + key);
    current = key;
    for (const el of document.querySelectorAll('[data-pv-for]')) {
      const group = el.dataset.pvFor.split(/\s+/);
      if (key === null) el.removeAttribute('data-pv-state');
      else el.dataset.pvState = group.includes(key) ? 'related' : 'context';
    }
    document.dispatchEvent(new CustomEvent('pv:change', {detail: {scene:key, edges:edges(key)}}));
    return key;
  }
  function cycle(node) {
    const keys = related(node);
    if (!keys.length) throw new RangeError('Unknown node ' + node);
    return select(all.includes(node) ? node : keys[(keys.indexOf(current)+1)%keys.length]);
  }
  window.ProjectLens = Object.freeze({select,cycle,edges,related,reset:()=>select(null),
    get current(){return current}, get scenes(){return all.slice()}});
})();
