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
  children: (ref: React.Ref<HTMLElement> | undefined) => React.ReactElement;
}

// Binds one slot of an invisible ui-sdk primitive to an element base-ui already renders,
// so the ui-sdk agent bridge can list it and call its actions. Only the ref reaches the
// element: the primitive's own attributes would fight base-ui's.
function AgentPart({ handle, slot, children }: AgentPartProps) {
  if (!handle) return children(undefined);
  const part = (
    <BoundAgentPart handle={handle} slot={slot}>
      {children}
    </BoundAgentPart>
  );
  return slot === 'trigger' ? <InsideAgentTrigger.Provider value>{part}</InsideAgentTrigger.Provider> : part;
}

// A popup already lists its trigger, so what renders as one isn't listed again.
const InsideAgentTrigger = React.createContext(false);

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
  const insideTrigger = React.useContext(InsideAgentTrigger);
  return insideTrigger ? props.children(undefined) : <BoundAgentShadow {...props} />;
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
    if (!register || value === undefined || !ref.current) return;
    return register(value, ref.current.textContent?.trim() ?? '');
  }, [register, value, label]);
  return ref;
}

// Popups keep `open` here too, so the agent's change reaches base-ui as a controlled prop.
function useAgentOpen<D>(
  primitive: AnyPrimitive,
  props: { open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean, details: D) => void },
) {
  const { open: openProp, defaultOpen, onOpenChange } = props;
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false);
  const open = openProp ?? uncontrolledOpen;
  const handleOpenChange = (next: boolean, details: D) => {
    onOpenChange?.(next, details);
    if (openProp === undefined) setUncontrolledOpen(next);
  };
  const handle = useAgentHandle(primitive, {
    open,
    onOpenChange: (next: boolean, details: unknown) => handleOpenChange(next, details as D),
  });
  return { open, onOpenChange: handleOpenChange, handle };
}

function useAgentChecked<D>(
  primitive: AnyPrimitive,
  props: { checked?: boolean; defaultChecked?: boolean; onCheckedChange?: (checked: boolean, details: D) => void },
) {
  const { checked: checkedProp, defaultChecked, onCheckedChange } = props;
  const [uncontrolledChecked, setUncontrolledChecked] = React.useState(defaultChecked ?? false);
  const checked = checkedProp ?? uncontrolledChecked;
  const handleCheckedChange = (next: boolean, details: D) => {
    onCheckedChange?.(next, details);
    if (checkedProp === undefined) setUncontrolledChecked(next);
  };
  const handle = useAgentHandle(primitive, {
    checked,
    onCheckedChange: (next: boolean, details: unknown) => handleCheckedChange(next, details as D),
  });
  return { checked, onCheckedChange: handleCheckedChange, handle };
}

export {
  agentKey,
  AgentPart,
  AgentShadow,
  mergeRefs,
  useAgentChecked,
  useAgentHandle,
  useAgentItems,
  useAgentOpen,
  useRegisterAgentItem,
};
export type { RegisterItem };
