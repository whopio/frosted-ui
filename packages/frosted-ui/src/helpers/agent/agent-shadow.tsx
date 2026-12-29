'use client';

import * as React from 'react';
import { flushSync } from 'react-dom';

import { useIsomorphicLayoutEffect } from '../use-isomorphic-layout-effect';
import { agentKey } from './items';
import { agentButton, type AgentKind } from './kinds';

// An opaque ui-sdk primitive handle. Only `frosted-ui/agent` knows its shape.
type AgentHandle = { readonly agentHandle: true };
// A callback, so it fits the ref of any element.
type AgentRef = React.RefCallback<HTMLElement>;
type AgentRender = (ref: AgentRef | undefined) => React.ReactElement;

interface AgentAdapter {
  useHandle: (kind: AgentKind, options: object) => AgentHandle;
  // Renders what `render` returns, given the ref that binds an element to the part.
  usePart: (
    handle: AgentHandle,
    slot: string,
    props: object,
    render: (ref: AgentRef | undefined) => React.ReactNode,
  ) => React.ReactNode;
}

// Set by `frosted-ui/agent`'s `AgentProvider`. Without it, components render as if the agent
// code didn't exist: their props reach base-ui untouched. It must be there from the first
// render, or not at all, since it decides which hooks run.
const AgentAdapterContext = React.createContext<AgentAdapter | null>(null);

// A popup already lists its trigger, and a date picker its fields, so what renders as part of
// another component isn't listed again: inside it, components render as without an agent.
const AgentHidden = React.createContext(false);

// Like the adapter, being hidden never changes for a mounted component, so the hooks stay stable.
function useAgentAdapter() {
  const adapter = React.useContext(AgentAdapterContext);
  return React.useContext(AgentHidden) ? null : adapter;
}

const useAgentEnabled = () => useAgentAdapter() !== null;

type MaybeRef<T> = React.Ref<T> | undefined;

function assignRef<T>(ref: React.Ref<T>, value: T | null) {
  if (typeof ref === 'function') return ref(value);
  if (ref) (ref as React.RefObject<T | null>).current = value;
}

const mergedRefs = new WeakMap<object, WeakMap<object, React.RefCallback<unknown>>>();

// The same pair of refs gets the same callback, so React doesn't detach and reattach both on
// every render. The agent's ref takes any element.
function mergeRefs<T>(agentRef: AgentRef | undefined, ref: MaybeRef<T>): MaybeRef<T> {
  const a = agentRef as MaybeRef<T>;
  const b = ref;
  if (!a) return b;
  if (!b) return a;
  let byB = mergedRefs.get(a);
  if (!byB) mergedRefs.set(a, (byB = new WeakMap()));
  let merged = byB.get(b) as React.RefCallback<T> | undefined;
  if (!merged) {
    merged = (value) => {
      const cleanups = [assignRef(a, value), assignRef(b, value)];
      return () => {
        [a, b].forEach((ref, index) => {
          const cleanup = cleanups[index];
          if (typeof cleanup === 'function') cleanup();
          else assignRef(ref, null);
        });
      };
    };
    byB.set(b, merged as React.RefCallback<unknown>);
  }
  return merged;
}

const useNoHandle = (): AgentHandle | undefined => undefined;

type OpenOptions = { open?: boolean; onOpenChange?: (...args: never[]) => unknown };

function useAgentHandle(kind: AgentKind, options: object): AgentHandle | undefined {
  const adapter = useAgentAdapter();
  const useHandle = adapter?.useHandle ?? useNoHandle;
  const { open, onOpenChange } = options as OpenOptions;
  const opening = React.useRef(false);
  const handle = useHandle(
    kind,
    adapter && onOpenChange
      ? {
          ...options,
          onOpenChange: (...args: never[]) => {
            opening.current = true;
            try {
              return onOpenChange(...args);
            } finally {
              opening.current = false;
            }
          },
        }
      : options,
  );
  const [wasOpen, setWasOpen] = React.useState(open);
  const [byAgent, setByAgent] = React.useState(false);
  if (handle && open !== wasOpen) {
    setWasOpen(open);
    if (open) setByAgent(opening.current);
  }
  useIsomorphicLayoutEffect(() => {
    if (!handle) return;
    const store = openedStoreOf(handle);
    store.byAgent = byAgent;
    store.listeners.forEach((listener) => listener());
  }, [handle, byAgent]);
  return handle;
}

// Whether the agent opened each handle's popup, rather than a person or the app.
const openedByAgent = new WeakMap<AgentHandle, { byAgent: boolean; listeners: Set<() => void> }>();

