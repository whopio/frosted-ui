'use client';

import {
  parseDate,
  toCalendar,
  toCalendarDate,
  toCalendarDateTime,
  toZoned,
  type DateValue,
} from '@internationalized/date';
import type { CalendarState, RangeCalendarState } from '@react-stately/calendar';
import * as React from 'react';

import { useIsomorphicLayoutEffect } from '../use-isomorphic-layout-effect';
import { AgentAdapterContext, useAgentHandle, useMirror } from './agent-shadow';
import type { AgentKind } from './kinds';

type Iso = string | [string, string];
type DateRange = { start: DateValue; end: DateValue };
type Granularity = 'day' | 'hour' | 'minute' | 'second';

interface AgentDateProps<V> {
  value?: V | null;
  defaultValue?: V | null;
  onChange?: (value: V | null) => void;
  minValue?: DateValue | null;
  maxValue?: DateValue | null;
  placeholderValue?: DateValue | null;
  granularity?: Granularity;
  isDateUnavailable?: (date: DateValue) => boolean;
  allowsNonContiguousRanges?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
}

const isoOf = (date: DateValue | null | undefined) => (date ? date.toString().slice(0, 10) : undefined);

// The agent names a day, so the app's kind of date, like one with a time zone, keeps the rest,
// in its own calendar. Without one to follow, the day starts at midnight when the field shows
// a time, as react-aria's own placeholder does.
function dateFrom(iso: string, like: DateValue | null | undefined, granularity: Granularity = 'day'): DateValue {
  const day = parseDate(iso);
  if (!like) return granularity === 'day' ? day : toCalendarDateTime(day);
  const date = toCalendar(day, like.calendar);
  if ('timeZone' in like) return toZoned(toCalendarDateTime(date, like), like.timeZone);
  if ('hour' in like) return toCalendarDateTime(date, like);
  return date;
}

type Convert<V> = {
  range: boolean;
  toIso: (value: V | null) => Iso | null;
  fromIso: (iso: Iso, current: V | null, props: AgentDateProps<V>) => V;
  // The date a day stands for, to ask the app whether it's available.
  dayOf: (iso: string, current: V | null, props: AgentDateProps<V>) => DateValue;
  // The date a calendar turns to, to show the value.
  shown: (value: V) => DateValue;
};

const single: Convert<DateValue> = {
  range: false,
  toIso: (value) => isoOf(value) ?? null,
  fromIso: (iso, current, props) => single.dayOf(iso as string, current, props),
  dayOf: (iso, current, props) => dateFrom(iso, current ?? props.placeholderValue, props.granularity),
  shown: (value) => value,
};

const range: Convert<DateRange> = {
  range: true,
  toIso: (value) => (value ? [isoOf(value.start) as string, isoOf(value.end) as string] : null),
  fromIso: (iso, current, props) => ({
    start: dateFrom(iso[0], current?.start ?? props.placeholderValue, props.granularity),
    end: dateFrom(iso[1], current?.end ?? props.placeholderValue, props.granularity),
  }),
  dayOf: (iso, current, props) => dateFrom(iso, current?.start ?? props.placeholderValue, props.granularity),
  shown: (value) => value.start,
};

type ShowDate = (date: DateValue) => void;
// Where a calendar shows the dates the agent picks.
type AgentDateView = { current: ShowDate | undefined };

// A date picker's popup calendar isn't the agent's: the picker hands it what its agent picks.
const AgentDateViewContext = React.createContext<AgentDateView | null>(null);

function useAgentDateView(): AgentDateView {
  const own = React.useRef<ShowDate | undefined>(undefined);
  return React.useContext(AgentDateViewContext) ?? own;
}

// Turns a calendar to a date the agent picks, as a person turns to its month to pick it. This
// goes through react-aria's focused date, so an app that controls it with `focusedValue` hears
// it in `onFocusChange` and decides. Focus stays where it was, and a range a person started
// gives way to the agent's.
function useShowAgentDate(view: AgentDateView, state: CalendarState | RangeCalendarState) {
  const enabled = React.useContext(AgentAdapterContext) !== null;
  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    const show = (date: DateValue) => {
      if ('anchorDate' in state && state.anchorDate) state.setAnchorDate(null);
      state.setFocusedDate(toCalendar(toCalendarDate(date), state.focusedDate.calendar));
      state.setFocused(state.isFocused);
    };
    view.current = show;
    return () => {
      if (view.current === show) view.current = undefined;
    };
  });
}

// A react-aria date component's value, which the agent reads and sets as ISO days, like
// "2030-03-12", or a range as [start, end]. A calendar passes its `view`, to show the date.
function useAgentDate<V extends DateValue | DateRange>(
  kind: AgentKind,
  props: AgentDateProps<V>,
  mode: typeof single | typeof range,
  view?: AgentDateView,
) {
  const mirror = useMirror<V | null, []>(props.value, props.defaultValue, props.onChange, null);
  const convert = mode as unknown as Convert<V>;
  const { isDateUnavailable } = props;
  const handle = useAgentHandle(kind, {
    value: convert.toIso(mirror.current),
    range: convert.range,
    min: isoOf(props.minValue),
    max: isoOf(props.maxValue),
    disabled: !!props.isDisabled,
    readOnly: !!props.isReadOnly,
    isDateUnavailable:
      isDateUnavailable && ((iso: string) => isDateUnavailable(convert.dayOf(iso, mirror.current, props))),
    allowsNonContiguousRanges: !!props.allowsNonContiguousRanges,
    onValueChange: (iso: Iso | null) => {
      const next = iso === null ? null : convert.fromIso(iso, mirror.current, props);
      if (next) view?.current?.(convert.shown(next));
      mirror.onChange?.(next);
    },
  });
  return { handle, value: mirror.value, defaultValue: mirror.defaultValue, onChange: mirror.onChange };
}

export {
  AgentDateViewContext,
  range as agentDateRange,
  single as agentDateSingle,
  useAgentDate,
  useAgentDateView,
  useShowAgentDate,
};
