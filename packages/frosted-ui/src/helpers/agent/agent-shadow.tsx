'use client';

import * as React from 'react';

import type { AgentKind } from './kinds';

// An opaque ui-sdk primitive handle. Only `frosted-ui/agent` knows its shape.
type AgentHandle = { readonly agentHandle: true };
type AgentRender = (ref: React.Ref<HTMLElement> | undefined) => React.ReactElement;

interface AgentAdapter {
  useHandle: (kind: AgentKind, options: object) => AgentHandle;
  usePart: (handle: AgentHandle, slot: string, render: AgentRender) => React.ReactElement | null;
}

// Set by `frosted-ui/agent`'s `AgentProvider`. Without it, components render as if the agent
// code didn't exist: their props reach base-ui untouched. It must be there from the first
// render, or not at all, since it decides which hooks run.
const AgentAdapterContext = React.createContext<AgentAdapter | null>(null);

const useAgentEnabled = () => React.useContext(AgentAdapterContext) !== null;

function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>): React.RefCallback<T> {
  return (value) => {
    const cleanups = refs.map((ref) => {
      if (typeof ref === 'function') return ref(value);
      if (ref) (ref as React.RefObject<T | null>).current = value;
      return undefined;
    });
    return () => {
      cleanups.forEach((cleanup, index) => {
        if (typeof cleanup === 'function') cleanup();
        else {
          const ref = refs[index];
          if (typeof ref === 'function') ref(null);
          else if (ref) (ref as React.RefObject<T | null>).current = null;
        }
      });
    };
  };
}

const useNoHandle = (): AgentHandle | undefined => undefined;

function useAgentHandle(kind: AgentKind, options: object): AgentHandle | undefined {
  const adapter = React.useContext(AgentAdapterContext);
  const useHandle = adapter?.useHandle ?? useNoHandle;
  return useHandle(kind, options);
}

interface AgentPartProps {
  handle: AgentHandle | undefined;
  slot: string;
  // A context menu's trigger is an area, like a row, whose fields the agent still needs.
  area?: boolean;
  children: AgentRender;
}

// Binds one slot of an invisible ui-sdk primitive to an element base-ui already renders,
// so the ui-sdk agent bridge can list it and call its actions. Only the ref reaches the
// element: the primitive's own attributes would fight base-ui's.
function AgentPart({ handle, slot, area = false, children }: AgentPartProps) {
  if (!handle) return children(undefined);
  const part = (
    <BoundAgentPart handle={handle} slot={slot}>
      {children}
    </BoundAgentPart>
  );
  return slot === 'trigger' && !area ? <HiddenFromAgent>{part}</HiddenFromAgent> : part;
}

// A popup already lists its trigger, and a combobox its input, so what renders as one isn't
// listed again.
const AgentHidden = React.createContext(false);

function HiddenFromAgent({ children }: { children: React.ReactNode }) {
  return <AgentHidden.Provider value>{children}</AgentHidden.Provider>;
}

function BoundAgentPart({ handle, slot, children }: AgentPartProps & { handle: AgentHandle }) {
  const adapter = React.useContext(AgentAdapterContext);
  if (!adapter) return children(undefined);
  return <AdapterPart adapter={adapter} handle={handle} slot={slot} render={children} />;
}

function AdapterPart(props: { adapter: AgentAdapter; handle: AgentHandle; slot: string; render: AgentRender }) {
  return props.adapter.usePart(props.handle, props.slot, props.render);
}

interface AgentShadowProps {
  primitive: AgentKind;
  options: object;
  children: AgentRender;
}

function AgentShadow(props: AgentShadowProps) {
  const hidden = React.useContext(AgentHidden);
  const enabled = useAgentEnabled();
  return hidden || !enabled ? props.children(undefined) : <BoundAgentShadow {...props} />;
}

function BoundAgentShadow({ primitive, options, children }: AgentShadowProps) {
  const handle = useAgentHandle(primitive, options);
  return (
    <AgentPart handle={handle} slot="root">
      {children}
    </AgentPart>
  );
}

// The agent names values with strings, so other values travel as JSON.
const agentKey = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value));

type RegisterItem = (value: unknown, label: string) => () => void;

// Tabs and sections tell the agent what they hold from the triggers that render.
function useAgentItems() {
  const enabled = useAgentEnabled();
  const [entries, setEntries] = React.useState<Map<string, { raw: unknown; label: string }>>(() => new Map());
  const register = React.useCallback<RegisterItem>((raw, label) => {
    const key = agentKey(raw);
    setEntries((current) => {
      if (current.get(key)?.label === label) return current;
      return new Map(current).set(key, { raw, label });
    });
    return () =>
      setEntries((current) => {
        const next = new Map(current);
        next.delete(key);
        return next;
      });
  }, []);
  const items = React.useMemo(() => [...entries].map(([value, { label }]) => ({ value, label })), [entries]);
  const rawOf = (key: string) => {
    const entry = entries.get(key);
    return entry ? entry.raw : key;
  };
  return { items, register: enabled ? register : undefined, rawOf };
}

