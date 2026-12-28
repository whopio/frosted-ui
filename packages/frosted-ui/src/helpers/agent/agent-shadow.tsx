'use client';

import { usePart, usePrimitive, type PrimitiveHandle } from '@ui-sdk/react/primitive';
import * as React from 'react';

type AnyPrimitive = Parameters<typeof usePrimitive>[0];
type AnyHandle = PrimitiveHandle<AnyPrimitive>;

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

function useAgentHandle<P extends AnyPrimitive>(primitive: P, options: Parameters<typeof usePrimitive<P>>[1]) {
  return usePrimitive(primitive, options) as unknown as AnyHandle;
}

interface AgentPartProps {
  handle: AnyHandle | undefined;
  slot: string;
  // A context menu's trigger is an area, like a row, whose fields the agent still needs.
  area?: boolean;
  children: (ref: React.Ref<HTMLElement> | undefined) => React.ReactElement;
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

function BoundAgentPart({ handle, slot, children }: AgentPartProps & { handle: AnyHandle }) {
  return usePart(
    handle,
    slot as never,
    {} as never,
    {
      render: (props: { ref?: React.Ref<HTMLElement> }) => children(props.ref),
    } as never,
  );
}

interface AgentShadowProps<P extends AnyPrimitive> {
  primitive: P;
  options: Parameters<typeof usePrimitive<P>>[1];
  children: (ref: React.Ref<HTMLElement> | undefined) => React.ReactElement;
}

function AgentShadow<P extends AnyPrimitive>(props: AgentShadowProps<P>) {
  const hidden = React.useContext(AgentHidden);
  return hidden ? props.children(undefined) : <BoundAgentShadow {...props} />;
}

function BoundAgentShadow<P extends AnyPrimitive>({ primitive, options, children }: AgentShadowProps<P>) {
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
  return { items, register, rawOf };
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

// Components keep their value here too, so the agent's change reaches base-ui as a controlled
// prop. Uncontrolled use still works: the mirror holds the value instead.
function useMirror<V, D>(
  valueProp: V | undefined,
  defaultValue: V | undefined,
  onChange: ((value: V, details: D) => void) | undefined,
  fallback: V,
) {
  const [uncontrolled, setUncontrolled] = React.useState<V>(defaultValue !== undefined ? defaultValue : fallback);
  const value = valueProp !== undefined ? valueProp : uncontrolled;
  const handleChange = (next: V, details: D) => {
    onChange?.(next, details);
    if (valueProp === undefined) setUncontrolled(next);
  };
  return [value, handleChange] as const;
}

function useAgentOpen<D>(
  primitive: AnyPrimitive,
  props: { open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean, details: D) => void },
) {
  const [open, onOpenChange] = useMirror(props.open, props.defaultOpen, props.onOpenChange, false);
  const handle = useAgentHandle(primitive, {
    open,
    onOpenChange: (next: boolean, details: unknown) => onOpenChange(next, details as D),
  });
  return { open, onOpenChange, handle };
}

function useAgentChecked<D>(
  primitive: AnyPrimitive,
  props: { checked?: boolean; defaultChecked?: boolean; onCheckedChange?: (checked: boolean, details: D) => void },
) {
  const [checked, onCheckedChange] = useMirror(props.checked, props.defaultChecked, props.onCheckedChange, false);
  const handle = useAgentHandle(primitive, {
    checked,
    onCheckedChange: (next: boolean, details: unknown) => onCheckedChange(next, details as D),
  });
  return { checked, onCheckedChange, handle };
}

function useAgentPressed<D>(
  primitive: AnyPrimitive,
  props: { pressed?: boolean; defaultPressed?: boolean; onPressedChange?: (pressed: boolean, details: D) => void },
) {
  const [pressed, onPressedChange] = useMirror(props.pressed, props.defaultPressed, props.onPressedChange, false);
  const handle = useAgentHandle(primitive, {
    pressed,
    onPressedChange: (next: boolean, details: unknown) => onPressedChange(next, details as D),
  });
  return { pressed, onPressedChange, handle };
}

// One value picked from items the component's own children render, like radios or tabs.
function useAgentChoice<V, D>(
  primitive: AnyPrimitive,
  props: { value?: V; defaultValue?: V; onValueChange?: (value: V, details: D) => void },
  fallback: V,
) {
  const [value, onValueChange] = useMirror(props.value, props.defaultValue, props.onValueChange, fallback);
  const items = useAgentItems();
  const handle = useAgentHandle(primitive, {
    value: value == null ? null : agentKey(value),
    items: items.items,
    onValueChange: (key: string | null, details: unknown) =>
      onValueChange((key === null ? null : items.rawOf(key)) as V, details as D),
  });
  return { value, onValueChange, handle, register: items.register };
}

// Several values picked from items the component's own children render, like toggle groups.
function useAgentMany<V, D>(
  primitive: AnyPrimitive,
  props: { value?: V[]; defaultValue?: V[]; onValueChange?: (value: V[], details: D) => void },
  multiple: boolean,
) {
  const [value, onValueChange] = useMirror<V[], D>(props.value, props.defaultValue, props.onValueChange, []);
  const items = useAgentItems();
  const handle = useAgentHandle(primitive, {
    value: value.map(agentKey),
    multiple,
    items: items.items,
    onValueChange: (keys: string[], details: unknown) => onValueChange(keys.map(items.rawOf) as V[], details as D),
  });
  return { value, onValueChange, handle, register: items.register };
}

export {
  agentKey,
  AgentPart,
  AgentShadow,
  HiddenFromAgent,
  mergeRefs,
  useAgentChecked,
  useAgentChoice,
  useAgentHandle,
  useAgentItems,
  useAgentMany,
  useAgentOpen,
  useAgentPressed,
  useMirror,
  useRegisterAgentItem,
};
export type { RegisterItem };
