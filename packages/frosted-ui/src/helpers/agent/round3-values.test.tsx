import { parseDate } from '@internationalized/date';
import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Calendar } from '../../components/calendar';
import { Combobox } from '../../components/combobox';
import { Field } from '../../components/field';
import { NumberField } from '../../components/number-field';
import { Select } from '../../components/select';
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

describe('a Field that validates when a person leaves it', () => {
  function Email({ onSubmit }: { onSubmit?: () => void }) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit?.();
        }}
      >
        <Field.Root
          validationMode="onBlur"
          validate={(value) => (String(value).includes('@') ? null : 'Enter an email')}
        >
          <Field.Label>Email</Field.Label>
          <Field.Control />
          <Field.Error />
        </Field.Root>
      </form>
    );
  }

  it('shows the error for what the agent typed, in the snapshot and in the result', async () => {
    render(<Email />);
    const result = await attempt([{ ref: 'Email', action: 'setValue', args: ['nope'] }]);
    await settle();
    expect(screen.getByText('Enter an email')).toBeInTheDocument();
    expect(live().find((entry) => entry.component === 'field')).toMatchObject({ errors: ['Enter an email'] });
    expect(JSON.stringify(result)).toContain('Enter an email');
  });

  it('shows no error for a valid value', async () => {
    render(<Email />);
    const result = await attempt([{ ref: 'Email', action: 'setValue', args: ['ada@example.com'] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.queryByText('Enter an email')).toBeNull();
  });

  it('a required field the agent clears says what it misses', async () => {
    render(
      <Field.Root validationMode="onBlur">
        <Field.Label>Name</Field.Label>
        <Field.Control required defaultValue="Ada" />
        <Field.Error match="valueMissing">Name is required</Field.Error>
      </Field.Root>,
    );
    await attempt([{ ref: 'Name', action: 'clear' }]);
    await settle();
    expect(live().find((entry) => entry.component === 'field')).toMatchObject({ errors: ['Name is required'] });
  });

  it('real focus stays where the person left it', async () => {
    render(
      <>
        <TextField.Input aria-label="Notes" />
        <Email />
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    notes.focus();
    await attempt([{ ref: 'Email', action: 'setValue', args: ['nope'] }]);
    expect(document.activeElement).toBe(notes);
  });

  it('a field the person is in is theirs to leave: no blur reaches it', async () => {
    const onBlur = vi.fn();
    render(<TextField.Input aria-label="Title" onBlur={onBlur} />);
    screen.getByLabelText('Title').focus();
    await attempt([{ ref: 'Title', action: 'setValue', args: ['Launch'] }]);
    expect(onBlur).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByLabelText('Title'));
  });

  it('an app that validates in onBlur, as react-hook-form does, hears the agent enter and leave once', async () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn((event: React.FocusEvent<HTMLInputElement>) => event.target.value);
    render(<TextField.Input aria-label="Title" onFocus={onFocus} onBlur={onBlur} />);
    await attempt([{ ref: 'Title', action: 'setValue', args: ['Launch'] }]);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveReturnedWith('Launch');
  });
});

