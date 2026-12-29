import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Not exported by ui-sdk: imported by path to check that both wrappers stack on one input.
import { watchValue as watchValueInUiSdk } from '../../../node_modules/@ui-sdk/core/dist/foundation/forms/value.js';
import { AgentProvider } from '../../agent';
import { TextField } from '../../components/text-field';
import { watchValue } from './watch-value';

const agent = createAgent({ allow: () => true });

afterEach(cleanup);

const ownValue = (input: HTMLInputElement) => Object.getOwnPropertyDescriptor(input, 'value');
const nextTask = () => new Promise((resolve) => setTimeout(resolve));

describe('watchValue', () => {
  it('two watchers of one input share one wrapper, and each hears a write once', () => {
    const input = document.createElement('input');
    const a = vi.fn();
    const b = vi.fn();
    watchValue(input, a);
    const wrapper = ownValue(input)?.set;
    watchValue(input, b);
    expect(ownValue(input)?.set).toBe(wrapper);

    input.value = 'x';
    expect(input.value).toBe('x');
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);

    input.dispatchEvent(new Event('input'));
    expect(a).toHaveBeenCalledTimes(2);
    expect(b).toHaveBeenCalledTimes(2);
  });

  it.each(['first', 'second'] as const)('unwraps when the last watcher leaves: %s leaves first', (leavesFirst) => {
    const input = document.createElement('input');
    const listeners = { first: vi.fn(), second: vi.fn() };
    const unwatch = { first: watchValue(input, listeners.first), second: watchValue(input, listeners.second) };
    const staying = leavesFirst === 'first' ? 'second' : 'first';

    unwatch[leavesFirst]();
    input.value = 'x';
    expect(listeners[leavesFirst]).not.toHaveBeenCalled();
    expect(listeners[staying]).toHaveBeenCalledTimes(1);

    unwatch[staying]();
    expect(ownValue(input)).toBeUndefined();
    input.value = 'y';
    input.dispatchEvent(new Event('input'));
    expect(listeners[staying]).toHaveBeenCalledTimes(1);
    expect(input.value).toBe('y');
  });

  it('puts back an own value property it wrapped, like React keeps', () => {
    const input = document.createElement('input');
    const { get, set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value') ?? {};
    const tracked: string[] = [];
    const tracker = {
      configurable: true,
      get: () => get?.call(input),
      set: (value: string) => {
        tracked.push(value);
        set?.call(input, value);
      },
    };
    Object.defineProperty(input, 'value', tracker);
    const unwatch = watchValue(input, vi.fn());
    input.value = 'x';
    expect(tracked).toEqual(['x']);
    unwatch();
    expect(ownValue(input)?.set).toBe(tracker.set);
  });

  it('a second unwatch from the same watcher does nothing', () => {
    const input = document.createElement('input');
    const stays = vi.fn();
    const unwatch = watchValue(input, vi.fn());
    watchValue(input, stays);
    unwatch();
    unwatch();
    input.value = 'x';
    expect(stays).toHaveBeenCalledTimes(1);
  });

  it('watch, unwatch and watch again, as StrictMode binds: one wrapper, heard once', () => {
    const input = document.createElement('input');
    const first = vi.fn();
    watchValue(input, first)();
    const second = vi.fn();
    const unwatch = watchValue(input, second);
    input.value = 'x';
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    unwatch();
    expect(ownValue(input)).toBeUndefined();
  });

  it('hears a form reset once it is done, and not one a handler prevents', async () => {
    const form = document.createElement('form');
    const input = document.createElement('input');
    input.defaultValue = 'Ada';
    form.append(input);
    document.body.append(form);
    const seen: string[] = [];
    const unwatch = watchValue(input, () => seen.push(input.value));
    input.value = 'Grace';
    seen.length = 0;

    const prevent = (event: Event) => event.preventDefault();
    form.addEventListener('reset', prevent);
    form.reset();
    await nextTask();
    expect(seen).toEqual([]);
    expect(input.value).toBe('Grace');

    form.removeEventListener('reset', prevent);
    form.reset();
    await nextTask();
    expect(seen).toEqual(['Ada']);
    unwatch();
    form.remove();
  });

  describe("with ui-sdk's own watcher on the same input", () => {
    it.each(['ours', 'ui-sdk'] as const)('both hear writes, whichever leaves first (%s)', (leavesFirst) => {
      const input = document.createElement('input');
      const ours = vi.fn();
      const theirs = vi.fn();
      const unwatchOurs = watchValue(input, ours);
      const unwatchTheirs = watchValueInUiSdk(input, theirs);

      input.value = 'x';
      expect(ours).toHaveBeenCalledTimes(1);
      expect(theirs).toHaveBeenCalledWith('write');

      const [first, second] = leavesFirst === 'ours' ? [unwatchOurs, unwatchTheirs] : [unwatchTheirs, unwatchOurs];
      const [gone, staying] = leavesFirst === 'ours' ? [ours, theirs] : [theirs, ours];
      first();
      gone.mockClear();
      staying.mockClear();
      input.value = 'y';
      expect(gone).not.toHaveBeenCalled();
      expect(staying).toHaveBeenCalledTimes(1);
      expect(input.value).toBe('y');

      second();
      // Ours may stay under ui-sdk's, passing through. Watching again reuses it.
      const again = vi.fn();
      const unwatchAgain = watchValue(input, again);
      input.value = 'z';
      expect(again).toHaveBeenCalledTimes(1);
      expect(staying).toHaveBeenCalledTimes(1);
      unwatchAgain();
      expect(ownValue(input)).toBeUndefined();
      expect(input.value).toBe('z');
    });

    it('ui-sdk first, then ours: ours leaves without taking ui-sdk’s wrapper', () => {
      const input = document.createElement('input');
      const theirs = vi.fn();
      const unwatchTheirs = watchValueInUiSdk(input, theirs);
      const theirWrapper = ownValue(input)?.set;
      watchValue(input, vi.fn())();
      expect(ownValue(input)?.set).toBe(theirWrapper);
      input.value = 'x';
      expect(theirs).toHaveBeenCalledTimes(1);
      unwatchTheirs();
      expect(ownValue(input)).toBeUndefined();
    });
  });
});

