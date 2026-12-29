import { parseDate } from '@internationalized/date';
import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Calendar } from '../../components/calendar';
import { DatePicker } from '../../components/date-picker';
import { DateRangePicker } from '../../components/date-range-picker';
import { TextField } from '../../components/text-field';
import { Theme } from '../../theme';

const agent = createAgent({ allow: () => true });

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView ??= vi.fn();
  window.HTMLElement.prototype.hasPointerCapture ??= () => false;
  window.HTMLElement.prototype.releasePointerCapture ??= vi.fn();
  window.HTMLElement.prototype.setPointerCapture ??= vi.fn();
  window.Element.prototype.getAnimations ??= () => [];
  window.ResizeObserver ??= class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  };
  document.elementFromPoint ??= () => null;
});

afterEach(cleanup);

const render = (ui: React.ReactElement) =>
  renderPlain(
    <AgentProvider>
      <Theme>{ui}</Theme>
    </AgentProvider>,
  );
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));
const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const byLabel = (label: string) => live().find((entry) => entry.label === label);
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
// React-aria labels a calendar with the month it shows, as in "Due, October 2026".
const calendar = () => live().find((entry) => entry.component === 'calendar');
const shownMonth = () => screen.queryByRole('application')?.getAttribute('aria-label') ?? null;

