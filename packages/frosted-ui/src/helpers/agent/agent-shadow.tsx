'use client';

import * as React from 'react';

import { useIsomorphicLayoutEffect } from '../use-isomorphic-layout-effect';
import { agentKey } from './items';
import type { AgentKind } from './kinds';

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

function useAgentHandle(kind: AgentKind, options: object): AgentHandle | undefined {
  const useHandle = useAgentAdapter()?.useHandle ?? useNoHandle;
  return useHandle(kind, options);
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

// A change the agent makes reaches the app's handler shaped like base-ui's own details, so the
// handler can read and cancel it the same way. Canceling it cancels it for ui-sdk too.
function agentDetails(details: CancelableDetails | undefined) {
  let canceled = false;
  return {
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
}

const isCanceled = (details: unknown) =>
  !!details &&
  typeof details === 'object' &&
  ((details as { isCanceled?: boolean }).isCanceled === true || (details as CancelableDetails).canceled === true);

// For values the agent sets itself, like a select's or a popup's open state: with an agent,
// the component keeps its value here too, so the agent's change reaches base-ui as a controlled
// prop. Without one, the props pass through as they came.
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
  const handleChange = (next: V, ...rest: A) => {
    onChange?.(next, ...rest);
    if (valueProp === undefined && !isCanceled(rest[0])) setUncontrolled(next);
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
function useAgentOpen<A extends unknown[]>(primitive: AgentKind, props: AgentOpenProps<A>) {
  const mirror = useMirror(props.open, props.defaultOpen, props.onOpenChange, false);
  const handle = useAgentHandle(primitive, {
    open: mirror.current,
    onOpenChange: (next: boolean, details: CancelableDetails) =>
      mirror.onChange?.(next, ...([agentDetails(details)] as unknown as A)),
  });
  useShareAgentHandle(props.handle, handle);
  return { open: mirror.value, defaultOpen: mirror.defaultValue, onOpenChange: mirror.onChange, handle };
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
  return React.useContext(AgentAdapterContext) ? <BoundAgentTrigger {...props} /> : props.children(undefined);
}

// A popup may have several triggers, so each is a part of its own.
function BoundAgentTrigger({ kind, handle, area, children }: AgentTriggerProps) {
  const scoped = useAgentScope(kind);
  const shared = useSharedAgentHandle(handle);
  const id = React.useId();
  const props = React.useMemo(() => ({ id }), [id]);
  return (
    <AgentPart handle={handle ? shared : scoped} slot="trigger" props={props} area={area}>
      {children}
    </AgentPart>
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
  useAgentEnabled,
  useAgentHandle,
  useAgentOpen,
  useAgentScope,
  useMirror,
};
export type { AgentAdapter, AgentHandle, AgentRef, AgentRender };
