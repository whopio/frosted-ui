'use client';

import { parseDate, type DateValue } from '@internationalized/date';

import { useAgentHandle, useMirror } from './agent-shadow';
import type { AgentKind } from './kinds';

type Iso = string | [string, string];
type DateRange = { start: DateValue; end: DateValue };

interface AgentDateProps<V> {
  value?: V | null;
  defaultValue?: V | null;
  onChange?: (value: V | null) => void;
  minValue?: DateValue | null;
  maxValue?: DateValue | null;
  placeholderValue?: DateValue | null;
  isDisabled?: boolean;
  isReadOnly?: boolean;
}

const isoOf = (date: DateValue | null | undefined) => (date ? date.toString().slice(0, 10) : undefined);

// The agent names a day, so the app's kind of date, like one with a time, keeps the rest.
function dateFrom(iso: string, like: DateValue | null | undefined): DateValue {
  const day = parseDate(iso);
  return like ? (like as typeof day).set({ year: day.year, month: day.month, day: day.day }) : day;
}

const single = {
  range: false,
  toIso: (value: DateValue | null) => isoOf(value) ?? null,
  fromIso: (iso: Iso, current: DateValue | null, placeholder?: DateValue | null) =>
    dateFrom(iso as string, current ?? placeholder),
};

const range = {
  range: true,
  toIso: (value: DateRange | null): Iso | null =>
    value ? [isoOf(value.start) as string, isoOf(value.end) as string] : null,
  fromIso: (iso: Iso, current: DateRange | null, placeholder?: DateValue | null): DateRange => ({
    start: dateFrom(iso[0], current?.start ?? placeholder),
    end: dateFrom(iso[1], current?.end ?? placeholder),
  }),
};

// A react-aria date component's value, which the agent reads and sets as ISO days, like
// "2030-03-12", or a range as [start, end].
function useAgentDate<V extends DateValue | DateRange>(
  kind: AgentKind,
  props: AgentDateProps<V>,
  mode: typeof single | typeof range,
) {
  const mirror = useMirror<V | null, []>(props.value, props.defaultValue, props.onChange, null);
  const convert = mode as unknown as {
    range: boolean;
    toIso: (value: V | null) => Iso | null;
    fromIso: (iso: Iso, current: V | null, placeholder?: DateValue | null) => V;
  };
  const handle = useAgentHandle(kind, {
    value: convert.toIso(mirror.current),
    range: convert.range,
    min: isoOf(props.minValue),
    max: isoOf(props.maxValue),
    disabled: !!props.isDisabled,
    readOnly: !!props.isReadOnly,
    onValueChange: (iso: Iso | null) =>
      mirror.onChange?.(iso === null ? null : convert.fromIso(iso, mirror.current, props.placeholderValue)),
  });
  return { handle, value: mirror.value, defaultValue: mirror.defaultValue, onChange: mirror.onChange };
}

export { range as agentDateRange, single as agentDateSingle, useAgentDate };
