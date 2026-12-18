import {solveDiscreteLogBrowser} from './dlog-core.js';

self.onmessage = ev => {
  const {id, input} = ev.data || {};
  try {
    const result = solveDiscreteLogBrowser(input, prog => self.postMessage({id, type: 'progress', ...prog}));
    self.postMessage({id, type: 'done', result});
  } catch (err) {
    self.postMessage({id, type: 'error', message: err?.message || String(err)});
  }
};