function useRegisterAgentItem(register: RegisterItem | undefined, value: unknown, label: React.ReactNode) {
  const ref = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!register || value === undefined || !el) return;
    // Icon-only items have no text, so their accessible name stands in.
    const named = el.matches('[aria-label]') ? el : el.querySelector('[aria-label]');
    const text = el.textContent?.trim() || named?.getAttribute('aria-label') || el.getAttribute('title') || '';
    return register(value, text || agentKey(value));
  }, [register, value, label]);
  return ref;
}

// With an agent, components keep their value here too, so the agent's change reaches base-ui
// as a controlled prop. Without one, the props pass through as they came.
function useMirror<V, D>(
  valueProp: V | undefined,
  defaultValue: V | undefined,
  onChange: ((value: V, details: D) => void) | undefined,
  fallback: V,
) {
  const enabled = useAgentEnabled();
  const [uncontrolled, setUncontrolled] = React.useState<V>(defaultValue !== undefined ? defaultValue : fallback);
  const current = valueProp !== undefined ? valueProp : uncontrolled;
  const handleChange = (next: V, details: D) => {
    onChange?.(next, details);
    if (valueProp === undefined) setUncontrolled(next);
  };
  if (!enabled) {
    const initial = valueProp !== undefined ? valueProp : defaultValue !== undefined ? defaultValue : fallback;
    return { value: valueProp, defaultValue, onChange, current: initial };
  }
  return { value: current as V | undefined, defaultValue: undefined, onChange: handleChange, current };
}

type Details = unknown;

function useAgentOpen<D = Details>(
  primitive: AgentKind,
  props: { open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean, details: D) => void },
) {
  const mirror = useMirror(props.open, props.defaultOpen, props.onOpenChange, false);
  const handle = useAgentHandle(primitive, {
    open: mirror.current,
    onOpenChange: (next: boolean, details: unknown) => mirror.onChange?.(next, details as D),
  });
  return { open: mirror.value, defaultOpen: mirror.defaultValue, onOpenChange: mirror.onChange, handle };
}

function useAgentChecked<D = Details>(
  primitive: AgentKind,
  props: { checked?: boolean; defaultChecked?: boolean; onCheckedChange?: (checked: boolean, details: D) => void },
) {
  const mirror = useMirror(props.checked, props.defaultChecked, props.onCheckedChange, false);
  const handle = useAgentHandle(primitive, {
    checked: mirror.current,
    onCheckedChange: (next: boolean, details: unknown) => mirror.onChange?.(next, details as D),
  });
  return { checked: mirror.value, defaultChecked: mirror.defaultValue, onCheckedChange: mirror.onChange, handle };
}

function useAgentPressed<D = Details>(
  primitive: AgentKind,
  props: { pressed?: boolean; defaultPressed?: boolean; onPressedChange?: (pressed: boolean, details: D) => void },
) {
  const mirror = useMirror(props.pressed, props.defaultPressed, props.onPressedChange, false);
  const handle = useAgentHandle(primitive, {
    pressed: mirror.current,
    onPressedChange: (next: boolean, details: unknown) => mirror.onChange?.(next, details as D),
  });
  return { pressed: mirror.value, defaultPressed: mirror.defaultValue, onPressedChange: mirror.onChange, handle };
}

// One value picked from items the component's own children render, like radios or tabs.
function useAgentChoice<V, D>(
  primitive: AgentKind,
  props: { value?: V; defaultValue?: V; onValueChange?: (value: V, details: D) => void },
  fallback: V,
) {
  const mirror = useMirror(props.value, props.defaultValue, props.onValueChange, fallback);
  const items = useAgentItems();
  const handle = useAgentHandle(primitive, {
    value: mirror.current == null ? null : agentKey(mirror.current),
    items: items.items,
    onValueChange: (key: string | null, details: unknown) =>
      mirror.onChange?.((key === null ? null : items.rawOf(key)) as V, details as D),
  });
  return {
    value: mirror.value,
    defaultValue: mirror.defaultValue,
    onValueChange: mirror.onChange,
    handle,
    register: items.register,
  };
}

// Several values picked from items the component's own children render, like toggle groups.
function useAgentMany<V, D>(
  primitive: AgentKind,
  props: { value?: V[]; defaultValue?: V[]; onValueChange?: (value: V[], details: D) => void },
  multiple: boolean,
) {
  const mirror = useMirror<V[], D>(props.value, props.defaultValue, props.onValueChange, []);
  const items = useAgentItems();
  const handle = useAgentHandle(primitive, {
    value: mirror.current.map(agentKey),
    multiple,
    items: items.items,
    onValueChange: (keys: string[], details: unknown) => mirror.onChange?.(keys.map(items.rawOf) as V[], details as D),
  });
  return {
    value: mirror.value,
    defaultValue: mirror.defaultValue,
    onValueChange: mirror.onChange,
    handle,
    register: items.register,
  };
}

export {
  AgentAdapterContext,
  agentKey,
  AgentPart,
  AgentShadow,
  HiddenFromAgent,
  mergeRefs,
  useAgentChecked,
  useAgentChoice,
  useAgentEnabled,
  useAgentHandle,
  useAgentItems,
  useAgentMany,
  useAgentOpen,
  useAgentPressed,
  useMirror,
  useRegisterAgentItem,
};
export type { AgentAdapter, AgentHandle, AgentRender, RegisterItem };
