export const $ = (s, r) => (r || document).querySelector(s);
export const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
export const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let uid = 0;
export const nextId = p => `${p}-${++uid}`;
