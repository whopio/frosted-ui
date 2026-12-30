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
import { flushSync } from 'react-dom';

import { useIsomorphicLayoutEffect } from '../use-isomorphic-layout-effect';
import { AgentAdapterContext, useAgentEnabled, useAgentHandle, useMirror } from './agent-shadow';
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
  isRequired?: boolean;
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
};

const single: Convert<DateValue> = {
  range: false,
  toIso: (value) => isoOf(value) ?? null,
  fromIso: (iso, current, props) => single.dayOf(iso as string, current, props),
  dayOf: (iso, current, props) => dateFrom(iso, current ?? props.placeholderValue, props.granularity),
};

const range: Convert<DateRange> = {
  range: true,
  toIso: (value) => (value ? [isoOf(value.start) as string, isoOf(value.end) as string] : null),
  fromIso: (iso, current, props) => ({
    start: dateFrom(iso[0], current?.start ?? props.placeholderValue, props.granularity),
    end: dateFrom(iso[1], current?.end ?? props.placeholderValue, props.granularity),
  }),
  dayOf: (iso, current, props) => dateFrom(iso, current?.start ?? props.placeholderValue, props.granularity),
};

// The calendar a person sees: its month, like "2030-03", and how a person turns it. Each turn
// returns the month shown after, or `false` when there's no month further that way.
type ShownCalendar = {
  month: string;
  turnTo: (month: string) => string | undefined;
  turn: (direction: 1 | -1) => string | false | undefined;
};

type AgentDateView = {
  // The value the agent last asked a calendar for, as `keyOf` names it.
  asked: string | undefined;
  // Undefined while a picker is closed.
  calendar: ShownCalendar | undefined;
  listeners: Set<() => void>;
};

const keyOf = (iso: Iso) => (Array.isArray(iso) ? iso.join('/') : iso);
const monthOf = (date: DateValue) => date.toString().slice(0, 7);
const nothing = () => undefined;

// A date picker's popup calendar isn't the agent's: the picker hands it what its agent picks,
// and shows its month and turns it through the picker.
const AgentDateViewContext = React.createContext<AgentDateView | null>(null);

function useAgentDateView(): AgentDateView {
  const [own] = React.useState<AgentDateView>(() => ({
    asked: undefined,
    calendar: undefined,
    listeners: new Set(),
  }));
  return React.useContext(AgentDateViewContext) ?? own;
}

function showCalendar(view: AgentDateView, calendar: ShownCalendar | undefined) {
  const was = view.calendar?.month;
  view.calendar = calendar;
  if (calendar?.month !== was) view.listeners.forEach((listener) => listener());
}

// Moving react-aria's focused date also marks the calendar focused, which pulls DOM focus to its
// cell, so this puts that back as it was.
function focusDate(state: CalendarState | RangeCalendarState, date: DateValue) {
  state.setFocusedDate(toCalendar(toCalendarDate(date), state.focusedDate.calendar));
  state.setFocused(state.isFocused);
}

// Turns a calendar to a date the agent picks, as a person turns to its month to pick it, once
// the app takes it, now or later. A pick the app refuses or changes leaves the calendar where it
// is. This goes through react-aria's focused date, so an app that controls it with
// `focusedValue` hears it in `onFocusChange` and decides. Focus stays where it was, and a range
// a person started gives way to the agent's.
function useShowAgentDate(view: AgentDateView, state: CalendarState | RangeCalendarState) {
  const enabled = React.useContext(AgentAdapterContext) !== null;
  const { value } = state;
  const start = value && 'start' in value ? value.start : value;
  const iso = value && 'start' in value ? range.toIso(value) : single.toIso(value);
  const shown = iso && keyOf(iso);
  useIsomorphicLayoutEffect(() => {
    const { asked } = view;
    if (!enabled || asked === undefined) return;
    view.asked = undefined;
    if (asked !== shown || !start) return;
    if ('anchorDate' in state && state.anchorDate) state.setAnchorDate(null);
    focusDate(state, start);
  }, [shown]);
  // The month buttons and dropdowns turn the calendar through its focused date too, and are
  // disabled past its first and last months.
  useIsomorphicLayoutEffect(() => {
    if (!enabled) return;
    showCalendar(view, {
      month: monthOf(state.visibleRange.start),
      turnTo: (month) => {
        flushSync(() => focusDate(state, parseDate(`${month}-01`)));
        return view.calendar?.month;
      },
      turn: (direction) => {
        if (direction < 0 ? state.isPreviousVisibleRangeInvalid() : state.isNextVisibleRangeInvalid()) return false;
        flushSync(() => (direction < 0 ? state.focusPreviousPage() : state.focusNextPage()));
        return view.calendar?.month;
      },
    });
  });
  useIsomorphicLayoutEffect(() => {
    if (enabled) return () => showCalendar(view, undefined);
  }, [enabled, view]);
}