function openedStoreOf(handle: AgentHandle) {
  let store = openedByAgent.get(handle);
  if (!store) openedByAgent.set(handle, (store = { byAgent: false, listeners: new Set() }));
  return store;
}

// A list the agent opens, often only to read its options, leaves focus where the person has it
// when it closes, as the date pickers' popups do.
function useOpenedByAgent(kind: AgentKind) {
  const handle = useAgentScope(kind);
  const subscribe = React.useCallback(
    (listener: () => void) => {
      if (!handle) return noop;
      const { listeners } = openedStoreOf(handle);
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    [handle],
  );
  const read = () => (handle ? openedStoreOf(handle).byAgent : false);
  return React.useSyncExternalStore(subscribe, read, () => false);
}

function HiddenFromAgent({ children }: { children: React.ReactNode }) {
  return <AgentHidden.Provider value>{children}</AgentHidden.Provider>;
}

interface AgentPartProps {
  handle: AgentHandle | undefined;
  slot: string;
  // What the bridge reads from the part, like an item's `id`, `value` and `disabled`.
  props?: object;
  // A context menu's trigger is an area, like a row, whose fields the agent still needs.
  area?: boolean;
  children: AgentRender;
}

const noProps = {};

type Binding = { ref: AgentRef; setAgentRef: (agentRef: AgentRef | undefined) => void };

// The element's ref stays the same while parts come and go, as a detached trigger's does when
// its root mounts later, and binds whichever part is current to the element.
function createBinding(): Binding {
  let el: HTMLElement | null = null;
  let agentRef: AgentRef | undefined;
  let unbind: (() => void) | undefined;
  const sync = () => {
    unbind?.();
    unbind = undefined;
    if (!el || !agentRef) return;
    const bound = agentRef;
    const cleanup = bound(el);
    unbind = typeof cleanup === 'function' ? cleanup : () => bound(null);
  };
  return {
    ref: (next) => {
      if (next === el) return;
      el = next;
      sync();
    },
    setAgentRef: (next) => {
      if (next === agentRef) return;
      agentRef = next;
      sync();
    },
  };
}

// Binds one slot of an invisible ui-sdk primitive to an element base-ui already renders,
// so the ui-sdk agent bridge can list it and call its actions. Only the ref reaches the
// element: the primitive's own attributes would fight base-ui's.
function AgentPart(props: AgentPartProps) {
  const adapter = React.useContext(AgentAdapterContext);
  return adapter ? <BoundAgentPart {...props} adapter={adapter} /> : props.children(undefined);
}

// The element renders beside the part, not inside it, so whether there is a part to bind to
// never changes the tree around the element, and it keeps its state and focus.
function BoundAgentPart({
  adapter,
  handle,
  slot,
  props = noProps,
  area = false,
  children,
}: AgentPartProps & { adapter: AgentAdapter }) {
  const [binding] = React.useState(createBinding);
  const element = children(binding.ref);
  return (
    <>
      {handle && <PartBinding adapter={adapter} handle={handle} slot={slot} props={props} binding={binding} />}
      {slot === 'trigger' && !area ? <HiddenFromAgent>{element}</HiddenFromAgent> : element}
    </>
  );
}

function PartBinding(props: {
  adapter: AgentAdapter;
  handle: AgentHandle;
  slot: string;
  props: object;
  binding: Binding;
}) {
  const { binding } = props;
  let agentRef: AgentRef | undefined;
  const part = props.adapter.usePart(props.handle, props.slot, props.props, (ref) => {
    agentRef = ref;
    return null;
  });
  useIsomorphicLayoutEffect(() => {
    binding.setAgentRef(agentRef);
    return () => binding.setAgentRef(undefined);
  }, [binding, agentRef]);
  return part;
}

// The parts of a component, like a tab list and its tabs, bind to the nearest component of
// their kind, so a dialog's title still finds its dialog from inside a tab panel.
type AgentScopes = Partial<Record<AgentKind, AgentHandle>>;
const AgentScope = React.createContext<AgentScopes>({});

function AgentScopeProvider({
  kind,
  handle,
  children,
}: {
  kind: AgentKind;
  handle: AgentHandle | undefined;
  children: React.ReactNode;
}) {
  const parent = React.useContext(AgentScope);
  const scopes = React.useMemo(() => ({ ...parent, [kind]: handle }), [parent, kind, handle]);
  return <AgentScope.Provider value={scopes}>{children}</AgentScope.Provider>;
}

const useAgentScope = (kind: AgentKind): AgentHandle | undefined => React.useContext(AgentScope)[kind];

function AgentSlot({ kind, slot, children }: { kind: AgentKind; slot: string; children: AgentRender }) {
  return (
    <AgentPart handle={useAgentScope(kind)} slot={slot}>
      {children}
    </AgentPart>
  );
}

interface AgentGroupProps {
  kind: AgentKind;
  options?: object;
  children: React.ReactNode;
}

// A component whose parts render apart, like tabs: its list binds as the root through
// `AgentRoot`, and its tabs as items through `AgentItem`.
function AgentGroup(props: AgentGroupProps) {
  return useAgentEnabled() ? <BoundAgentGroup {...props} /> : props.children;
}

function BoundAgentGroup({ kind, options = noProps, children }: AgentGroupProps) {
  const handle = useAgentHandle(kind, options);
  return (
    <AgentScopeProvider kind={kind} handle={handle}>
      {children}
    </AgentScopeProvider>
  );
}

function AgentRoot({ kind, children }: { kind: AgentKind; children: AgentRender }) {
  return (
    <AgentSlot kind={kind} slot="root">
      {children}
    </AgentSlot>
  );
}

interface AgentShadowProps {
  primitive: AgentKind;
  options?: object;
  children: AgentRender;
}

// A component the agent reads from what base-ui renders, bound to one element. Its items bind
// through `AgentItem`.
function AgentShadow({ primitive, options, children }: AgentShadowProps) {
  if (!useAgentEnabled()) return children(undefined);
  return (
    <AgentGroup kind={primitive} options={options}>
      <AgentRoot kind={primitive}>{children}</AgentRoot>
    </AgentGroup>
  );
}

interface AgentItemProps {
  group: AgentKind;
  value: unknown;
  disabled?: boolean;
  children: AgentRender;
}

// One item of the nearest `group`, like a radio of a radio group. The agent picks it by the
// text it renders and hands back `value` as it was given.
function AgentItem(props: AgentItemProps) {
  return React.useContext(AgentAdapterContext) ? <BoundAgentItem {...props} /> : props.children(undefined);
}

function BoundAgentItem({ group, value, disabled, children }: AgentItemProps) {
  const handle = useAgentScope(group);
  const bound = handle && value !== undefined ? handle : undefined;
  const props = React.useMemo(
    () => (bound ? { id: agentKey(value), value, disabled } : noProps),
    [bound, value, disabled],
  );
  return (
    <AgentPart handle={bound} slot="item" props={props}>
      {children}
    </AgentPart>
  );
}

const noop = () => undefined;

type CancelableDetails = { cancel?: () => void; canceled?: boolean };

const madeByAgent = new WeakSet<object>();

// A change the agent makes reaches the app's handler shaped like base-ui's own details, so the
// handler can read and cancel it the same way. Canceling it cancels it for ui-sdk too.
function agentDetails(details: CancelableDetails | undefined) {
  let canceled = false;
  const made = {
    reason: 'none' as const,
    event: new Event('agent'),
    trigger: undefined,
    cancel: () => {
      canceled = true;
      details?.cancel?.();
    },
    allowPropagation: noop,
    get isCanceled() {
      return canceled;
    },
    isPropagationAllowed: false,
    source: 'agent' as const,
  };
  madeByAgent.add(made);
  return made;
}

const isCanceled = (details: unknown) =>
  !!details &&
  typeof details === 'object' &&
  ((details as { isCanceled?: boolean }).isCanceled === true || (details as CancelableDetails).canceled === true);

// For values the agent sets itself, like a select's or a popup's open state: with an agent,
// the component keeps its value here too, so the agent's change reaches base-ui as a controlled
// prop. Without one, the props pass through as they came. The agent's change renders before its
// call returns, as a person's click does before the next frame: a list the agent opens only to
// read its options closes again before it paints, and before base-ui moves focus or scrolls to it.
function useMirror<V, A extends unknown[]>(
  valueProp: V | undefined,
  defaultValue: V | undefined,
  onChange: ((value: V, ...rest: A) => void) | undefined,
  fallback: V,
) {
  const enabled = useAgentEnabled();
  const [uncontrolled, setUncontrolled] = React.useState<V>(defaultValue !== undefined ? defaultValue : fallback);
  if (!enabled) {
    const initial = valueProp !== undefined ? valueProp : defaultValue !== undefined ? defaultValue : fallback;
    return { value: valueProp, defaultValue, onChange, current: initial };
  }
  const current = valueProp !== undefined ? valueProp : uncontrolled;
  const apply = (next: V, rest: A) => {
    onChange?.(next, ...rest);
    if (valueProp === undefined && !isCanceled(rest[0])) setUncontrolled(next);
  };
  const handleChange = (next: V, ...rest: A) => {
    const details = rest[0];
    if (details && typeof details === 'object' && madeByAgent.has(details)) flushSync(() => apply(next, rest));
    else apply(next, rest);
  };
  return { value: current as V | undefined, defaultValue: undefined, onChange: handleChange, current };
}

interface AgentOpenProps<A extends unknown[]> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, ...rest: A) => void;
  // Base-ui's handle for triggers that render outside the root.
  handle?: object;
}

