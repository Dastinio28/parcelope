// Bus d'événements minimal, sans allocation lors de l'émission.
const map = new Map();
export function on(name, fn) {
  let list = map.get(name);
  if (!list) { list = []; map.set(name, list); }
  list.push(fn);
  return () => off(name, fn);
}
export function off(name, fn) {
  const list = map.get(name);
  if (!list) return;
  const i = list.indexOf(fn);
  if (i >= 0) list.splice(i, 1);
}
export function emit(name, a, b, c) {
  const list = map.get(name);
  if (!list) return;
  for (let i = 0; i < list.length; i++) {
    try { list[i](a, b, c); } catch (e) { console.error('[event]', name, e); }
  }
}