interface AgentDatePopup {
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  // How a person opens the popup, which the agent opens it through too.
  setOpen: (isOpen: boolean) => void;
}

// A react-aria date component's value, which the agent reads and sets as ISO days, like
// "2030-03-12", or a range as [start, end]. A calendar passes its `view`, to show the date and
// turn its month, and a picker its `popup`.
function useAgentDate<V extends DateValue | DateRange>(
  kind: AgentKind,
  props: AgentDateProps<V>,
  mode: typeof single | typeof range,
  view?: AgentDateView,
  popup?: AgentDatePopup,
) {
  const mirror = useMirror<V | null, []>(props.value, props.defaultValue, props.onChange, null);
  const convert = mode as unknown as Convert<V>;
  const { isDateUnavailable } = props;
  const value = convert.toIso(mirror.current);
  const enabled = useAgentEnabled();
  const open = useMirror(popup?.isOpen, popup?.defaultOpen, popup?.onOpenChange, false);
  // A person's press on the picker's button opens it through react-aria and the popover both.
  // An uncontrolled picker hears it once, as react-stately's own state tells it only of a change;
  // the open state kept here is controlled for react-stately, which tells it of every call.
  const reported = React.useRef(open.current);
  useIsomorphicLayoutEffect(() => {
    reported.current = open.current;
  });
  const onOpenChange =
    enabled && popup && popup.isOpen === undefined
      ? (isOpen: boolean) => {
          if (isOpen === reported.current) return;
          reported.current = isOpen;
          open.onChange?.(isOpen);
        }
      : open.onChange;
  const subscribe = React.useCallback(
    (listener: () => void) => {
      if (!enabled || !view) return nothing;
      view.listeners.add(listener);
      return () => void view.listeners.delete(listener);
    },
    [enabled, view],
  );
  const month = React.useSyncExternalStore(subscribe, () => view?.calendar?.month, nothing);
  const handle = useAgentHandle(kind, {
    // A closed picker shows no month, which is null, so its month stays an option it controls.
    month: view && (month ?? null),
    turnTo: view && ((asked: string) => view.calendar?.turnTo(asked)),
    turn: view && ((direction: 1 | -1) => view.calendar?.turn(direction)),
    open: popup && open.current,
    onOpenChange: popup && ((isOpen: boolean) => flushSync(() => popup.setOpen(isOpen))),
    value,
    range: convert.range,
    min: isoOf(props.minValue),
    max: isoOf(props.maxValue),
    disabled: !!props.isDisabled,
    readOnly: !!props.isReadOnly,
    required: !!props.isRequired,
    isDateUnavailable:
      isDateUnavailable && ((iso: string) => isDateUnavailable(convert.dayOf(iso, mirror.current, props))),
    allowsNonContiguousRanges: !!props.allowsNonContiguousRanges,
    onValueChange: (iso: Iso | null) => {
      const next = iso === null ? null : convert.fromIso(iso, mirror.current, props);
      if (view) view.asked = iso === null ? undefined : keyOf(iso);
      mirror.onChange?.(next);
      // A pick in the open calendar closes it, as react-stately closes it for a person's.
      if (popup && next && open.current) flushSync(() => popup.setOpen(false));
    },
  });
  return {
    handle,
    value: mirror.value,
    defaultValue: mirror.defaultValue,
    onChange: mirror.onChange,
    isOpen: open.value,
    defaultOpen: open.defaultValue,
    onOpenChange,
  };
}

export {
  AgentDateViewContext,
  range as agentDateRange,
  single as agentDateSingle,
  useAgentDate,
  useAgentDateView,
  useShowAgentDate,
};
