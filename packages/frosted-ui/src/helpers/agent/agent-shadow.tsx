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
  // Whether the change running now is the agent's, as when it presses a trigger.
  byAgent: () => boolean;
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

// A popup the agent opened, and where the person's focus was then, to leave it there.
type AgentSession = { before: HTMLElement | null };

function focusedNow(): HTMLElement | null {
  const active = typeof document === 'undefined' ? null : document.activeElement;
  return active instanceof HTMLElement && active !== active.ownerDocument.body ? active : null;
}

function useAgentHandle(kind: AgentKind, options: object): AgentHandle | undefined {
  const adapter = useAgentAdapter();
  const useHandle = adapter?.useHandle ?? useNoHandle;
  const { open, onOpenChange } = options as OpenOptions;
  const opening = React.useRef<AgentSession | undefined>(undefined);
  const handle = useHandle(
    kind,
    adapter && onOpenChange
      ? {
          ...options,
          onOpenChange: (...args: never[]) => {
            opening.current = { before: focusedNow() };
            try {
              return onOpenChange(...args);
            } finally {
              opening.current = undefined;
            }
          },
        }
      : options,
  );
  const [wasOpen, setWasOpen] = React.useState(open);
  const [session, setSession] = React.useState<AgentSession>();
  if (handle && open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession(opening.current);
  }
  useIsomorphicLayoutEffect(() => {
    if (!handle) return;
    const store = sessionStoreOf(handle);
    store.session = session;
    store.listeners.forEach((listener) => listener());
  }, [handle, session]);
  return handle;
}

// Each handle's popup the agent opened through its `setOpen`, as it opens a select's list.
const sessions = new WeakMap<AgentHandle, { session: AgentSession | undefined; listeners: Set<() => void> }>();

function sessionStoreOf(handle: AgentHandle) {
  let store = sessions.get(handle);
  if (!store) sessions.set(handle, (store = { session: undefined, listeners: new Set() }));
  return store;
}

const noSession = () => undefined;

function useStoredSession(kind: AgentKind) {
  const handle = useAgentScope(kind);
  const subscribe = React.useCallback(
    (listener: () => void) => {
      if (!handle) return noop;
      const { listeners } = sessionStoreOf(handle);
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    [handle],
  );
  const read = () => (handle ? sessionStoreOf(handle).session : undefined);
  return React.useSyncExternalStore(subscribe, read, noSession);
}

// The sessions of the popups a part renders in, by kind. A popup's root sets its own, so its
// content reads the one it opened in.
const AgentSessions = React.createContext<Partial<Record<AgentKind, AgentSession>>>({});

type FinalFocus =
  | boolean
  | React.RefObject<HTMLElement | null>
  | ((closeType: never) => boolean | HTMLElement | null | void)
  | undefined;

function resolveFinalFocus(finalFocus: FinalFocus, closeType: string) {
  if (typeof finalFocus === 'function') return finalFocus(closeType as never);
  if (finalFocus && typeof finalFocus === 'object') return finalFocus.current;
  return finalFocus ?? true;
}

const noFocus = { ref: undefined, props: undefined };

// A popup the agent opens doesn't take the person's focus, and on close hands focus back to
// where the person had it, unless the person went into the popup meanwhile: then it closes as
// it does for them. A modal one leaves the page focusable until the person goes into it, so
// their keystrokes still reach the field they're in. Bind `ref` to an element around the popup.
// A select's list takes focus however it opens, so `takesFocus` returns focus from inside it too.
function useAgentFocus(kind: AgentKind, finalFocus: FinalFocus, { takesFocus = false } = {}) {
  const scoped = React.useContext(AgentSessions);
  const stored = useStoredSession(kind);
  const session = kind in scoped ? scoped[kind] : stored;
  const adapter = useAgentAdapter();
  // `entered`: the person's focus went into the popup since the agent opened it. Focus base-ui
  // moves during an agent step, onto an item the agent presses, isn't theirs. The popup may be
  // gone from the page by the time base-ui asks where focus goes.
  const [popup] = React.useState(() => {
    const enter = () => void (made.entered ||= !adapter?.byAgent());
    const made = {
      el: null as HTMLElement | null,
      entered: false,
      ref: (el: HTMLElement | null) => {
        made.el?.removeEventListener('focusin', enter);
        el?.addEventListener('focusin', enter);
        if (el) made.entered = false;
        made.el = el;
      },
    };
    return made;
  });
  useIsomorphicLayoutEffect(() => {
    popup.entered = false;
  }, [popup, session]);
  if (!useAgentEnabled()) return noFocus;
  if (!session) return { ref: popup.ref, props: undefined };
  const returnFocus = (closeType: string) => {
    const { entered } = popup;
    popup.entered = false;
    const active = document.activeElement;
    if (active && active !== active.ownerDocument.body && !popup.el?.contains(active)) return false;
    if (entered && !takesFocus) return resolveFinalFocus(finalFocus, closeType);
    return session.before?.isConnected ? session.before : false;
  };
  return {
    ref: popup.ref,
    props: takesFocus ? { finalFocus: returnFocus } : { initialFocus: false, finalFocus: returnFocus },
  };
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

type PopupState = { open: boolean; session?: AgentSession; pending?: AgentSession };

// Whether a popup is open, and its session when the agent opened it. A popup the app controls
// opens when the app passes `open`, so the agent's request waits for it there, and lapses when
// the app doesn't take it.
function usePopupSession(open: boolean | undefined, defaultOpen: boolean | undefined) {
  const adapter = useAgentAdapter();
  const [state, setState] = React.useState<PopupState>(() => ({ open: open ?? defaultOpen ?? false }));
  const current = open ?? state.open;
  if (adapter && current !== state.open) setState({ open: current, session: current ? state.pending : state.session });
  useIsomorphicLayoutEffect(() => {
    if (state.pending) setState((was) => ({ ...was, pending: undefined }));
  }, [state.pending]);
  // What base-ui reported, after the app's handler had its say.
  const changed = (next: boolean, canceled: boolean) => {
    if (canceled) return;
    const session = next && adapter?.byAgent() ? { before: focusedNow() } : undefined;
    if (open !== undefined) {
      if (session) setState((was) => ({ ...was, pending: session }));
      return;
    }
    setState((was) => (was.open === next && !session ? was : { open: next, session: next ? session : was.session }));
  };
  const request = () => setState((was) => ({ ...was, pending: { before: focusedNow() } }));
  return { open: current, session: state.session, changed, request };
}

type PopupActions = { close: () => void };

interface AgentOpenProps<A extends unknown[], R extends PopupActions> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, ...rest: A) => void;
  actionsRef?: React.RefObject<R | null>;
  // Base-ui's handle for triggers that render outside the root.
  handle?: object;
}