describe('a controlled TextField the agent watches', () => {
  function Controlled({ onChange }: { onChange: (value: string) => void }) {
    const [value, setValue] = React.useState('start');
    return (
      <>
        <TextField.Input
          aria-label="Title"
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setValue(event.target.value);
          }}
        />
        <button type="button" onClick={() => setValue('')}>
          Clear
        </button>
      </>
    );
  }

  const entry = () => agent.snapshot().find((one) => one.label === 'Title');

  it.each([
    ['', ({ children }: { children: React.ReactNode }) => <AgentProvider>{children}</AgentProvider>],
    [
      ' in StrictMode',
      ({ children }: { children: React.ReactNode }) => (
        <React.StrictMode>
          <AgentProvider>{children}</AgentProvider>
        </React.StrictMode>
      ),
    ],
  ])('React still sees what a person types%s, after the app writes the value', async (_mode, wrapper) => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />, { wrapper });
    const input = screen.getByLabelText<HTMLInputElement>('Title');
    expect(entry()?.value).toBe('start');

    // React writes the value without an event, so the snapshot hears it through the wrapper.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    });
    expect(input.value).toBe('');
    expect(entry()?.value).toBe('');

    // Had the wrapper hidden that write from React's tracker, React would think the input still
    // shows "start", and skip this paste.
    const user = userEvent.setup();
    await user.click(input);
    await user.paste('start');
    expect(onChange).toHaveBeenLastCalledWith('start');
    expect(input.value).toBe('start');
    expect(entry()?.value).toBe('start');

    const result = await agent.act({ steps: [{ ref: 'Title', action: 'setValue', args: ['Done'] }] });
    expect(result.ok, result.error?.message).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith('Done');
    expect(entry()?.value).toBe('Done');
  });
});
