import type * as React from 'react';

import type { AgentItem } from './primitives';

type AgentDataItem = AgentItem & { raw: unknown };

// base-ui's `items` is a flat list, a list of groups, or a value-to-label record.
function toAgentItems(items: unknown, itemToStringLabel?: (value: unknown) => string): AgentDataItem[] {
  if (!items) return [];
  const entries: Array<{ value: unknown; label?: React.ReactNode }> = Array.isArray(items)
    ? (items as Array<{ value: unknown; label?: React.ReactNode; items?: unknown }>).flatMap((item) => {
        if (Array.isArray(item?.items)) return item.items as Array<{ value: unknown; label: React.ReactNode }>;
        return item !== null && typeof item === 'object' && 'value' in item ? [item] : [{ value: item }];
      })
    : Object.entries(items as Record<string, React.ReactNode>).map(([value, label]) => ({ value, label }));
  return entries
    .filter((entry) => entry.value != null)
    .map((entry) => ({
      value: typeof entry.value === 'string' ? entry.value : JSON.stringify(entry.value),
      label: typeof entry.label === 'string' ? entry.label : (itemToStringLabel?.(entry.value) ?? String(entry.value)),
      raw: entry.value,
    }));
}

function agentKeyOf(value: unknown, items: AgentDataItem[]) {
  if (value == null) return null;
  return items.find((item) => Object.is(item.raw, value))?.value ?? (typeof value === 'string' ? value : null);
}

export { agentKeyOf, toAgentItems };
export type { AgentDataItem };