// A popup's open state. Render its parts inside `AgentPopupScope` with what this returns, and
// pass base-ui the rest. The popup stays as the app made it, controlled or not, and the agent
// opens it with a trigger and closes it through base-ui, as a person does: base-ui knows the
// trigger, hands the content its payload, and runs its own close.
function useAgentOpen<A extends unknown[], R extends PopupActions>(primitive: AgentKind, props: AgentOpenProps<A, R>) {
  const enabled = useAgentEnabled();
  const popup = usePopupSession(props.open, props.defaultOpen);
  const ownActions = React.useRef<R | null>(null);
  const actionsRef = props.actionsRef ?? ownActions;
  const own = React.useRef<AgentHandle | undefined>(undefined);
  const agentCall = React.useRef<CancelableDetails | undefined>(undefined);
  const handle = useAgentHandle(primitive, {
    open: popup.open,
    onOpenChange: (next: boolean, details: CancelableDetails) => {
      if (next === popup.open) return;
      agentCall.current = details;
      try {
        if (!next) return flushSync(() => actionsRef.current?.close());
        let opened = false;
        flushSync(() => {
          opened = !!own.current && openWithTrigger(primitive, own.current);
        });
        if (opened) return;
        if (props.open === undefined) throw new Error(`${primitive} has no button on the page to open it from.`);
        popup.request();
        flushSync(() => props.onOpenChange?.(true, ...([agentDetails(details)] as unknown as A)));
      } finally {
        agentCall.current = undefined;
      }
    },
  });
  useIsomorphicLayoutEffect(() => {
    own.current = handle;
  }, [handle]);
  useShareAgentHandle(props.handle, handle);
  if (!enabled) {
    const { open, defaultOpen, onOpenChange } = props;
    return { open, defaultOpen, onOpenChange, actionsRef: props.actionsRef, handle, session: undefined };
  }
  const onOpenChange = (next: boolean, ...rest: A) => {
    props.onOpenChange?.(next, ...rest);
    const canceled = isCanceled(rest[0]);
    if (canceled) agentCall.current?.cancel?.();
    popup.changed(next, canceled);
  };
  return { open: props.open, defaultOpen: props.defaultOpen, onOpenChange, actionsRef, handle, session: popup.session };
}

