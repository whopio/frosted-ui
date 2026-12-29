import type * as React from 'react';

// `value` is the key the agent uses, and `raw` the value base-ui was given.
type AgentDataItem = { value: string; label: string; raw: unknown };

const agentKeyOfValue = (value: unknown): string =>
  value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value);

type Entry = { value: unknown; label?: React.ReactNode };

const isGroup = (item: unknown): item is { items: unknown[] } =>
  !!item && typeof item === 'object' && Array.isArray((item as { items?: unknown }).items);

const ownLabel = (value: unknown) =>
  value && typeof value === 'object' && typeof (value as { label?: unknown }).label === 'string'
    ? (value as { label: string }).label
    : undefined;

interface ItemsOptions {
  itemToStringLabel?: (value: unknown) => string;
  // A combobox's items are its values. A select's are `{ value, label }` pairs.
  itemIsValue?: boolean;
}

// base-ui's `items` is a flat list, a list of groups, or a value-to-label record.
function toAgentItems(items: unknown, { itemToStringLabel, itemIsValue = false }: ItemsOptions = {}) {
  if (!items) return undefined;
  const toEntry = (item: unknown): Entry =>
    !itemIsValue && item !== null && typeof item === 'object' && 'value' in item ? (item as Entry) : { value: item };
  const entries: Entry[] = Array.isArray(items)
    ? items.flatMap((item) => (isGroup(item) ? item.items.map(toEntry) : [toEntry(item)]))
    : Object.entries(items as Record<string, React.ReactNode>).map(([value, label]) => ({ value, label }));
  return entries
    .filter((entry) => entry.value != null)
    .map((entry): AgentDataItem => ({
      value: agentKeyOfValue(entry.value),
      label:
        (typeof entry.label === 'string' ? entry.label : undefined) ??
        itemToStringLabel?.(entry.value) ??
        ownLabel(entry.value) ??
        agentKeyOfValue(entry.value),
      raw: entry.value,
    }));
}

export { toAgentItems };
export type { AgentDataItem };
