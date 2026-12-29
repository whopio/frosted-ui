'use client';

import * as React from 'react';

import { agentDetails, agentKey, useAgentHandle, useMirror } from './agent-shadow';
import { toAgentItems } from './items';
import type { AgentKind } from './kinds';

/* eslint-disable @typescript-eslint/no-explicit-any -- base-ui's handlers are generic over the value */
interface ListboxProps {
  value?: unknown;
  defaultValue?: unknown;
  onValueChange?: (value: any, details: any) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, details: any) => void;
  items?: unknown;
  itemToStringLabel?: (value: any) => string;
  multiple?: boolean;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

type PickedDetails = { picked?: unknown; cancel?: () => void; canceled?: boolean };

// A select's or a combobox's value and open state, kept here too when an agent is around, so
// what the agent picks reaches base-ui as controlled props. The app's handlers get the values
// it gave base-ui, not the agent's string keys.
function useAgentListbox(kind: AgentKind, props: ListboxProps, { itemIsValue = false } = {}) {
  const multiple = !!props.multiple;
  const value = useMirror(props.value, props.defaultValue, props.onValueChange, multiple ? [] : null);
  const open = useMirror(props.open, props.defaultOpen, props.onOpenChange, false);
  const items = React.useMemo(
    () => toAgentItems(props.items, { itemToStringLabel: props.itemToStringLabel, itemIsValue }),
    [props.items, props.itemToStringLabel, itemIsValue],
  );
  const current = value.current;
  const keys = multiple
    ? (Array.isArray(current) ? current : []).map(agentKey)
    : current == null
      ? null
      : agentKey(current);
  const handle = useAgentHandle(kind, {
    value: keys,
    items,
    multiple,
    open: open.current,
    onValueChange: (_keys: unknown, details: PickedDetails) => value.onChange?.(details.picked, agentDetails(details)),
    onOpenChange: (next: boolean, details: PickedDetails) => open.onChange?.(next, agentDetails(details)),
  });
  return {
    handle,
    value: value.value,
    defaultValue: value.defaultValue,
    onValueChange: value.onChange,
    open: open.value,
    defaultOpen: open.defaultValue,
    onOpenChange: open.onChange,
  };
}

export { useAgentListbox };
