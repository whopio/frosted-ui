import { parseDate, type CalendarDate, type DateValue } from '@internationalized/date';
import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Calendar, RangeCalendar } from '../../components/calendar';
import { DatePicker } from '../../components/date-picker';
import { DateRangePicker } from '../../components/date-range-picker';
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

const WithProvider = ({ children }: { children: React.ReactNode }) => (
  <AgentProvider>
    <Theme>{children}</Theme>
  </AgentProvider>
);
const WithoutProvider = ({ children }: { children: React.ReactNode }) => <Theme>{children}</Theme>;

const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper: WithProvider });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
const live = () => agent.snapshot().filter((entry) => entry.component !== 'more' && !entry.offPage);
const pick = async (value: string | [string, string]) => {
  const result = await agent.act({ steps: [{ ref: live()[0].ref, action: 'setValue', args: [value] }] });
  expect(result.ok, result.error?.message).toBe(true);
};

// The month the calendar shows, as its month select reads.
const month = () => screen.getByRole('combobox', { name: 'Month' }).textContent;
const shownDays = (state: string) =>
  [...document.querySelectorAll(`[data-selection-state="${state}"]:not([hidden])`)].map((el) => el.textContent);

describe('a calendar shows the day the agent picks', () => {
  it('Calendar turns to the month of the picked day', async () => {
    const onChange = vi.fn();
    render(<Calendar aria-label="Start date" defaultValue={parseDate('2020-02-03')} onChange={onChange} />);
    await settle();
    expect(month()).toBe('February');

    await pick('2020-05-10');
    expect(onChange).toHaveBeenLastCalledWith(parseDate('2020-05-10'));
    expect(month()).toBe('May');
    expect(shownDays('selected')).toEqual(['10']);
  });

  it('RangeCalendar turns to the month the picked range starts in', async () => {
    render(
      <RangeCalendar
        aria-label="Stay"
        defaultValue={{ start: parseDate('2020-02-03'), end: parseDate('2020-02-05') }}
      />,
    );
    await settle();
    await pick(['2020-05-10', '2020-05-12']);
    expect(month()).toBe('May');
    expect([...shownDays('start'), ...shownDays('end')]).toEqual(['10', '12']);
  });

  it('a range a person started gives way to the one the agent picks', async () => {
    render(<RangeCalendar aria-label="Stay" defaultFocusedValue={parseDate('2020-05-01')} />);
    await settle();
    fireEvent.click(screen.getByText('20'));
    await pick(['2020-05-10', '2020-05-12']);
    expect([...shownDays('start'), ...shownDays('end')]).toEqual(['10', '12']);
  });

  it('a calendar whose app controls the visible date hears it in onFocusChange, and decides', async () => {
    const onFocusChange = vi.fn();
    const Controlled = ({ follows }: { follows: boolean }) => {
      const [focused, setFocused] = React.useState<DateValue>(parseDate('2020-02-03'));
      return (
        <Calendar
          aria-label="Start date"
          defaultValue={parseDate('2020-02-03')}
          focusedValue={focused}
          onFocusChange={(date: CalendarDate) => {
            onFocusChange(date);
            if (follows) setFocused(date);
          }}
        />
      );
    };
    const { unmount } = render(<Controlled follows />);
    await settle();
    await pick('2020-05-10');
    expect(onFocusChange).toHaveBeenLastCalledWith(parseDate('2020-05-10'));
    expect(month()).toBe('May');
    unmount();

    onFocusChange.mockClear();
    render(<Controlled follows={false} />);
    await settle();
    await pick('2020-05-10');
    expect(onFocusChange).toHaveBeenLastCalledWith(parseDate('2020-05-10'));
    expect(month()).toBe('February');
  });

  it('leaves focus where it was', async () => {
    render(
      <>
        <input aria-label="Notes" />
        <Calendar aria-label="Start date" defaultValue={parseDate('2020-02-03')} />
      </>,
    );
    await settle();
    const notes = screen.getByLabelText('Notes');
    notes.focus();
    await pick('2020-05-10');
    expect(month()).toBe('May');
    expect(document.activeElement).toBe(notes);
  });

  // A pick in the open popup closes it, as a person's does.
  it('DatePicker: its open popup closes on the pick, and opens on the picked day', async () => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-01-05')} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
    await settle();
    expect(month()).toBe('January');

    await pick('2026-05-10');
    expect(screen.queryByRole('application')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
    await settle();
    expect(month()).toBe('May');
    expect(shownDays('selected')).toEqual(['10']);
  });

  it('DateRangePicker: its open popup closes on the pick, and opens on the picked range', async () => {
    render(
      <DateRangePicker
        aria-label="Stay"
        defaultValue={{ start: parseDate('2026-01-05'), end: parseDate('2026-01-07') }}
      />,
    );
    await settle();
    fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
    await settle();
    expect(month()).toBe('January');

    await pick(['2026-05-10', '2026-05-12']);
    expect(screen.queryByRole('application')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
    await settle();
    expect(month()).toBe('May');
    expect([...shownDays('start'), ...shownDays('end')]).toEqual(['10', '12']);
  });

  it('DatePicker: a popup opened after the pick shows it', async () => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-01-05')} />);
    await settle();
    await pick('2026-05-10');
    fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
    await settle();
    expect(month()).toBe('May');
  });
});

describe.each([
  ['without AgentProvider', WithoutProvider],
  ['with AgentProvider', WithProvider],
] as const)('%s, a value the app sets', (_mode, wrapper) => {
  it("doesn't turn the calendar, as before", async () => {
    const { rerender } = renderPlain(<Calendar aria-label="Start date" value={parseDate('2020-02-03')} />, {
      wrapper,
    });
    rerender(<Calendar aria-label="Start date" value={parseDate('2020-05-10')} />);
    await settle();
    expect(month()).toBe('February');
  });
});