type AgentPopup = { handle: AgentHandle | undefined; session: AgentSession | undefined };

// The scope of a popup's parts, with the session its content reads.
function AgentPopupScope({ kind, popup, children }: { kind: AgentKind; popup: AgentPopup; children: React.ReactNode }) {
  const parent = React.useContext(AgentSessions);
  const { session } = popup;
  const scoped = React.useMemo(() => ({ ...parent, [kind]: session }), [parent, kind, session]);
  return (
    <AgentScopeProvider kind={kind} handle={popup.handle}>
      <AgentSessions.Provider value={scoped}>{children}</AgentSessions.Provider>
    </AgentScopeProvider>
  );
}

type TriggerEntry = {
  el: HTMLElement | null;
  area: boolean;
  detached: boolean;
  withPayload: boolean;
  part: Binding;
  // Binds the trigger as a button of its own, when it needs one.
  button: Binding;
  ref: React.RefCallback<HTMLElement>;
};
// `detached` counts the entries outside the root, which decides whether each is its own button.
type Triggers = { entries: Set<TriggerEntry>; detached: number; listeners: Set<() => void> };

// The triggers bound to each popup, by the popup's handle.
const triggersByHandle = new WeakMap<AgentHandle, Triggers>();

function triggersOf(handle: AgentHandle) {
  let triggers = triggersByHandle.get(handle);
  if (!triggers) {
    triggersByHandle.set(handle, (triggers = { entries: new Set(), detached: 0, listeners: new Set() }));
  }
  return triggers;
}

// Base-ui takes a click with no pointer and `detail` 0, as `el.click()` makes, for a screen
// reader's, and moves focus into what it opens. The agent's click on a trigger, its own or
// ui-sdk's press, reaches the trigger as a person's click instead.
function asPersonClick(adapter: AgentAdapter, event: MouseEvent) {
  const el = event.currentTarget as HTMLElement;
  if (event.target !== el || event.isTrusted || event.detail !== 0 || !adapter.byAgent()) return;
  event.stopImmediatePropagation();
  event.preventDefault();
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
}