describe('date picker popup', () => {
  it('lists the actions and state ui-sdk lists for its date picker', async () => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} />);
    await settle();
    const entry = byLabel('Due');
    expect(entry).toMatchObject({ component: 'date-picker', open: false, month: null });
    expect(entry?.actions).toEqual(
      expect.arrayContaining(['setOpen', 'setValue', 'clear', 'setMonth', 'previous', 'next']),
    );
  });

  it('opens and closes as the trigger does, showing the month the calendar shows', async () => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} />);
    const opened = await attempt([{ ref: 'Due', action: 'setOpen', args: [true] }]);
    await settle();
    expect(opened.ok, opened.error?.message).toBe(true);
    expect(shownMonth()).toContain('October 2026');
    expect(byLabel('Due')).toMatchObject({ open: true, month: '2026-10' });

    const closed = await attempt([{ ref: 'Due', action: 'setOpen', args: [false] }]);
    await settle();
    expect(closed.ok, closed.error?.message).toBe(true);
    expect(byLabel('Due')).toMatchObject({ open: false, month: null });
  });

  it('opening and closing leave focus where the person has it', async () => {
    render(
      <>
        <TextField.Input aria-label="Notes" />
        <DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} />
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    notes.focus();
    await attempt([{ ref: 'Due', action: 'setOpen', args: [true] }]);
    await settle();
    expect(shownMonth()).toContain('October 2026');
    expect(document.activeElement).toBe(notes);

    await attempt([{ ref: 'Due', action: 'setOpen', args: [false] }]);
    await settle();
    expect(shownMonth()).toBeNull();
    expect(document.activeElement).toBe(notes);
  });

  it('a person opening it still lands in the calendar', async () => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} />);
    await attempt([{ ref: 'Due', action: 'setOpen', args: [true] }]);
    await attempt([{ ref: 'Due', action: 'setOpen', args: [false] }]);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
    await settle();
    expect(screen.getByRole('application').contains(document.activeElement)).toBe(true);
  });

  it.each([
    ['disabled', { isDisabled: true }],
    ['read-only', { isReadOnly: true }],
  ])('a %s picker refuses to open, as its trigger does', async (_, props) => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} {...props} />);
    const result = await attempt([{ ref: 'Due', action: 'setOpen', args: [true] }]);
    await settle();
    expect(result.ok).toBe(false);
    expect(shownMonth()).toBeNull();
  });

  it('an app that controls the popup hears the request and decides', async () => {
    const onOpenChange = vi.fn();
    render(<DatePicker aria-label="Due" isOpen={false} onOpenChange={onOpenChange} />);
    const result = await attempt([{ ref: 'Due', action: 'setOpen', args: [true] }]);
    await settle();
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(result.ok).toBe(false);
    expect(shownMonth()).toBeNull();
  });

  it('turns the open calendar to a month, and refuses while closed', async () => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} />);
    const closed = await attempt([{ ref: 'Due', action: 'setMonth', args: ['2027-01'] }]);
    expect(closed.ok).toBe(false);
    expect(closed.error?.message).toContain('open it first');

    await attempt([{ ref: 'Due', action: 'setOpen', args: [true] }]);
    const turned = await attempt([{ ref: 'Due', action: 'setMonth', args: ['2027-01'] }]);
    await settle();
    expect(turned.ok, turned.error?.message).toBe(true);
    expect(shownMonth()).toContain('January 2027');
    expect(byLabel('Due')).toMatchObject({ month: '2027-01', value: '2026-10-16' });

    await attempt([{ ref: 'Due', action: 'previous' }]);
    await settle();
    expect(byLabel('Due')).toMatchObject({ month: '2026-12' });
  });

  it('a range picker opens too', async () => {
    render(
      <DateRangePicker
        aria-label="Stay"
        defaultValue={{ start: parseDate('2026-10-16'), end: parseDate('2026-10-18') }}
      />,
    );
    const result = await attempt([{ ref: 'Stay', action: 'setOpen', args: [true] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(byLabel('Stay')).toMatchObject({ open: true, month: '2026-10' });
  });
});

describe('standalone calendar months', () => {
  it('is a calendar to the agent, with its month and no popup', async () => {
    render(<Calendar aria-label="Due" defaultValue={parseDate('2026-10-16')} />);
    await settle();
    const entry = calendar();
    expect(entry).toMatchObject({ month: '2026-10' });
    expect(entry?.actions).toEqual(expect.arrayContaining(['setValue', 'setMonth', 'previous', 'next']));
    expect(entry?.actions).not.toContain('setOpen');
  });

  it('previous and next turn it as its buttons do, and stop where they are disabled', async () => {
    render(<Calendar aria-label="Due" defaultValue={parseDate('2026-10-16')} maxValue={parseDate('2026-11-30')} />);
    const next = await attempt([{ ref: 'Due', action: 'next' }]);
    await settle();
    expect(next.ok, next.error?.message).toBe(true);
    expect(shownMonth()).toContain('November 2026');

    const past = await attempt([{ ref: 'Due', action: 'next' }]);
    expect(past.ok).toBe(false);
    expect(shownMonth()).toContain('November 2026');
  });

  it('refuses a month outside its dates, and any turn while disabled', async () => {
    const { unmount } = render(
      <Calendar aria-label="Due" defaultValue={parseDate('2026-10-16')} minValue={parseDate('2026-01-01')} />,
    );
    const outside = await attempt([{ ref: 'Due', action: 'setMonth', args: ['2025-12'] }]);
    expect(outside.ok).toBe(false);
    expect(shownMonth()).toContain('October 2026');
    unmount();

    render(<Calendar aria-label="Due" defaultValue={parseDate('2026-10-16')} isDisabled />);
    const disabled = await attempt([{ ref: 'Due', action: 'next' }]);
    expect(disabled.ok).toBe(false);
    expect(shownMonth()).toContain('October 2026');
  });

  it('turning leaves focus where the person has it', async () => {
    render(
      <>
        <TextField.Input aria-label="Notes" />
        <Calendar aria-label="Due" defaultValue={parseDate('2026-10-16')} />
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    notes.focus();
    await attempt([{ ref: 'Due', action: 'setMonth', args: ['2027-03'] }]);
    await settle();
    expect(shownMonth()).toContain('March 2027');
    expect(document.activeElement).toBe(notes);
  });
});

describe('without AgentProvider', () => {
  it('a date picker opens from its trigger, focuses its calendar, and the app controls it as before', async () => {
    const onOpenChange = vi.fn();
    const { rerender } = renderPlain(
      <Theme>
        <DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} onOpenChange={onOpenChange} />
      </Theme>,
    );
    expect(byLabel('Due')).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
    await settle();
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('application').contains(document.activeElement)).toBe(true);

    rerender(
      <Theme>
        <DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} isOpen={false} />
      </Theme>,
    );
    await settle();
    expect(shownMonth()).toBeNull();
  });
});
