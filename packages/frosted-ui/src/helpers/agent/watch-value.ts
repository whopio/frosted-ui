type TextControl = HTMLInputElement | HTMLTextAreaElement;

type Layer = { set: (value: string) => void; unwrap: () => void };

const listenersOf = new WeakMap<TextControl, Set<() => void>>();
const releases = new WeakMap<TextControl, () => void>();
// Outlives a release when someone wrapped `value` over ours since: ours is still in their
// chain, and serves the next watcher.
const layers = new WeakMap<TextControl, Layer>();

const notify = (input: TextControl) => listenersOf.get(input)?.forEach((listener) => listener());

// React keeps its own `value` property on the input to track it, so this one wraps that.
function wrapValue(input: TextControl): Layer | undefined {
  const layer = layers.get(input);
  if (layer && Object.getOwnPropertyDescriptor(input, 'value')) return layer;
  const own = Object.getOwnPropertyDescriptor(input, 'value');
  const base = own ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
  const { get, set } = base ?? {};
  if (!get || !set) return undefined;
  const wrapper = {
    configurable: true,
    enumerable: base?.enumerable,
    get: () => get.call(input),
    set: (value: string) => {
      set.call(input, value);
      notify(input);
    },
  };
  Object.defineProperty(input, 'value', wrapper);
  const created = {
    set: wrapper.set,
    unwrap: () => (own ? Object.defineProperty(input, 'value', own) : Reflect.deleteProperty(input, 'value')),
  };
  layers.set(input, created);
  return created;
}

function intercept(input: TextControl) {
  const layer = wrapValue(input);
  const onInput = () => notify(input);
  // The form resets its fields after the event, unless a handler prevents it.
  const onReset = (event: Event) => {
    if (event.target === input.form) setTimeout(() => event.defaultPrevented || notify(input));
  };
  input.addEventListener('input', onInput);
  input.ownerDocument.addEventListener('reset', onReset, true);
  return () => {
    input.removeEventListener('input', onInput);
    input.ownerDocument.removeEventListener('reset', onReset, true);
    // A wrapper added over ours since still calls ours, which then only passes through.
    if (!layer || Object.getOwnPropertyDescriptor(input, 'value')?.set !== layer.set) return;
    layer.unwrap();
    layers.delete(input);
  };
}

// Calls `listener` whenever the value an input shows may have changed. React writes a controlled
// value through the `value` property without an event: when the app sets it, and when it puts
// it back after an `input` the app didn't take. A form reset writes it with neither. All the
// watchers of an input share one wrapper, which goes when the last one leaves.
function watchValue(input: TextControl, listener: () => void) {
  let listeners = listenersOf.get(input);
  if (!listeners) {
    listenersOf.set(input, (listeners = new Set()));
    releases.set(input, intercept(input));
  }
  // Its own entry, so watching twice with one function takes two unwatches.
  const watcher = () => listener();
  listeners.add(watcher);
  return () => {
    if (!listeners.delete(watcher) || listeners.size) return;
    listenersOf.delete(input);
    releases.get(input)?.();
    releases.delete(input);
  };
}

export { watchValue };
export type { TextControl };
