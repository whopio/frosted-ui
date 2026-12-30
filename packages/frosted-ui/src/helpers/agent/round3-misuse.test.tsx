import { act, cleanup, render as renderPlain } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as Theirs_NumberInput from '@ui-sdk/react/number-input';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Button } from '../../components/button';
import { Checkbox } from '../../components/checkbox';
import { Combobox } from '../../components/combobox';
import { Dialog } from '../../components/dialog';
import { DropdownMenu } from '../../components/dropdown-menu';
import { NumberField } from '../../components/number-field';
import { Select } from '../../components/select';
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
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });

// An optional number field a person hasn't filled: no value, no bounds.
function Quantity({ onValueChange }: { onValueChange: (value: number | null) => void }) {
  return (
    <NumberField.Root onValueChange={onValueChange}>
      <NumberField.Input aria-label="Quantity" />
    </NumberField.Root>
  );
}

describe('an empty number field without bounds, given what no person can type', () => {
  // ui-sdk's own NumberInput refuses each of these with "takes a number", and its handler never runs.
  it.each([
    ['true', true],
    ['false', false],
    ['[1]', [1]],
    ['[]', []],
    ['spaces', '   '],
    ['hex text', '0x10'],
    ['Infinity', Infinity],
    ['"Infinity"', 'Infinity'],
  ])('refuses %s, and the app hears nothing', async (_name, value) => {
    const onValueChange = vi.fn();
    render(<Quantity onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Quantity', action: 'setValue', args: [value] }]);
    await settle();
    expect({ ok: result.ok, heard: onValueChange.mock.calls.map(([heard]) => heard) }).toEqual({ ok: false, heard: [] });
  });

  it('ui-sdk’s own number input refuses the same values', async () => {
    const onValueChange = vi.fn();
    render(
      <Theirs_NumberInput.NumberInput onValueChange={onValueChange}>
        <Theirs_NumberInput.NumberInputControl aria-label="Theirs" />
      </Theirs_NumberInput.NumberInput>,
    );
    for (const value of [true, [1], '   ', Infinity, 'Infinity']) {
      const result = await attempt([{ ref: 'Theirs', action: 'setValue', args: [value] }]);
      expect(result.ok, JSON.stringify(value)).toBe(false);
    }
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('"1e400" is refused, rather than handing the app Infinity and then saying it did not take', async () => {
    const onValueChange = vi.fn();
    render(<Quantity onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Quantity', action: 'setValue', args: ['1e400'] }]);
    await settle();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(result.error?.message).not.toMatch(/didn't take/);
  });

  it('NaN is refused with a message that names what was given, not "null"', async () => {
    const onValueChange = vi.fn();
    render(<Quantity onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Quantity', action: 'setValue', args: [NaN] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).not.toMatch(/not null/);
  });
});

describe('a select with a "None" option whose value is null', () => {
  type Items = Array<{ value: string | null; label: string }>;
  function Assignee({ items, onValueChange }: { items?: Items; onValueChange: (value: unknown) => void }) {
    return (
      <Select.Root items={items} defaultValue="a" onValueChange={onValueChange}>
        <Select.Trigger aria-label="Assignee" />
        <Select.Content>
          <Select.Item value={null}>None</Select.Item>
          <Select.Item value="a">A</Select.Item>
        </Select.Content>
      </Select.Root>
    );
  }
  const pickNone = async (items?: Items) => {
    const onValueChange = vi.fn();
    render(<Assignee items={items} onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Assignee', action: 'setValue', args: ['None'] }]);
    await settle();
    return { ok: result.ok, error: result.error?.message, heard: onValueChange.mock.calls.map(([heard]) => heard) };
  };

  it('picking "None" hands the app null, as a person’s click does, not the label "None"', async () => {
    // Today: ok, and the app hears "None", a value none of its options has.
    expect(await pickNone()).toEqual({ ok: true, error: undefined, heard: [null] });
  });

  it('with `items` listing it, "None" can be picked at all', async () => {
    const items: Items = [
      { value: null, label: 'None' },
      { value: 'a', label: 'A' },
    ];
    // Today: refused with `No item "None" in Assignee (c1). Its items: A.`
    expect(await pickNone(items)).toEqual({ ok: true, error: undefined, heard: [null] });
  });
});

describe('combobox setQuery given something that is not text', () => {
  it.each([
    ['an object', { name: 'Apple' }],
    ['a list', ['Apple']],
    ['true', true],
  ])('refuses %s instead of typing its String() into the input', async (_name, value) => {
    const onInputValueChange = vi.fn();
    render(
      <Combobox.Root items={['Apple', 'Banana']} onInputValueChange={onInputValueChange}>
        <Combobox.Input aria-label="Fruit" />
      </Combobox.Root>,
    );
    const result = await attempt([{ ref: 'Fruit', action: 'setQuery', args: [value] }]);
    await settle();
    // Today: ok, and the app hears "[object Object]", "Apple" or "true" typed.
    expect({ ok: result.ok, heard: onInputValueChange.mock.calls.map(([heard]) => heard) }).toEqual({
      ok: false,
      heard: [],
    });
  });
});

describe('scale', () => {
  it('mounting and unmounting 40 checkboxes six times leaves no more entries behind than one cycle', async () => {
    const counts: number[] = [];
    for (let cycle = 0; cycle < 6; cycle++) {
      const { unmount } = render(
        <>
          {Array.from({ length: 40 }, (_, i) => (
            <Checkbox key={i} aria-label={`Box ${i}`} />
          ))}
        </>,
      );
      const result = await attempt([{ ref: 'Box 1', action: 'setChecked', args: [true] }]);
      expect(result.ok, result.error?.message).toBe(true);
      unmount();
      await settle();
      counts.push(agent.snapshot().length);
    }
    expect(Math.max(...counts.slice(1))).toBeLessThanOrEqual(counts[0] + 10);
  });

  it('200 rows, each with a detached dialog trigger and menu trigger: the row the agent names is the one acted on', async () => {
    type Row = { id: string; name: string };
    const rows: Row[] = Array.from({ length: 200 }, (_, i) => ({ id: `r${i}`, name: `Row ${i}` }));
    const onRemove = vi.fn();
    function Table() {
      const [dialog] = React.useState(() => Dialog.createHandle<Row>());
      const [menu] = React.useState(() => DropdownMenu.createHandle<Row>());
      return (
        <>
          <table>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>
                    <Dialog.Trigger handle={dialog} payload={row}>
                      <Button>Edit</Button>
                    </Dialog.Trigger>
                  </td>
                  <td>
                    <DropdownMenu.Trigger handle={menu} payload={row}>
                      <Button aria-label={`More for ${row.name}`}>More</Button>
                    </DropdownMenu.Trigger>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <DropdownMenu.Root handle={menu}>
            {({ payload }) => (
              <DropdownMenu.Content>
                <DropdownMenu.Item onClick={() => onRemove(payload?.id)}>Remove</DropdownMenu.Item>
              </DropdownMenu.Content>
            )}
          </DropdownMenu.Root>
          <Dialog.Root handle={dialog}>
            {({ payload }) => (
              <Dialog.Content>
                <Dialog.Title>Edit {payload?.name}</Dialog.Title>
              </Dialog.Content>
            )}
          </Dialog.Root>
        </>
      );
    }
    render(<Table />);
    await settle();
    const started = performance.now();
    const removed = await attempt([
      { ref: 'More for Row 150', action: 'press' },
      { ref: 'menu', action: 'press', args: ['Remove'] },
    ]);
    const edited = await attempt([{ ref: 'Row 7', action: 'press', args: ['Edit'] }]);
    expect(removed.ok, removed.error?.message).toBe(true);
    expect(edited.ok, edited.error?.message).toBe(true);
    expect(onRemove.mock.calls).toEqual([['r150']]);
    expect(JSON.stringify(edited)).toContain('Edit Row 7');
    expect(performance.now() - started).toBeLessThan(5000);
  }, 20000);
});