// A popup's open state. Render its parts inside `AgentScopeProvider` with the returned handle.
// The agent opens it with its trigger, as a person does, so base-ui knows the trigger: it hands
// the content the trigger's payload and returns focus to it on close.
function useAgentOpen<A extends unknown[]>(primitive: AgentKind, props: AgentOpenProps<A>) {
  const mirror = useMirror(props.open, props.defaultOpen, props.onOpenChange, false);
  const own = React.useRef<AgentHandle | undefined>(undefined);
  const handle = useAgentHandle(primitive, {
    open: mirror.current,
    onOpenChange: (next: boolean, details: CancelableDetails) => {
      if (next && own.current && openWithTrigger(primitive, own.current)) return;
      mirror.onChange?.(next, ...([agentDetails(details)] as unknown as A));
    },
  });
  useIsomorphicLayoutEffect(() => {
    own.current = handle;
  }, [handle]);
  useShareAgentHandle(props.handle, handle);
  return { open: mirror.value, defaultOpen: mirror.defaultValue, onOpenChange: mirror.onChange, handle };
}

type TriggerEntry = {
  el: HTMLElement | null;
  area: boolean;
  detached: boolean;
  // Binds the trigger as a button of its own, when it needs one.
  button: Binding;
  ref: React.RefCallback<HTMLElement>;
};
type Triggers = { entries: Set<TriggerEntry>; listeners: Set<() => void> };

