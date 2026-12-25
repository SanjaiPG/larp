// The news code, running in the background of the page so the map stays smooth.
import { answer, start } from './lib/routes.js';
const ready = start();
onmessage = async ({ data: { id, address } }) => { await ready; const a = await answer(new URL(address, location.origin)); postMessage({ id, ...a }); };
