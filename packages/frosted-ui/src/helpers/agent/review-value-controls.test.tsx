import { parseDate, type DateValue } from '@internationalized/date';
import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Autocomplete } from '../../components/autocomplete';
import { Combobox } from '../../components/combobox';
import { DatePicker } from '../../components/date-picker';
import { DateRangePicker } from '../../components/date-range-picker';
import { NumberField } from '../../components/number-field';
import { OTPField } from '../../components/otp-field';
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

const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const byLabel = (label: string) => live().find((entry) => entry.label === label);
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const inputNamed = (name: string) => screen.getByLabelText<HTMLInputElement>(name);

// A render error in a test component would otherwise surface as an unhandled error of the run.
function swallowRenderErrors() {
  const errors: string[] = [];
  const onError = (event: ErrorEvent) => {
    errors.push(event.message);
    event.preventDefault();
  };
  window.addEventListener('error', onError);
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  return {
    errors,
    restore: () => {
      window.removeEventListener('error', onError);
      consoleError.mockRestore();
    },
  };
}

const visibility = [
  { value: 'private', label: 'Private' },
  { value: 'internal', label: 'Internal' },
  { value: 'public', label: 'Public' },
];

// ---------------------------------------------------------------------------
// Text inputs: the snapshot is what the input shows
// ---------------------------------------------------------------------------
describe('TextField: snapshot and result match the screen', () => {
  it('controlled TextField whose parent ignores onChange: act says it did not take', async () => {
    render(<TextField.Input aria-label="Slug" value="fixed" onChange={() => undefined} />);
    const result = await attempt([{ ref: 'Slug', action: 'setValue', args: ['other'] }]);
    expect(inputNamed('Slug').value).toBe('fixed');
    expect(byLabel('Slug')?.value).toBe('fixed');
    expect(result.ok).toBe(false);
  });

  it('controlled TextField that transforms input: snapshot shows the transformed value', async () => {
    function Upper() {
      const [value, setValue] = React.useState('');
      return (
        <TextField.Input
          aria-label="Code"
          value={value}
          onChange={(event) => setValue(event.target.value.toUpperCase())}
        />
      );
    }
    render(<Upper />);
    await attempt([{ ref: 'Code', action: 'setValue', args: ['abc'] }]);
    expect(inputNamed('Code').value).toBe('ABC');
    expect(byLabel('Code')?.value).toBe('ABC');
  });

  it('controlled TextField the app clears itself: snapshot follows', async () => {
    function Resettable() {
      const [value, setValue] = React.useState('start');
      return (
        <>
          <TextField.Input aria-label="Title" value={value} onChange={(event) => setValue(event.target.value)} />
          <button type="button" onClick={() => setValue('')}>
            Reset
          </button>
        </>
      );
    }
    render(<Resettable />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    });
    expect(inputNamed('Title').value).toBe('');
    expect(byLabel('Title')?.value).toBe('');
  });

  it('uncontrolled TextField after the form is reset: snapshot follows', async () => {
    render(
      <form>
        <TextField.Input aria-label="Name" defaultValue="Ada" />
        <button type="reset">Reset</button>
      </form>,
    );
    const result = await attempt([{ ref: 'Name', action: 'setValue', args: ['Grace'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
      // The bridge reads the field once the reset is done, after the event.
      await new Promise((resolve) => setTimeout(resolve));
    });
    expect(inputNamed('Name').value).toBe('Ada');
    expect(byLabel('Name')?.value).toBe('Ada');
  });

  it('read-only TextField refuses the agent', async () => {
    const onChange = vi.fn();
    render(<TextField.Input aria-label="Id" readOnly defaultValue="42" onChange={onChange} />);
    const result = await attempt([{ ref: 'Id', action: 'setValue', args: ['43'] }]);
    expect(result.ok).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    expect(inputNamed('Id').value).toBe('42');
  });

  it('OTP field that rejects the typed code: act says it did not take', async () => {
    const onChange = vi.fn();
    render(
      <OTPField.Root
        aria-label="Code"
        maxLength={6}
        pattern="^\d+$"
        onChange={onChange}
        render={({ slots }) => (
          <OTPField.Group>
            {slots.map((slot, index) => (
              <OTPField.Slot key={index} {...slot} />
            ))}
          </OTPField.Group>
        )}
      />,
    );
    const result = await attempt([{ ref: 'Code', action: 'setValue', args: ['abcdef'] }]);
    expect(onChange).not.toHaveBeenCalled();
    expect(inputNamed('Code').value).toBe('');
    expect(result.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Select / Combobox / Autocomplete
// ---------------------------------------------------------------------------
describe('listboxes', () => {
  it('read-only Select refuses the agent', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root items={visibility} defaultValue="private" readOnly onValueChange={onValueChange}>
        <Select.Trigger aria-label="Visibility" />
      </Select.Root>,
    );
    const result = await attempt([{ ref: 'Visibility', action: 'setValue', args: ['Public'] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('read-only Combobox refuses the agent', async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <label htmlFor="fruit">Fruit</label>
        <Combobox.Root items={['Apple', 'Banana']} readOnly onValueChange={onValueChange}>
          <Combobox.Input id="fruit" />
        </Combobox.Root>
      </>,
    );
    const result = await attempt([{ ref: 'Fruit', action: 'setValue', args: ['Banana'] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('combobox: the snapshot query is what the input shows after a pick', async () => {
    render(
      <>
        <label htmlFor="fruit">Fruit</label>
        <Combobox.Root items={['Apple', 'Banana']}>
          <Combobox.Input id="fruit" />
          <Combobox.Content>
            <Combobox.List>
              {(item: string) => (
                <Combobox.Item key={item} value={item}>
                  {item}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Content>
        </Combobox.Root>
      </>,
    );
    const result = await attempt([
      { ref: 'Fruit', action: 'setQuery', args: ['ban'] },
      { ref: 'Fruit', action: 'setValue', args: ['Banana'] },
    ]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(inputNamed('Fruit').value).toBe('Banana');
    expect((byLabel('Fruit') as { query?: string } | undefined)?.query).toBe('Banana');
  });

  it('combobox: a controlled inputValue the parent ignores keeps the query as shown', async () => {
    render(
      <>
        <label htmlFor="fruit">Fruit</label>
        <Combobox.Root items={['Apple', 'Banana']} inputValue="" onInputValueChange={() => undefined}>
          <Combobox.Input id="fruit" />
        </Combobox.Root>
      </>,
    );
    const result = await attempt([{ ref: 'Fruit', action: 'setQuery', args: ['ban'] }]);
    expect(inputNamed('Fruit').value).toBe('');
    // The snapshot leaves out an empty query.
    expect((byLabel('Fruit') as { query?: string } | undefined)?.query ?? '').toBe('');
    expect(result.ok).toBe(false);
  });

  // Passing coverage: controlled rejection and cancel for a listbox weren't tested.
  it('select: a controlled parent that ignores the change, act says it did not take', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root items={visibility} value="private" onValueChange={onValueChange}>
        <Select.Trigger aria-label="Visibility" />
      </Select.Root>,
    );
    const result = await attempt([{ ref: 'Visibility', action: 'setValue', args: ['Public'] }]);
    expect(onValueChange).toHaveBeenCalledWith('public', expect.anything());
    expect(result.ok).toBe(false);
    expect(byLabel('Visibility')?.value).toBe('private');
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toHaveTextContent('Private');
  });

  it('select: details.cancel() keeps the old value and act says so', async () => {
    render(
      <Select.Root
        items={visibility}
        defaultValue="private"
        onValueChange={(_value: unknown, details: { cancel: () => void }) => details.cancel()}
      >
        <Select.Trigger aria-label="Visibility" />
      </Select.Root>,
    );
    const result = await attempt([{ ref: 'Visibility', action: 'setValue', args: ['Public'] }]);
    expect(result.ok).toBe(false);
    expect(byLabel('Visibility')?.value).toBe('private');
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toHaveTextContent('Private');
  });

  it('combobox chips: a person removes a chip after the agent, and the agent sees it', async () => {
    render(
      <Combobox.Root items={['Bug', 'Feature', 'Docs']} multiple>
        <Combobox.Chips>
          <Combobox.Value>
            {(value: string[]) => (
              <>
                {value.map((tag) => (
                  <Combobox.Chip key={tag}>{tag}</Combobox.Chip>
                ))}
                <Combobox.ChipsInput aria-label="Tags" />
              </>
            )}
          </Combobox.Value>
        </Combobox.Chips>
      </Combobox.Root>,
    );
    const result = await attempt([{ ref: 'Tags', action: 'setValue', args: [['Bug', 'Docs']] }]);
    expect(result.ok, result.error?.message).toBe(true);
    await act(async () => {
      fireEvent.click(document.querySelector<HTMLElement>('.fui-ComboboxChipRemove') as HTMLElement);
    });
    expect(byLabel('Tags')?.value).toEqual(['Docs']);
  });

  it('autocomplete: its popup is closed after the agent types, and the next step runs', async () => {
    const onNotes = vi.fn();
    render(
      <>
        <label htmlFor="city">City</label>
        <Autocomplete.Root items={['Paris', 'Prague']}>
          <Autocomplete.Input id="city" />
          <Autocomplete.Content>
            <Autocomplete.List>
              {(item: string) => (
                <Autocomplete.Item key={item} value={item}>
                  {item}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Content>
        </Autocomplete.Root>
        <TextField.Input aria-label="Notes" onChange={(event) => onNotes(event.target.value)} />
      </>,
    );
    const result = await attempt([
      { ref: 'City', action: 'setValue', args: ['Prague'] },
      { ref: 'Notes', action: 'setValue', args: ['hi'] },
    ]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onNotes).toHaveBeenLastCalledWith('hi');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// NumberField / Slider
// ---------------------------------------------------------------------------
describe('numbers', () => {
  it('read-only NumberField refuses the agent', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={1} readOnly onValueChange={onValueChange}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Seats', action: 'setValue', args: [3] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(inputNamed('Seats').value).toBe('1');
  });

  it('range slider keeps minStepsBetweenValues, as dragging does', async () => {
    const onValueChange = vi.fn();
    render(
      <Slider aria-label="Price" defaultValue={[10, 90]} minStepsBetweenValues={10} onValueChange={onValueChange} />,
    );
    await attempt([{ ref: 'Price', action: 'setValue', args: [[50, 52]] }]);
    const sent = onValueChange.mock.calls.map(([value]) => value as number[]);
    expect(sent.every(([low, high]) => high - low >= 10)).toBe(true);
  });

  // Passing coverage: cancel, commit and controlled rejection weren't tested for numbers.
  it('number: a canceled change is neither shown nor committed', async () => {
    const onValueCommitted = vi.fn();
    render(
      <NumberField.Root
        defaultValue={1}
        onValueChange={(_value: number | null, details: { cancel: () => void }) => details.cancel()}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    await attempt([{ ref: 'Seats', action: 'setValue', args: [4] }]);
    expect(onValueCommitted).not.toHaveBeenCalled();
    expect(inputNamed('Seats').value).toBe('1');
    expect(byLabel('Seats')?.value).toBe(1);
  });

  it('number: a controlled parent that ignores the change, act says so and nothing commits', async () => {
    const onValueChange = vi.fn();
    const onValueCommitted = vi.fn();
    render(
      <NumberField.Root value={1} onValueChange={onValueChange} onValueCommitted={onValueCommitted}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Seats', action: 'setValue', args: [4] }]);
    expect(onValueChange).toHaveBeenCalledWith(4, expect.anything());
    expect(result.ok).toBe(false);
    expect(onValueCommitted).not.toHaveBeenCalled();
  });

  it('number: the agent increments from what a person just typed', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={1} onValueChange={onValueChange}>
        <NumberField.Input aria-label="Qty" />
      </NumberField.Root>,
    );
    await act(async () => {
      fireEvent.change(inputNamed('Qty'), { target: { value: '7' } });
      fireEvent.blur(inputNamed('Qty'));
    });
    expect(byLabel('Qty')?.value).toBe(7);
    await attempt([{ ref: 'Qty', action: 'increment' }]);
    expect(onValueChange).toHaveBeenLastCalledWith(8, expect.anything());
  });

  it('slider: a canceled change is not committed', async () => {
    const onValueCommitted = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={5}
        onValueChange={(_value: unknown, details: { cancel: () => void }) => details.cancel()}
        onValueCommitted={onValueCommitted}
      />,
    );
    const result = await attempt([{ ref: 'Volume', action: 'setValue', args: [7] }]);
    expect(result.ok).toBe(false);
    expect(onValueCommitted).not.toHaveBeenCalled();
    expect(byLabel('Volume')?.value).toBe(5);
  });

  it('slider: a non-integer step counts from a non-zero min', async () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Rate" min={0.5} max={2} step={0.25} defaultValue={1} onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Rate', action: 'setValue', args: [1.75] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith(1.75, expect.anything());
  });
});

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------
describe('dates', () => {
  it('date picker with minute granularity and no value: the agent hands it a date with a time, and it stays up', async () => {
    const onChange = vi.fn();
    const caught = swallowRenderErrors();
    try {
      render(<DatePicker aria-label="Starts" granularity="minute" onChange={onChange} />);
      const result = await attempt([{ ref: 'Starts', action: 'setValue', args: ['2026-02-01'] }]);
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(caught.errors).toEqual([]);
      expect(byLabel('Starts')).toBeDefined();
      expect(String(onChange.mock.lastCall?.[0])).toMatch(/^2026-02-01T/);
      expect(result.ok, result.error?.message).toBe(true);
    } finally {
      caught.restore();
    }
  });

  it('date range picker with minute granularity and no value: the agent sets it and it stays up', async () => {
    const onChange = vi.fn();
    const caught = swallowRenderErrors();
    try {
      render(<DateRangePicker aria-label="Stay" granularity="minute" onChange={onChange} />);
      await attempt([{ ref: 'Stay', action: 'setValue', args: [['2026-02-01', '2026-02-03']] }]);
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(caught.errors).toEqual([]);
      expect(byLabel('Stay')).toBeDefined();
      expect(String(onChange.mock.lastCall?.[0]?.start)).toMatch(/^2026-02-01T/);
    } finally {
      caught.restore();
    }
  });

  it('date picker refuses a date isDateUnavailable rules out', async () => {
    const onChange = vi.fn();
    render(
      <DatePicker aria-label="Delivery" isDateUnavailable={(date: DateValue) => date.day === 15} onChange={onChange} />,
    );
    const result = await attempt([{ ref: 'Delivery', action: 'setValue', args: ['2026-02-15'] }]);
    expect(result.ok).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  // Passing coverage: controlled rejection and a person's edit weren't tested for dates.
  it('date picker: a controlled parent that ignores the change, act says it did not take', async () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Due" value={parseDate('2026-01-01')} onChange={onChange} />);
    const result = await attempt([{ ref: 'Due', action: 'setValue', args: ['2026-02-01'] }]);
    expect(onChange).toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(byLabel('Due')?.value).toBe('2026-01-01');
  });

  it('date picker: a person steps the day, and the snapshot follows', async () => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-01-01')} />);
    const day = screen
      .getAllByRole('spinbutton')
      .find((el) => /day/i.test(el.getAttribute('aria-label') ?? '')) as HTMLElement;
    await act(async () => {
      day.focus();
      fireEvent.keyDown(day, { key: 'ArrowUp' });
    });
    expect(byLabel('Due')?.value).toBe('2026-01-02');
  });
});

// ---------------------------------------------------------------------------
// Several components in one act call
// ---------------------------------------------------------------------------
describe('chaining', () => {
  it('sets a select, a combobox, a number, a slider and a text field in one act call', async () => {
    const onSelect = vi.fn();
    const onCombo = vi.fn();
    const onNumber = vi.fn();
    const onSlider = vi.fn();
    const onText = vi.fn();
    render(
      <>
        <Select.Root items={visibility} onValueChange={onSelect}>
          <Select.Trigger aria-label="Visibility" />
        </Select.Root>
        <label htmlFor="fruit">Fruit</label>
        <Combobox.Root items={['Apple', 'Banana']} onValueChange={onCombo}>
          <Combobox.Input id="fruit" />
        </Combobox.Root>
        <NumberField.Root defaultValue={1} onValueChange={onNumber}>
          <NumberField.Input aria-label="Seats" />
        </NumberField.Root>
        <Slider aria-label="Volume" defaultValue={5} onValueChange={onSlider} />
        <TextField.Input aria-label="Name" onChange={(event) => onText(event.target.value)} />
      </>,
    );
    const result = await attempt([
      { ref: 'Visibility', action: 'setValue', args: ['Public'] },
      { ref: 'Fruit', action: 'setValue', args: ['Banana'] },
      { ref: 'Seats', action: 'setValue', args: [3] },
      { ref: 'Volume', action: 'setValue', args: [9] },
      { ref: 'Name', action: 'setValue', args: ['Ada'] },
    ]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onSelect).toHaveBeenLastCalledWith('public', expect.anything());
    expect(onCombo).toHaveBeenLastCalledWith('Banana', expect.anything());
    expect(onNumber).toHaveBeenLastCalledWith(3, expect.anything());
    expect(onSlider).toHaveBeenLastCalledWith(9, expect.anything());
    expect(onText).toHaveBeenLastCalledWith('Ada');
    expect(inputNamed('Fruit').value).toBe('Banana');
  });
});