function createTriggerEntry(adapter: AgentAdapter, area: boolean, detached: boolean): TriggerEntry {
  const part = createBinding();
  const button = createBinding();
  const onClick = (event: MouseEvent) => asPersonClick(adapter, event);
  const entry: TriggerEntry = {
    el: null,
    area,
    detached,
    withPayload: false,
    part,
    button,
    ref: (el) => {
      if (!area) {
        entry.el?.removeEventListener('click', onClick, true);
        el?.addEventListener('click', onClick, true);
      }
      entry.el = el;
      part.ref(el);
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

const listed = 5;

type ShownTrigger = TriggerEntry & { el: HTMLElement };

// Several triggers may open one popup, each with its own payload, so the agent has to say which.
function whichTrigger(kind: AgentKind, triggers: ShownTrigger[], ownButtons: boolean) {
  const els = triggers.map((entry) => entry.el);
  const labels = els.map(labelOf);
  const named = els.slice(0, listed).map((el, at) => {
    const row = rowTextsOf(el).join(' ').slice(0, 60);
    return row ? `"${labels[at]}" (${row})` : `"${labels[at]}"`;
  });
  if (els.length > listed) named.push(`and ${els.length - listed} more`);
  const unique = new Set(labels).size === labels.length;
  const [row] = rowTextsOf(els[0]);
  const example = !ownButtons
    ? { ref: kind, action: 'press', args: [labels[0]] }
    : unique || !row
      ? { ref: labels[0], action: 'press' }
      : { ref: row, action: 'press', args: [labels[0]] };
  return new Error(
    `${kind} opens from ${els.length} buttons, so it can't tell which one to open from: ${named.join(', ')}. Press the one you mean, like ${JSON.stringify(example)}.`,
  );
}

// What a person can see and press: hidden, inert and unrendered triggers don't count.
function isShown(el: HTMLElement) {
  if (!el.isConnected || el.closest('[hidden], [inert]')) return false;
  if (typeof el.checkVisibility === 'function') return el.checkVisibility();
  const view = el.ownerDocument.defaultView;
  for (let at: Element | null = el; at; at = at.parentElement) {
    if (view?.getComputedStyle(at).display === 'none') return false;
  }
  return true;
}

const inDocumentOrder = (a: ShownTrigger, b: ShownTrigger) =>
  a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;

// Opens the popup with a trigger, as a person would. Triggers that hand the content a payload
// each open it differently, so with several the agent says which. Otherwise it takes the one in
// the root, or the first. A context menu opens from its area as a right click opens it. Returns
// false when the popup has nothing on the page to open it from.
function openWithTrigger(kind: AgentKind, handle: AgentHandle) {
  const triggers = triggersOf(handle);
  const shown = [...triggers.entries]
    .filter((entry): entry is ShownTrigger => !!entry.el && isShown(entry.el))
    .sort(inDocumentOrder);
  const buttons = shown.filter((entry) => !entry.area);
  if (buttons.length > 1 && buttons.some((entry) => entry.withPayload)) {
    throw whichTrigger(kind, buttons, triggers.detached > 1);
  }
  const button = buttons.find((entry) => !entry.detached) ?? buttons[0];
  if (button) {
    button.el.click();
    return true;
  }
  const area = shown[0]?.el;
  if (!area) return false;
  const rect = area.getBoundingClientRect();
  const at = {
    bubbles: true,
    cancelable: true,
    button: 2,
    clientX: rect.x + rect.width / 2,
    clientY: rect.y + rect.height / 2,
  };
  area.dispatchEvent(new MouseEvent('contextmenu', at));
  area.dispatchEvent(new MouseEvent('mouseup', at));
  return true;
}

function useTriggerEntry(handle: AgentHandle | undefined, entry: TriggerEntry) {
  useIsomorphicLayoutEffect(() => {
    if (!handle) return;
    const triggers = triggersOf(handle);
    const count = (by: number) => {
      if (!entry.detached) return;
      const had = triggers.detached > 1;
      triggers.detached += by;
      if (had !== triggers.detached > 1) triggers.listeners.forEach((listener) => listener());
    };
    triggers.entries.add(entry);
    count(1);
    return () => {
      triggers.entries.delete(entry);
      count(-1);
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
  const read = () => !!handle && entry.detached && triggersOf(handle).detached > 1;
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
  // Whether the trigger hands the content a payload, so opening from it differs from the others.
  withPayload?: boolean;
  // A context menu's trigger is an area, like a row, whose fields the agent still needs.
  area?: boolean;
  children: AgentRender;
}

function AgentTrigger(props: AgentTriggerProps) {
  const adapter = React.useContext(AgentAdapterContext);
  return adapter ? <BoundAgentTrigger {...props} adapter={adapter} /> : props.children(undefined);
}

// A popup may have several triggers, so each is a part of its own. The trigger renders beside
// its binding, with a ref that never changes, so it doesn't render again as triggers come and go.
function BoundAgentTrigger({
  adapter,
  kind,
  handle: key,
  withPayload = false,
  area = false,
  children,
}: AgentTriggerProps & { adapter: AgentAdapter }) {
  const [entry] = React.useState(() => createTriggerEntry(adapter, area, !!key));
  useIsomorphicLayoutEffect(() => {
    entry.withPayload = withPayload;
  }, [entry, withPayload]);
  const element = children(entry.ref);
  return (
    <>
      <TriggerBinding adapter={adapter} kind={kind} handleKey={key} entry={entry} />
      {area ? element : <HiddenFromAgent>{element}</HiddenFromAgent>}
    </>
  );
}

function TriggerBinding({
  adapter,
  kind,
  handleKey,
  entry,
}: {
  adapter: AgentAdapter;
  kind: AgentKind;
  handleKey: object | undefined;
  entry: TriggerEntry;
}) {
  const scoped = useAgentScope(kind);
  const shared = useSharedAgentHandle(handleKey);
  const handle = handleKey ? shared : scoped;
  const id = React.useId();
  const props = React.useMemo(() => ({ id }), [id]);
  useTriggerEntry(handle, entry);
  const ownButton = useOwnButton(handle, entry);
  return (
    <>
      {ownButton && <TriggerButton adapter={adapter} binding={entry.button} />}
      {handle && <PartBinding adapter={adapter} handle={handle} slot="trigger" props={props} binding={entry.part} />}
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
  AgentPopupScope,
  AgentRoot,
  AgentScopeProvider,
  AgentShadow,
  AgentSlot,
  AgentTrigger,
  HiddenFromAgent,
  mergeRefs,
  useAgentEnabled,
  useAgentFocus,
  useAgentHandle,
  useAgentOpen,
  useAgentScope,
  useMirror,
};
export type { AgentAdapter, AgentHandle, AgentRef, AgentRender };
