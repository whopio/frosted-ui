import { parseZonedDateTime, type DateValue } from '@internationalized/date';
import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Accordion } from '../../components/accordion';
import { Checkbox } from '../../components/checkbox';
import { DatePicker } from '../../components/date-picker';
import { DateRangePicker } from '../../components/date-range-picker';
import { NumberField } from '../../components/number-field';
import { RadioGroup } from '../../components/radio-group';
import { Select } from '../../components/select';
import { Slider } from '../../components/slider';
import { TextArea } from '../../components/text-area';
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

describe('checkboxes', () => {
  it('a press that lands somewhere the agent did not ask for is reported, not called a success', async () => {
    // A box the app turns mixed whenever it's pressed: it can never become checked.
    function Stubborn() {
      const [mixed, setMixed] = React.useState(false);
      return (
        <Checkbox checked={false} indeterminate={mixed} onCheckedChange={() => setMixed(true)}>
          Stubborn
        </Checkbox>
      );
    }
    render(<Stubborn />);
    const result = await attempt([{ ref: 'Stubborn', action: 'setChecked', args: [true] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/indeterminate/);
  });

  it('a checkbox in the first <legend> of a disabled fieldset stays usable; one in its body does not', async () => {
    const onCheckedChange = vi.fn();
    render(
      <fieldset disabled>
        <legend>
          <Checkbox>Enable section</Checkbox>
        </legend>
        <Checkbox onCheckedChange={onCheckedChange}>Body option</Checkbox>
      </fieldset>,
    );
    expect(byLabel('Enable section')).not.toHaveProperty('disabled');
    expect(byLabel('Body option')).toMatchObject({ disabled: true });
    const result = await attempt([{ ref: 'Body option', action: 'setChecked', args: [true] }]);
    expect(result.ok).toBe(false);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('the snapshot follows a fieldset the app disables later', async () => {
    function Toggleable() {
      const [disabled, setDisabled] = React.useState(false);
      return (
        <>
          <fieldset disabled={disabled}>
            <Checkbox>Newsletter</Checkbox>
          </fieldset>
          <button type="button" onClick={() => setDisabled(true)}>
            Lock
          </button>
        </>
      );
    }
    render(<Toggleable />);
    expect(byLabel('Newsletter')).not.toHaveProperty('disabled');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lock' }));
    });
    expect(byLabel('Newsletter')).toMatchObject({ disabled: true });
  });
});

describe('groups of items', () => {
  it('openAll with a disabled section refuses before opening any, and names that section', async () => {
    render(
      <Accordion.Root aria-label="FAQ" multiple>
        <Accordion.Item value="a">
          <Accordion.Trigger>Shipping</Accordion.Trigger>
          <Accordion.Content>a</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item value="b" disabled>
          <Accordion.Trigger>Locked</Accordion.Trigger>
          <Accordion.Content>b</Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>,
    );
    const result = await attempt([{ ref: 'FAQ', action: 'openAll' }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/"Locked" in accordion/);
    expect(screen.getByRole('button', { name: /Shipping/ })).toHaveAttribute('aria-expanded', 'false');
  });

  it('open on a single accordion moves to the asked section and reports success', async () => {
    render(
      <Accordion.Root aria-label="FAQ" defaultValue={['shipping']}>
        <Accordion.Item value="shipping">
          <Accordion.Trigger>Shipping</Accordion.Trigger>
          <Accordion.Content>a</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item value="returns">
          <Accordion.Trigger>Returns</Accordion.Trigger>
          <Accordion.Content>b</Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>,
    );
    const result = await attempt([{ ref: 'FAQ', action: 'open', args: ['Returns'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(byLabel('FAQ')?.value).toEqual(['returns']);
  });

  it('a refused disabled radio names the radio by its label text', async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup.Root aria-label="Plan" defaultValue="free" onValueChange={onValueChange}>
        <RadioGroup.Item value="free">Free</RadioGroup.Item>
        <RadioGroup.Item value="pro" disabled>
          Pro
        </RadioGroup.Item>
      </RadioGroup.Root>,
    );
    const result = await attempt([{ ref: 'Plan', action: 'setValue', args: ['Pro'] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/"Pro" in/);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('a single select asked for two values refuses instead of picking the first', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root
        items={[
          { value: 'private', label: 'Private' },
          { value: 'public', label: 'Public' },
        ]}
        onValueChange={onValueChange}
      >
        <Select.Trigger aria-label="Visibility" />
      </Select.Root>,
    );
    const result = await attempt([{ ref: 'Visibility', action: 'setValue', args: [['Private', 'Public']] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('text', () => {
  it('a typed value the page reshapes is reported with what the field shows', async () => {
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
    const result = await attempt([{ ref: 'Code', action: 'setValue', args: ['abc'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(JSON.stringify(result.steps)).toContain('ABC');
  });

  it('text longer than maxLength is refused, as the browser stops a person there', async () => {
    const onChange = vi.fn();
    render(<TextField.Input aria-label="Zip" maxLength={5} onChange={onChange} />);
    const result = await attempt([{ ref: 'Zip', action: 'setValue', args: ['123456'] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/at most 5/);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('read-only TextArea refuses the agent', async () => {
    const onChange = vi.fn();
    render(<TextArea aria-label="Bio" readOnly defaultValue="Hi" onChange={onChange} />);
    const result = await attempt([{ ref: 'Bio', action: 'setValue', args: ['Bye'] }]);
    expect(result.ok).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    expect(byLabel('Bio')).toMatchObject({ disabled: true });
  });

  it('controlled TextArea: the snapshot follows the app and a rejected edit is reported', async () => {
    function Notes() {
      const [value, setValue] = React.useState('draft');
      return (
        <>
          <TextArea aria-label="Notes" value={value} onChange={() => undefined} />
          <button type="button" onClick={() => setValue('saved')}>
            Save
          </button>
        </>
      );
    }
    render(<Notes />);
    const result = await attempt([{ ref: 'Notes', action: 'setValue', args: ['edited'] }]);
    expect(result.ok).toBe(false);
    expect(byLabel('Notes')?.value).toBe('draft');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    });
    expect(byLabel('Notes')?.value).toBe('saved');
  });
});

describe('numbers', () => {
  it('increment at the max is refused, as the step button is', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={5} max={5} onValueChange={onValueChange}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Seats', action: 'increment' }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/max/);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('increment a controlled parent ignores is reported as not taken', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root value={1} onValueChange={onValueChange}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Seats', action: 'increment' }]);
    expect(onValueChange).toHaveBeenCalledWith(2, expect.anything());
    expect(result.ok).toBe(false);
  });

  it('disabled NumberField refuses the agent', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={1} disabled onValueChange={onValueChange}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Seats', action: 'increment' }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('text that is not a number is refused, not dropped silently', async () => {
    render(
      <NumberField.Root defaultValue={1}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Seats', action: 'setValue', args: ['lots'] }]);
    expect(result.ok).toBe(false);
  });

  it('a slider takes one number per thumb, as a person drags the thumbs it has', async () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Volume" defaultValue={5} onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Volume', action: 'setValue', args: [[2, 8]] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('dates', () => {
  it('a day that does not exist is refused before it reaches the app', async () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Due" onChange={onChange} />);
    const result = await attempt([{ ref: 'Due', action: 'setValue', args: ['2026-02-30'] }]);
    expect(result.ok).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a range across an unavailable day is refused, unless the app allows non-contiguous ranges', async () => {
    const onChange = vi.fn();
    const unavailable = (date: DateValue) => date.day === 15;
    const { unmount } = render(
      <DateRangePicker aria-label="Stay" isDateUnavailable={unavailable} onChange={onChange} />,
    );
    const across = [{ ref: 'Stay', action: 'setValue', args: [['2026-02-10', '2026-02-20']] }];
    const refused = await attempt(across);
    expect(refused.ok).toBe(false);
    expect(refused.error?.message).toMatch(/2026-02-15/);
    expect(onChange).not.toHaveBeenCalled();
    unmount();

    render(
      <DateRangePicker
        aria-label="Stay"
        isDateUnavailable={unavailable}
        allowsNonContiguousRanges
        onChange={onChange}
      />,
    );
    const allowed = await attempt(across);
    expect(allowed.ok, allowed.error?.message).toBe(true);
    const ends = await attempt([{ ref: 'Stay', action: 'setValue', args: [['2026-02-15', '2026-02-20']] }]);
    expect(ends.ok).toBe(false);
  });

  it('a zoned date with a time keeps its zone and time when the agent picks a day', async () => {
    const onChange = vi.fn();
    render(
      <DatePicker
        aria-label="Starts"
        granularity="minute"
        defaultValue={parseZonedDateTime('2026-01-01T10:30[Europe/Paris]')}
        onChange={onChange}
      />,
    );
    const result = await attempt([{ ref: 'Starts', action: 'setValue', args: ['2026-02-01'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(String(onChange.mock.lastCall?.[0])).toMatch(/^2026-02-01T10:30.*\[Europe\/Paris\]$/);
  });
});