// The triggers bound to each popup, by the popup's handle.
const triggersByHandle = new WeakMap<AgentHandle, Triggers>();

function triggersOf(handle: AgentHandle) {
  let triggers = triggersByHandle.get(handle);
  if (!triggers) triggersByHandle.set(handle, (triggers = { entries: new Set(), listeners: new Set() }));
  return triggers;
}

function createTriggerEntry(area: boolean, detached: boolean): TriggerEntry {
  const button = createBinding();
  const entry: TriggerEntry = {
    el: null,
    area,
    detached,
    button,
    ref: (el) => {
      entry.el = el;
      button.ref(el);
    },
  };
  return entry;
}

const collapse = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim() ?? '';
const labelOf = (el: Element) => collapse(el.getAttribute('aria-label')) || collapse(el.textContent);

// The texts of the row a trigger sits in, without the trigger's own.
function rowTextsOf(el: Element) {
  const row = el.closest('tr, li, [role="row"], [role="listitem"]');
  if (!row) return [];
  const texts: string[] = [];
  const walker = row.ownerDocument.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = collapse(node.textContent);
    if (text && !el.contains(node)) texts.push(text);
  }
  return texts;
}

// Several triggers may open one popup, each with its own payload, so the agent has to say which.
function whichTrigger(kind: AgentKind, triggers: HTMLElement[]) {
  const labels = triggers.map(labelOf);
  const named = triggers.map((el, at) => {
    const row = rowTextsOf(el).join(' ').slice(0, 60);
    return row ? `"${labels[at]}" (${row})` : `"${labels[at]}"`;
  });
  const [row] = rowTextsOf(triggers[0]);
  const ref = new Set(labels).size < labels.length && row ? row : kind;
  const example = JSON.stringify({ ref, action: 'press', args: [labels[0]] });
  return new Error(
    `${kind} opens from ${triggers.length} buttons, so it can't tell which one to open from: ${named.join(', ')}. Press the one you mean, like ${example}.`,
  );
}

// Opens the popup with its trigger, and refuses when it has several. A context menu's area
// doesn't open on a click, and a popup without a trigger opens as the app's own code opens it.
function openWithTrigger(kind: AgentKind, handle: AgentHandle) {
  const triggers = [...triggersOf(handle).entries].flatMap(({ el, area }) => (el?.isConnected && !area ? [el] : []));
  if (triggers.length > 1) throw whichTrigger(kind, triggers);
  triggers[0]?.click();
  return triggers.length > 0;
}