describe('text fields the app commits later or refuses', () => {
  it('a field that refuses the text is still told it did not take, once ui-sdk has waited', async () => {
    render(<TextField.Input aria-label="Code" value="" onChange={() => undefined} />);
    const result = await attempt([{ ref: 'Code', action: 'setValue', args: ['abc'] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/didn't take/);
  });

  it('a secret field, which ui-sdk does not read back, that refuses the text is told so', async () => {
    render(<TextField.Input aria-label="Password" type="password" value="" onChange={() => undefined} />);
    const result = await attempt([{ ref: 'Password', action: 'setValue', args: ['hunter2'] }]);
    expect(result.ok).toBe(false);
  });

  it('a required attribute the page adds later shows in the snapshot', async () => {
    function Toggled() {
      const [required, setRequired] = React.useState(false);
      return (
        <>
          <TextField.Input aria-label="Phone" required={required} />
          <button onClick={() => setRequired(true)}>Require</button>
        </>
      );
    }
    render(<Toggled />);
    await settle();
    expect(byLabel('Phone')?.required).toBeUndefined();
    act(() => screen.getByText('Require').click());
    await settle();
    expect(byLabel('Phone')).toMatchObject({ required: true });
  });
});

describe('lists whose options render late', () => {
  it('a select whose object options load after it opens hands the app the object it gave', async () => {
    const plans = [
      { id: 'free', name: 'Free' },
      { id: 'pro', name: 'Pro' },
    ];
    function Plans() {
      const [loaded, setLoaded] = React.useState(false);
      React.useEffect(() => {
        const timer = setTimeout(() => setLoaded(true), 10);
        return () => clearTimeout(timer);
      }, []);
      return loaded ? (
        <>
          {plans.map((plan) => (
            <Select.Item key={plan.id} value={plan}>
              {plan.name}
            </Select.Item>
          ))}
        </>
      ) : null;
    }
    const onValueChange = vi.fn();
    render(
      <Select.Root onValueChange={onValueChange} itemToStringLabel={(plan: { name: string }) => plan.name}>
        <Select.Trigger aria-label="Plan" />
        <Select.Content>
          <Plans />
        </Select.Content>
      </Select.Root>,
    );
    const result = await attempt([{ ref: 'Plan', action: 'setValue', args: ['Pro'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith(plans[1], expect.anything());
  });

  it('a select still refuses an option it does not have', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root onValueChange={onValueChange}>
        <Select.Trigger aria-label="Size" />
        <Select.Content>
          <Select.Item value="s">Small</Select.Item>
        </Select.Content>
      </Select.Root>,
    );
    const result = await attempt([{ ref: 'Size', action: 'setValue', args: ['Huge'] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('state ui-sdk lists for its own fields', () => {
  it('combobox lists required', async () => {
    render(
      <Combobox.Root items={['a', 'b']} required>
        <Combobox.Input aria-label="Letter" />
      </Combobox.Root>,
    );
    await settle();
    expect(byLabel('Letter')).toMatchObject({ component: 'combobox', required: true });
  });

  it('a select whose trigger renders its own value lists no placeholder it does not show', async () => {
    render(
      <Select.Root>
        <Select.Trigger aria-label="Tags" placeholder="Pick tags" renderValue={() => 'Custom'} />
        <Select.Content>
          <Select.Item value="a">A</Select.Item>
        </Select.Content>
      </Select.Root>,
    );
    await settle();
    expect(byLabel('Tags')?.placeholder).toBeUndefined();
  });
});

describe('number steps at a bound', () => {
  it('decrement on a value below min is refused, not turned into an increase', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root value={-3} min={0} onValueChange={onValueChange}>
        <NumberField.Input aria-label="Guests" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Guests', action: 'decrement' }]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });

  it('increment below max still steps', async () => {
    render(
      <NumberField.Root defaultValue={9} max={10}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Seats', action: 'increment' }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(byLabel('Seats')).toMatchObject({ value: 10 });
  });
});

describe('calendar view follows picks the app takes later', () => {
  it('turns to the picked month once a transition commits it', async () => {
    function Due() {
      const [value, setValue] = React.useState(parseDate('2026-01-10'));
      return (
        <Calendar
          aria-label="Due"
          value={value}
          onChange={(next) => React.startTransition(() => setValue(next as typeof value))}
        />
      );
    }
    render(<Due />);
    await settle();
    const month = () => screen.getByRole('combobox', { name: 'Month' }).textContent;
    expect(month()).toBe('January');
    const result = await attempt([{ ref: live()[0].ref, action: 'setValue', args: ['2026-05-03'] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(month()).toBe('May');
  });

  it('a refused pick does not turn the calendar when the value changes to something else later', async () => {
    function Due() {
      const [value, setValue] = React.useState(parseDate('2026-01-10'));
      return (
        <>
          <Calendar aria-label="Due" value={value} onChange={() => undefined} />
          <button onClick={() => setValue(parseDate('2026-01-20'))}>Later</button>
        </>
      );
    }
    render(<Due />);
    await settle();
    const month = () => screen.getByRole('combobox', { name: 'Month' }).textContent;
    const ref = live().find((entry) => entry.label === 'Due')?.ref ?? '';
    const result = await attempt([{ ref, action: 'setValue', args: ['2026-05-03'] }]);
    expect(result.ok).toBe(false);
    act(() => screen.getByText('Later').click());
    await settle();
    expect(month()).toBe('January');
  });
});
