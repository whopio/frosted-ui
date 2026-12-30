import { parseDate } from '@internationalized/date';
import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Accordion } from '../../components/accordion';
import { Button } from '../../components/button';
import { Combobox } from '../../components/combobox';
import { DatePicker } from '../../components/date-picker';
import { Field } from '../../components/field';
import { Select } from '../../components/select';
import { Slider } from '../../components/slider';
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
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const settle = (ms = 50) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

describe('a submit the browser blocks', () => {
  it('a required field left empty fails the press, naming the field', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <TextField.Input aria-label="Customer" name="customer" required />
        <Button type="submit">Create invoice</Button>
      </form>,
    );
    const result = await attempt([{ ref: 'Create invoice', action: 'press' }]);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/Customer/);
  });

  it('a base-ui Field its validate says is wrong fails the press', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Field.Root
          name="handle"
          validationMode="onBlur"
          validate={(value) => (String(value).length >= 3 ? null : 'Too short')}
        >
          <Field.Label>Handle</Field.Label>
          <Field.Control />
          <Field.Error />
        </Field.Root>
        <Button type="submit">Submit</Button>
      </form>,
    );
    await attempt([{ ref: 'Handle', action: 'setValue', args: ['ab'] }]);
    const result = await attempt([{ ref: 'Submit', action: 'press' }]);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/Handle/);
  });

  it('once the field is filled, the press sends the form and reports no error', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <TextField.Input aria-label="Customer" name="customer" required />
        <Button type="submit">Create invoice</Button>
      </form>,
    );
    await attempt([{ ref: 'Create invoice', action: 'press' }]);
    const result = await attempt([
      { ref: 'Customer', action: 'setValue', args: ['Acme'] },
      { ref: 'Create invoice', action: 'press' },
    ]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('a form the app sends without browser checks is pressed as before', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form noValidate onSubmit={onSubmit}>
        <TextField.Input aria-label="Customer" name="customer" required />
        <Button type="submit">Create invoice</Button>
      </form>,
    );
    const result = await attempt([{ ref: 'Create invoice', action: 'press' }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

// Text ui-sdk reads as a number first, like "0x10" as 0, reaches the slider as that number, as
// it does ui-sdk's own.
describe('a slider given what no person can drag to', () => {
  it.each([
    ['true', true],
    ['blank text', ''],
    ['a list of text', ['x']],
  ])('refuses %s, and the app hears nothing', async (_name, value) => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Volume" defaultValue={[20]} onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Volume', action: 'setValue', args: [value] }]);
    await settle();
    expect({ ok: result.ok, heard: onValueChange.mock.calls.length }).toEqual({ ok: false, heard: 0 });
  });
});

describe('a list whose options the app lists in `items`', () => {
  const fruits = [
    { value: 'apple', label: 'Apple' },
    { value: 'pear', label: 'Pear' },
  ];

  it('a select refuses a value none of its options has, and the app hears nothing', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root items={fruits} defaultValue="apple" onValueChange={onValueChange}>
        <Select.Trigger aria-label="Fruit" />
        <Select.Content>
          {fruits.map((fruit) => (
            <Select.Item key={fruit.value} value={fruit.value}>
              {fruit.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>,
    );
    const result = await attempt([{ ref: 'Fruit', action: 'setValue', args: ['banana'] }]);
    await settle();
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a combobox with a null option hands the app null for it', async () => {
    const onValueChange = vi.fn();
    const items = [null, 'Apple', 'Pear'];
    render(
      <Combobox.Root items={items} defaultValue="Apple" onValueChange={onValueChange}>
        <Combobox.Input aria-label="Fruit" />
        <Combobox.Content>
          <Combobox.List>
            {(item: string | null) => (
              <Combobox.Item key={String(item)} value={item}>
                {item ?? 'None'}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Content>
      </Combobox.Root>,
    );
    const result = await attempt([{ ref: 'Fruit', action: 'setValue', args: ['null'] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(onValueChange.mock.calls.map(([heard]) => heard)).toEqual([null]);
  });
});

describe('a date picker the agent picks in', () => {
  it('an open picker closes on the agent’s pick, as on a person’s', async () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
    await settle();
    expect(screen.queryByRole('application')).not.toBeNull();
    const result = await attempt([{ ref: 'Due', action: 'setValue', args: ['2026-10-20'] }]);
    await settle(100);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('application')).toBeNull();
  });

  it('a closed picker stays closed', async () => {
    const onOpenChange = vi.fn();
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} onOpenChange={onOpenChange} />);
    const result = await attempt([{ ref: 'Due', action: 'setValue', args: ['2026-10-20'] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('a controlled picker tells the app of a person’s open as it does without an agent', async () => {
    const run = async (wrap: (ui: React.ReactElement) => React.ReactElement) => {
      const onOpenChange = vi.fn();
      renderPlain(wrap(<DatePicker aria-label="Due" isOpen={false} onOpenChange={onOpenChange} />));
      fireEvent.click(screen.getByRole('button', { name: /calendar/i }));
      await settle();
      cleanup();
      return onOpenChange.mock.calls;
    };
    const without = await run((ui) => <Theme>{ui}</Theme>);
    const withAgent = await run((ui) => (
      <AgentProvider>
        <Theme>{ui}</Theme>
      </AgentProvider>
    ));
    expect(withAgent).toEqual(without);
  });
});

describe('an action whose presses the app takes later', () => {
  it('an accordion section the app removes as it opens is reported done', async () => {
    function Sections() {
      const [value, setValue] = React.useState<string[]>([]);
      const [done, setDone] = React.useState(false);
      if (done) return <p>Moved on</p>;
      return (
        <Accordion.Root
          value={value}
          onValueChange={(next) =>
            React.startTransition(() => {
              setValue(next as string[]);
              setDone(true);
            })
          }
        >
          <Accordion.Item value="returns">
            <Accordion.Trigger>Returns</Accordion.Trigger>
            <Accordion.Content>Within 30 days</Accordion.Content>
          </Accordion.Item>
        </Accordion.Root>
      );
    }
    render(<Sections />);
    const result = await attempt([{ ref: 'accordion', action: 'open', args: ['Returns'] }]);
    await settle();
    expect(screen.getByText('Moved on')).toBeInTheDocument();
    expect(result.ok, result.error?.message).toBe(true);
  });
});