function useTriggerEntry(handle: AgentHandle | undefined, entry: TriggerEntry) {
  useIsomorphicLayoutEffect(() => {
    if (!handle) return;
    const { entries, listeners } = triggersOf(handle);
    entries.add(entry);
    listeners.forEach((listener) => listener());
    return () => {
      entries.delete(entry);
      listeners.forEach((listener) => listener());
    };
  }, [handle, entry]);
}

// Triggers outside the popup's root, like one per table row, are each a button of their own once
// there are several, so the agent finds each by its label or its row and presses it, as a person
// does. The popup still lists them all as its buttons.
function useOwnButton(handle: AgentHandle | undefined, entry: TriggerEntry) {
  const subscribe = React.useCallback(
    (listener: () => void) => {
      if (!handle) return noop;
      const { listeners } = triggersOf(handle);
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    [handle],
  );
  const read = () =>
    !!handle && entry.detached && [...triggersOf(handle).entries].filter((one) => one.detached).length > 1;
  return React.useSyncExternalStore(subscribe, read, () => false);
}

function TriggerButton({ adapter, binding }: { adapter: AgentAdapter; binding: Binding }) {
  const handle = adapter.useHandle(agentButton, noProps);
  return <PartBinding adapter={adapter} handle={handle} slot="root" props={noProps} binding={binding} />;
}

interface AgentTriggerProps {
  kind: AgentKind;
  // Base-ui's handle, when the trigger renders outside the popup's root.
  handle?: object;
  // A context menu's trigger is an area, like a row, whose fields the agent still needs.
  area?: boolean;
  children: AgentRender;
}

function AgentTrigger(props: AgentTriggerProps) {
  const adapter = React.useContext(AgentAdapterContext);
  return adapter ? <BoundAgentTrigger {...props} adapter={adapter} /> : props.children(undefined);
}

// A popup may have several triggers, so each is a part of its own.
function BoundAgentTrigger({
  adapter,
  kind,
  handle: key,
  area = false,
  children,
}: AgentTriggerProps & { adapter: AgentAdapter }) {
  const scoped = useAgentScope(kind);
  const shared = useSharedAgentHandle(key);
  const handle = key ? shared : scoped;
  const id = React.useId();
  const props = React.useMemo(() => ({ id }), [id]);
  const [entry] = React.useState(() => createTriggerEntry(area, !!key));
  useTriggerEntry(handle, entry);
  const ownButton = useOwnButton(handle, entry);
  return (
    <>
      {ownButton && <TriggerButton adapter={adapter} binding={entry.button} />}
      <AgentPart handle={handle} slot="trigger" props={props} area={area}>
        {(agentRef) => children(mergeRefs(agentRef, entry.ref) as AgentRef)}
      </AgentPart>
    </>
  );
}

// Triggers that render apart from their root find the root's agent handle by base-ui's handle.
const detached = new WeakMap<object, { handle: AgentHandle | undefined; listeners: Set<() => void> }>();

function detachedEntry(key: object) {
  let entry = detached.get(key);
  if (!entry) detached.set(key, (entry = { handle: undefined, listeners: new Set() }));
  return entry;
}

function useShareAgentHandle(key: object | undefined, handle: AgentHandle | undefined) {
  useIsomorphicLayoutEffect(() => {
    if (!key || !handle) return;
    const entry = detachedEntry(key);
    entry.handle = handle;
    entry.listeners.forEach((listener) => listener());
    return () => {
      if (entry.handle !== handle) return;
      entry.handle = undefined;
      entry.listeners.forEach((listener) => listener());
    };
  }, [key, handle]);
}

const noSubscribe = () => noop;
const noHandle = () => undefined;

function useSharedAgentHandle(key: object | undefined): AgentHandle | undefined {
  const subscribe = React.useCallback(
    (listener: () => void) => {
      if (!key) return noop;
      const { listeners } = detachedEntry(key);
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    [key],
  );
  const read = React.useCallback(() => (key ? detached.get(key)?.handle : undefined), [key]);
  return React.useSyncExternalStore(key ? subscribe : noSubscribe, key ? read : noHandle, noHandle);
}

export {
  agentDetails,
  AgentAdapterContext,
  AgentGroup,
  AgentItem,
  agentKey,
  AgentPart,
  AgentRoot,
  AgentScopeProvider,
  AgentShadow,
  AgentSlot,
  AgentTrigger,
  HiddenFromAgent,
  mergeRefs,
  openWithTrigger,
  useAgentEnabled,
  useAgentHandle,
  useAgentOpen,
  useAgentScope,
  useMirror,
  useOpenedByAgent,
};
export type { AgentAdapter, AgentHandle, AgentRef, AgentRender };
