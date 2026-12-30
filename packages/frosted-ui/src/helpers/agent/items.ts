import type * as React from 'react';

// `value` is the key the agent uses, and `raw` the value base-ui was given.
type AgentDataItem = { value: string; label: string; raw: unknown };

const identityKeys = new WeakMap<object, string>();
let lastIdentityKey = 0;

function identityKey(value: unknown): string {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return String(value);
  let key = identityKeys.get(value);
  if (key === undefined) identityKeys.set(value, (key = `#${++lastIdentityKey}`));
  return key;
}

// The agent names values with strings, so other values travel as JSON. Values JSON can't carry,
// like circular objects or BigInts, are named by identity or by their string.
function agentKey(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value) ?? identityKey(value);
  } catch {
    return identityKey(value);
  }
}

// What an item hands the bridge. ui-sdk takes an item whose value is null for one without a
// value, and names it by its label, so a null value travels as its key. `raw` is the value
// base-ui was given, which the app's handler gets back.
function agentItemProps(value: unknown, disabled: boolean | undefined) {
  const id = agentKey(value);
  return { id, value: value === null ? id : value, raw: value, disabled };
}

const rawValueOf = (props: unknown) =>
  props && typeof props === 'object' && 'raw' in props ? props.raw : (props as { value?: unknown } | undefined)?.value;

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

// base-ui's `items` is a flat list, a list of groups, or a value-to-label record. Labels are read
// when the agent reads them, since `itemToStringLabel` may be slow over a long list.
function toAgentItems(items: unknown, { itemToStringLabel, itemIsValue = false }: ItemsOptions = {}) {
  if (!items) return undefined;
  const toEntry = (item: unknown): Entry =>
    !itemIsValue && item !== null && typeof item === 'object' && 'value' in item ? (item as Entry) : { value: item };
  const entries: Entry[] = Array.isArray(items)
    ? items.flatMap((item) => (isGroup(item) ? item.items.map(toEntry) : [toEntry(item)]))
    : Object.entries(items as Record<string, React.ReactNode>).map(([value, label]) => ({ value, label }));
  return entries
    .filter((entry) => entry.value !== undefined)
    .map((entry): AgentDataItem => {
      const value = agentKey(entry.value);
      let label: string | undefined;
      return {
        value,
        get label() {
          return (label ??=
            (typeof entry.label === 'string' ? entry.label : undefined) ??
            itemToStringLabel?.(entry.value) ??
            ownLabel(entry.value) ??
            value);
        },
        raw: entry.value,
      };
    });
}

export { agentItemProps, agentKey, rawValueOf, toAgentItems };
export type { AgentDataItem };
