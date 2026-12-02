/** Injectable server clock so tests can control time without sleeping. */
let source: () => Date = () => new Date();
export const nowDate = (): Date => source();
export const setClock = (fn: () => Date) => { source = fn; };
export const resetClock = () => { source = () => new Date(); };
