import { parseDate } from '@internationalized/date';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Calendar } from '../../components/calendar';
import { DatePicker } from '../../components/date-picker';
import { DateRangePicker } from '../../components/date-range-picker';
import { Dialog } from '../../components/dialog';
import { Popover } from '../../components/popover';
import { Select } from '../../components/select';
import { Theme } from '../../theme';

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
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const withProvider = (ui: React.ReactNode) => (
  <AgentProvider>
    <Theme>{ui}</Theme>
  </AgentProvider>
);
const withoutProvider = (ui: React.ReactNode) => <Theme>{ui}</Theme>;
const modes = [withoutProvider, withProvider];

const settle = (ms = 40) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

const pickerButton = () => {
  const button = screen.getAllByRole('button').find((b) => b.getAttribute('aria-haspopup') === 'dialog');
  if (!button) throw new Error('No picker button');
  return button;
};

// A trigger's child, as an app passes its own button component, counting its renders.
const CountedButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<'button'> & { label: string; counts: Record<string, number> }
>(function CountedButton({ label, counts, ...props }, ref) {
  counts[label] = (counts[label] ?? 0) + 1;
  return (
    <button type="button" ref={ref} {...props}>
      {label}
    </button>
  );
});

describe('round 3 human diff: date pickers with AgentProvider', () => {
  it('DatePicker (uncontrolled) calls onOpenChange once when a person opens it', async () => {
    const onOpenChange = vi.fn();
    render(
      withProvider(<DatePicker aria-label="when" defaultValue={parseDate('2030-03-12')} onOpenChange={onOpenChange} />),
    );
    await userEvent.click(pickerButton());
    await settle(80);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it('DateRangePicker (uncontrolled) calls onOpenChange once when a person opens it', async () => {
    const onOpenChange = vi.fn();
    render(
      withProvider(
        <DateRangePicker
          aria-label="range"
          defaultValue={{ start: parseDate('2030-03-10'), end: parseDate('2030-03-12') }}
          onOpenChange={onOpenChange}
        />,
      ),
    );
    act(() => pickerButton().focus());
    await userEvent.keyboard('{Enter}');
    await settle(80);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it('DatePicker logs nothing when a person opens it and closes it with Escape', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(withProvider(<DatePicker aria-label="when" defaultValue={parseDate('2030-03-12')} />));
    await userEvent.click(pickerButton());
    await settle(80);
    await userEvent.keyboard('{Escape}');
    await settle(120);
    expect([...warn.mock.calls, ...error.mock.calls].map((call) => String(call[0]))).toEqual([]);
  });
});

describe('round 3 human diff: Calendar without AgentProvider', () => {
  it('month and year selects are named "Month" and "Year" for screen readers', () => {
    render(withoutProvider(<Calendar aria-label="cal" defaultValue={parseDate('2030-03-12')} />));
    const month = screen.getByText('March').closest('button');
    const year = screen.getByText('2030', { selector: '.fui-SelectTriggerValue' }).closest('button');
    expect(month).toHaveAttribute('aria-label', 'Month');
    expect(year).toHaveAttribute('aria-label', 'Year');
  });
});

describe('round 3 human diff: app components render as often with AgentProvider', () => {
  it('a Popover trigger child renders as often when a person opens and closes it', async () => {
    const run = async (wrap: (ui: React.ReactNode) => React.ReactElement) => {
      const counts: Record<string, number> = {};
      render(
        wrap(
          <Popover.Root>
            <Popover.Trigger>
              <CountedButton label="Trigger" counts={counts} />
            </Popover.Trigger>
            <Popover.Content>Body</Popover.Content>
          </Popover.Root>,
        ),
      );
      await settle();
      const seen = [counts.Trigger];
      await userEvent.click(screen.getByRole('button', { name: 'Trigger' }));
      await settle(80);
      seen.push(counts.Trigger);
      await userEvent.keyboard('{Escape}');
      await settle(80);
      seen.push(counts.Trigger);
      cleanup();
      return seen;
    };
    const [without, withAgent] = [await run(modes[0]), await run(modes[1])];
    expect(withAgent).toEqual(without);
  });

  it('detached Popover triggers a person did not press do not re-render when it opens and closes', async () => {
    const counts: Record<string, number> = {};
    const handle = Popover.createHandle<string>();
    render(
      withProvider(
        <>
          {['One', 'Two', 'Three'].map((label) => (
            <Popover.Trigger key={label} handle={handle} payload={label}>
              <CountedButton label={label} counts={counts} />
            </Popover.Trigger>
          ))}
          <Popover.Root handle={handle}>
            {({ payload }) => <Popover.Content>Payload {String(payload)}</Popover.Content>}
          </Popover.Root>
        </>,
      ),
    );
    await settle();
    const before = { One: counts.One, Two: counts.Two };
    await userEvent.click(screen.getByRole('button', { name: 'Three' }));
    await settle(80);
    await userEvent.keyboard('{Escape}');
    await settle(80);
    expect({ One: counts.One, Two: counts.Two }).toEqual(before);
  });

  it('adding detached Dialog triggers re-renders the ones already there as often', async () => {
    const run = async (wrap: (ui: React.ReactNode) => React.ReactElement) => {
      const counts: Record<string, number> = {};
      const handle = Dialog.createHandle<number>();
      const App = ({ n }: { n: number }) =>
        wrap(
          <>
            {Array.from({ length: n }, (_, i) => (
              <Dialog.Trigger key={i} handle={handle} payload={i}>
                <CountedButton label={`T${i}`} counts={counts} />
              </Dialog.Trigger>
            ))}
            <Dialog.Root handle={handle}>
              <Dialog.Content>
                <Dialog.Title>Title</Dialog.Title>
              </Dialog.Content>
            </Dialog.Root>
          </>,
        );
      const { rerender } = render(<App n={1} />);
      await settle();
      rerender(<App n={3} />);
      await settle();
      const seen = { ...counts };
      cleanup();
      return seen;
    };
    const [without, withAgent] = [await run(modes[0]), await run(modes[1])];
    expect(withAgent).toEqual(without);
  });

  it('Select calls renderValue as often when a person opens it and picks', async () => {
    const run = async (wrap: (ui: React.ReactNode) => React.ReactElement) => {
      const renderValue = vi.fn((value: unknown) => String(value));
      render(
        wrap(
          <Select.Root defaultValue="Apple">
            <Select.Trigger aria-label="fruit" renderValue={renderValue} />
            <Select.Content>
              <Select.Item value="Apple">Apple</Select.Item>
              <Select.Item value="Cherry">Cherry</Select.Item>
            </Select.Content>
          </Select.Root>,
        ),
      );
      await settle();
      await userEvent.click(screen.getByRole('combobox', { name: 'fruit' }));
      await settle(80);
      const opened = renderValue.mock.calls.length;
      await userEvent.click(screen.getByRole('option', { name: 'Cherry' }));
      await settle(80);
      const picked = renderValue.mock.calls.length;
      cleanup();
      return { opened, picked };
    };
    const [without, withAgent] = [await run(modes[0]), await run(modes[1])];
    expect(withAgent).toEqual(without);
  });
});
