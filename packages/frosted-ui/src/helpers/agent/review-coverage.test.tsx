import { parseDate, parseDateTime } from '@internationalized/date';
import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';

import { AgentProvider } from '../../agent';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { Accordion } from '../../components/accordion';
import { AlertDialog } from '../../components/alert-dialog';
import { Autocomplete } from '../../components/autocomplete';
import { Button } from '../../components/button';
import { Checkbox } from '../../components/checkbox';
import { Combobox } from '../../components/combobox';
import { ContextMenu } from '../../components/context-menu';
import { DateField } from '../../components/date-field';
import { DatePicker } from '../../components/date-picker';
import { DateRangePicker } from '../../components/date-range-picker';
import { Dialog } from '../../components/dialog';
import { Drawer } from '../../components/drawer';
import { DropdownMenu } from '../../components/dropdown-menu';
import { Field } from '../../components/field';
import { NumberField } from '../../components/number-field';
import { OTPField } from '../../components/otp-field';
import { Popover } from '../../components/popover';
import { RadioGroup } from '../../components/radio-group';
import { Select } from '../../components/select';
import { Sheet } from '../../components/sheet';
import { Slider } from '../../components/slider';
import { Switch } from '../../components/switch';
import { Tabs } from '../../components/tabs';
import { TextField } from '../../components/text-field';
import { Toggle } from '../../components/toggle';
import { ToggleGroup } from '../../components/toggle-group';
import { Theme } from '../../theme';

const agent = createAgent({ allow: () => true });

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  window.HTMLElement.prototype.scrollIntoView ??= vi.fn();
  window.HTMLElement.prototype.hasPointerCapture ??= () => false;
  window.HTMLElement.prototype.releasePointerCapture ??= vi.fn();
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
const find = (component: string) => live().find((entry) => entry.component === component);
const byLabel = (label: string) => live().find((entry) => entry.label === label);
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const run = async (steps: Parameters<typeof agent.act>[0]['steps']) => {
  const result = await attempt(steps);
  expect(result.ok, result.error?.message).toBe(true);
  return result;
};
const labels = (component: string) => find(component)?.items?.map((item) => item.label);

const visibility = [
  { value: 'private', label: 'Private' },
  { value: 'internal', label: 'Internal' },
  { value: 'public', label: 'Public' },
];

// ---------------------------------------------------------------------------
// Select
// ---------------------------------------------------------------------------
describe('Select', () => {
  it('select: option groups are flattened and pickable', async () => {
    const onValueChange = vi.fn();
    const groups = [
      {
        value: 'fruit',
        items: [
          { value: 'apple', label: 'Apple' },
          { value: 'pear', label: 'Pear' },
        ],
      },
      { value: 'veg', items: [{ value: 'kale', label: 'Kale' }] },
    ];
    render(
      <Select.Root items={groups} onValueChange={onValueChange}>
        <Select.Trigger aria-label="Food" />
        <Select.Content>
          {groups.map((group) => (
            <Select.Group key={group.value}>
              <Select.GroupLabel>{group.value}</Select.GroupLabel>
              {group.items.map((item) => (
                <Select.Item key={item.value} value={item.value}>
                  {item.label}
                </Select.Item>
              ))}
            </Select.Group>
          ))}
        </Select.Content>
      </Select.Root>,
    );
    expect(labels('select')).toEqual(['Apple', 'Pear', 'Kale']);
    await run([{ ref: 'Food', action: 'setValue', args: ['Kale'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith('kale', expect.anything());
  });

  it('select: object values come back as the same object', async () => {
    const onValueChange = vi.fn();
    const plans = [
      { value: { id: 1 }, label: 'Starter' },
      { value: { id: 2 }, label: 'Growth' },
    ];
    render(
      <Select.Root items={plans} onValueChange={onValueChange}>
        <Select.Trigger aria-label="Plan" />
        <Select.Content>
          {plans.map((plan) => (
            <Select.Item key={plan.label} value={plan.value}>
              {plan.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>,
    );
    await run([{ ref: 'Plan', action: 'setValue', args: ['Growth'] }]);
    expect(onValueChange.mock.lastCall?.[0]).toBe(plans[1].value);
    expect(find('select')?.value).toBe(JSON.stringify({ id: 2 }));
  });

  it('select: record items ({value: label}) work', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root items={{ usd: 'US Dollar', eur: 'Euro' }} onValueChange={onValueChange}>
        <Select.Trigger aria-label="Currency" />
      </Select.Root>,
    );
    await run([{ ref: 'Currency', action: 'setValue', args: ['Euro'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith('eur', expect.anything());
  });

  it('select: JSX labels fall back to itemToStringLabel for object values', async () => {
    const onValueChange = vi.fn();
    const users = [
      { value: { id: 'u1', name: 'Alice' }, label: <b>Alice</b> },
      { value: { id: 'u2', name: 'Bob' }, label: <b>Bob</b> },
    ];
    render(
      <Select.Root
        items={users}
        itemToStringLabel={(user: { name: string }) => user.name}
        onValueChange={onValueChange}
      >
        <Select.Trigger aria-label="Assignee" />
      </Select.Root>,
    );
    expect(labels('select')).toEqual(['Alice', 'Bob']);
    await run([{ ref: 'Assignee', action: 'setValue', args: ['Bob'] }]);
    expect(onValueChange.mock.lastCall?.[0]).toBe(users[1].value);
  });

  it('select: clear resets to null', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root items={visibility} defaultValue="public" onValueChange={onValueChange}>
        <Select.Trigger aria-label="Visibility" />
      </Select.Root>,
    );
    await run([{ ref: 'Visibility', action: 'clear' }]);
    expect(onValueChange).toHaveBeenLastCalledWith(null, expect.anything());
  });

  it('select: a disabled item is refused', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root items={visibility} defaultValue="private" onValueChange={onValueChange}>
        <Select.Trigger aria-label="Visibility" />
        <Select.Content>
          {visibility.map((item) => (
            <Select.Item key={item.value} value={item.value} disabled={item.value === 'public'}>
              {item.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>,
    );
    const result = await attempt([{ ref: 'Visibility', action: 'setValue', args: ['Public'] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('select: works without the `items` prop (children only)', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root defaultValue="private" onValueChange={onValueChange}>
        <Select.Trigger aria-label="Visibility" />
        <Select.Content>
          {visibility.map((item) => (
            <Select.Item key={item.value} value={item.value}>
              {item.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>,
    );
    await run([{ ref: 'Visibility', action: 'setValue', args: ['Public'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith('public', expect.anything());
  });

  it('select: multiple selection is listed and settable', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root items={visibility} multiple defaultValue={[]} onValueChange={onValueChange}>
        <Select.Trigger aria-label="Visibility" />
      </Select.Root>,
    );
    expect(find('select')).toBeDefined();
    await run([{ ref: 'Visibility', action: 'setValue', args: [['Private', 'Public']] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(['private', 'public'], expect.anything());
  });

  it('select: a disabled Select is listed as disabled', () => {
    render(
      <Select.Root items={visibility} disabled>
        <Select.Trigger aria-label="Visibility" />
      </Select.Root>,
    );
    expect(find('select')).toMatchObject({ disabled: true, actions: [] });
  });

  it('select: inside a popover (filters) the agent opens first', async () => {
    const onValueChange = vi.fn();
    render(
      <Popover.Root>
        <Popover.Trigger>
          <Button>Filters</Button>
        </Popover.Trigger>
        <Popover.Content>
          <Select.Root items={visibility} onValueChange={onValueChange}>
            <Select.Trigger aria-label="Visibility" />
          </Select.Root>
        </Popover.Content>
      </Popover.Root>,
    );
    await run([
      { ref: 'Filters', action: 'setOpen', args: [true] },
      { ref: 'Visibility', action: 'setValue', args: ['Internal'] },
    ]);
    expect(onValueChange).toHaveBeenLastCalledWith('internal', expect.anything());
  });
});

// ---------------------------------------------------------------------------
// Combobox / Autocomplete
// ---------------------------------------------------------------------------
describe('Combobox and Autocomplete', () => {
  const users = [
    { id: 'u1', name: 'Alice' },
    { id: 'u2', name: 'Bob' },
  ];

  it('combobox: object items labelled by itemToStringLabel', async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <label htmlFor="owner">Owner</label>
        <Combobox.Root items={users} itemToStringLabel={(user) => user.name} onValueChange={onValueChange}>
          <Combobox.Input id="owner" />
          <Combobox.Content>
            <Combobox.List>
              {(user: (typeof users)[number]) => (
                <Combobox.Item key={user.id} value={user}>
                  {user.name}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Content>
        </Combobox.Root>
      </>,
    );
    expect(labels('combobox')).toEqual(['Alice', 'Bob']);
    await run([{ ref: 'Owner', action: 'setValue', args: ['Bob'] }]);
    expect(onValueChange.mock.lastCall?.[0]).toBe(users[1]);
  });

  it('combobox: grouped string items are flattened', async () => {
    const onValueChange = vi.fn();
    const groups = [
      { value: 'Fruits', items: ['Apple', 'Pear'] },
      { value: 'Veg', items: ['Kale'] },
    ];
    render(
      <>
        <label htmlFor="food">Food</label>
        <Combobox.Root items={groups} onValueChange={onValueChange}>
          <Combobox.Input id="food" />
        </Combobox.Root>
      </>,
    );
    expect(labels('combobox')).toEqual(['Apple', 'Pear', 'Kale']);
    await run([{ ref: 'Food', action: 'setValue', args: ['Kale'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith('Kale', expect.anything());
  });

  it('combobox: multiple selection is listed and settable', async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <label htmlFor="tags">Tags</label>
        <Combobox.Root items={['Bug', 'Feature', 'Docs']} multiple onValueChange={onValueChange}>
          <Combobox.Input id="tags" />
        </Combobox.Root>
      </>,
    );
    expect(find('combobox')).toBeDefined();
    await run([{ ref: 'Tags', action: 'setValue', args: [['Bug', 'Docs']] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(['Bug', 'Docs'], expect.anything());
  });

  it('combobox without items (async search): types the query with setQuery', async () => {
    const onInputValueChange = vi.fn();
    render(
      <>
        <label htmlFor="member">Member</label>
        <Combobox.Root onInputValueChange={onInputValueChange}>
          <Combobox.Input id="member" />
        </Combobox.Root>
      </>,
    );
    expect(byLabel('Member')).toMatchObject({ component: 'combobox' });
    expect(byLabel('Member')?.actions).toContain('setQuery');
    await run([{ ref: 'Member', action: 'setQuery', args: ['ali'] }]);
    expect(onInputValueChange).toHaveBeenLastCalledWith('ali', expect.anything());
  });

  it('combobox without items: can pick a result after searching', async () => {
    const onValueChange = vi.fn();
    function AsyncSearch() {
      const [results, setResults] = React.useState<string[]>([]);
      return (
        <>
          <label htmlFor="member">Member</label>
          <Combobox.Root
            onInputValueChange={(query) => setResults(query ? ['Alice', 'Alina'] : [])}
            onValueChange={onValueChange}
          >
            <Combobox.Input id="member" />
            <Combobox.Content>
              <Combobox.List>
                {results.map((name) => (
                  <Combobox.Item key={name} value={name}>
                    {name}
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Content>
          </Combobox.Root>
        </>
      );
    }
    render(<AsyncSearch />);
    await run([
      { ref: 'Member', action: 'setQuery', args: ['ali'] },
      { ref: 'Member', action: 'setValue', args: ['Alina'] },
    ]);
    expect(onValueChange).toHaveBeenLastCalledWith('Alina', expect.anything());
    expect(byLabel('Member')).toMatchObject({ open: false });
  });

  it('autocomplete: listed as a text input and types its value', async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <label htmlFor="city">City</label>
        <Autocomplete.Root items={['Paris', 'Prague']} onValueChange={onValueChange}>
          <Autocomplete.Input id="city" />
        </Autocomplete.Root>
      </>,
    );
    expect(byLabel('City')).toMatchObject({ component: 'input' });
    await run([{ ref: 'City', action: 'setValue', args: ['Prague'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith('Prague', expect.anything());
  });

  it('autocomplete: suggestions are listed as items', () => {
    render(
      <>
        <label htmlFor="city">City</label>
        <Autocomplete.Root items={['Paris', 'Prague']}>
          <Autocomplete.Input id="city" />
        </Autocomplete.Root>
      </>,
    );
    expect(byLabel('City')?.items?.map((item) => item.label)).toEqual(['Paris', 'Prague']);
  });
});

// ---------------------------------------------------------------------------
// Radio / Toggle group / Tabs / Accordion
// ---------------------------------------------------------------------------
describe('choices with disabled items', () => {
  it('radio: a disabled radio is refused', async () => {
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
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('radio: non-string (number) values round-trip', async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup.Root aria-label="Seats" defaultValue={1} onValueChange={onValueChange}>
        <RadioGroup.Item value={1}>One</RadioGroup.Item>
        <RadioGroup.Item value={5}>Five</RadioGroup.Item>
      </RadioGroup.Root>,
    );
    await run([{ ref: 'Seats', action: 'setValue', args: ['Five'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(5, expect.anything());
  });

  it('radio: a disabled group is listed as disabled', () => {
    render(
      <RadioGroup.Root aria-label="Plan" disabled>
        <RadioGroup.Item value="free">Free</RadioGroup.Item>
      </RadioGroup.Root>,
    );
    expect(find('radio')).toMatchObject({ disabled: true });
  });

  it('toggle-group: a disabled toggle is refused', async () => {
    const onValueChange = vi.fn();
    render(
      <ToggleGroup aria-label="Formatting" multiple onValueChange={onValueChange}>
        <Toggle value="bold">Bold</Toggle>
        <Toggle value="italic" disabled>
          Italic
        </Toggle>
      </ToggleGroup>,
    );
    const result = await attempt([{ ref: 'Formatting', action: 'toggle', args: ['Italic'] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('toggle-group: single-select group toggles one item', async () => {
    const onValueChange = vi.fn();
    render(
      <ToggleGroup aria-label="Align" defaultValue={['left']} onValueChange={onValueChange}>
        <Toggle value="left">Left</Toggle>
        <Toggle value="right">Right</Toggle>
      </ToggleGroup>,
    );
    await run([{ ref: 'Align', action: 'toggle', args: ['Right'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(['right'], expect.anything());
  });

  it('tabs: a disabled tab is refused', async () => {
    const onValueChange = vi.fn();
    render(
      <Tabs.Root defaultValue="general" onValueChange={onValueChange}>
        <Tabs.List aria-label="Settings">
          <Tabs.Trigger value="general">General</Tabs.Trigger>
          <Tabs.Trigger value="billing" disabled>
            Billing
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );
    const result = await attempt([{ ref: 'Settings', action: 'setValue', args: ['Billing'] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('tabs: a field in a closed tab is revealed and filled', async () => {
    const onChange = vi.fn();
    render(
      <Tabs.Root defaultValue="general">
        <Tabs.List aria-label="Settings">
          <Tabs.Trigger value="general">General</Tabs.Trigger>
          <Tabs.Trigger value="billing">Billing</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="general">
          <TextField.Input aria-label="Name" />
        </Tabs.Content>
        <Tabs.Content value="billing">
          <TextField.Input aria-label="Tax ID" onChange={(event) => onChange(event.target.value)} />
        </Tabs.Content>
      </Tabs.Root>,
    );
    await run([{ ref: 'Tax ID', action: 'setValue', args: ['DE123'] }]);
    expect(onChange).toHaveBeenLastCalledWith('DE123');
  });

  it('accordion: multiple sections open together, and open() adds one', async () => {
    const onValueChange = vi.fn();
    render(
      <Accordion.Root multiple onValueChange={onValueChange} aria-label="FAQ">
        {['Shipping', 'Returns', 'Payments'].map((name) => (
          <Accordion.Item key={name} value={name.toLowerCase()}>
            <Accordion.Trigger>{name}</Accordion.Trigger>
            <Accordion.Content>{name} body</Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>,
    );
    expect(find('accordion')).toMatchObject({ multiple: true });
    await run([{ ref: 'accordion', action: 'setValue', args: [['Shipping', 'Returns']] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(['shipping', 'returns'], expect.anything());
    await run([{ ref: 'accordion', action: 'open', args: ['Payments'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(['shipping', 'returns', 'payments'], expect.anything());
  });

  it('accordion: a field in a closed section is revealed and filled', async () => {
    const onChange = vi.fn();
    render(
      <Accordion.Root>
        <Accordion.Item value="advanced">
          <Accordion.Trigger>Advanced</Accordion.Trigger>
          <Accordion.Content>
            <TextField.Input aria-label="Webhook URL" onChange={(event) => onChange(event.target.value)} />
          </Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>,
    );
    await run([{ ref: 'Webhook URL', action: 'setValue', args: ['https://x.io'] }]);
    expect(onChange).toHaveBeenLastCalledWith('https://x.io');
  });

  it('accordion: a disabled section is refused', async () => {
    const onValueChange = vi.fn();
    render(
      <Accordion.Root onValueChange={onValueChange}>
        <Accordion.Item value="a">
          <Accordion.Trigger>Open</Accordion.Trigger>
          <Accordion.Content>a</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item value="b" disabled>
          <Accordion.Trigger>Locked</Accordion.Trigger>
          <Accordion.Content>b</Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>,
    );
    const result = await attempt([{ ref: 'accordion', action: 'open', args: ['Locked'] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Checkbox / Switch
// ---------------------------------------------------------------------------
describe('Checkbox and Switch', () => {
  it('checkbox: indeterminate is visible in the snapshot', () => {
    render(
      <Checkbox indeterminate aria-label="Select all">
        Select all
      </Checkbox>,
    );
    expect(find('checkbox')).toMatchObject({ checked: 'indeterminate' });
  });

  it('checkbox: disabled is listed as disabled and refused', async () => {
    const onCheckedChange = vi.fn();
    render(
      <Checkbox disabled onCheckedChange={onCheckedChange}>
        Terms
      </Checkbox>,
    );
    expect(find('checkbox')).toMatchObject({ disabled: true });
    const result = await attempt([{ ref: 'Terms', action: 'setChecked', args: [true] }]);
    expect(result.ok).toBe(false);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('switch: checks and unchecks', async () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Notifications" onCheckedChange={onCheckedChange} />);
    await run([{ ref: 'Notifications', action: 'setChecked', args: [true] }]);
    expect(onCheckedChange).toHaveBeenLastCalledWith(true, expect.anything());
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });

  it('switch: disabled is refused', async () => {
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Notifications" disabled onCheckedChange={onCheckedChange} />);
    const result = await attempt([{ ref: 'Notifications', action: 'setChecked', args: [true] }]);
    expect(result.ok).toBe(false);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// NumberField / Slider
// ---------------------------------------------------------------------------
describe('NumberField and Slider', () => {
  it('number: increment and decrement use step', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={10} step={5} min={0} max={20} onValueChange={onValueChange}>
        <NumberField.Input aria-label="Price" />
      </NumberField.Root>,
    );
    expect(find('number-input')).toMatchObject({ step: 5 });
    await run([{ ref: 'Price', action: 'increment' }]);
    expect(onValueChange).toHaveBeenLastCalledWith(15, expect.anything());
    await run([{ ref: 'Price', action: 'decrement' }]);
    expect(onValueChange).toHaveBeenLastCalledWith(10, expect.anything());
  });

  it('number: decimal step has no float drift', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={0.2} step={0.1} onValueChange={onValueChange}>
        <NumberField.Input aria-label="Rate" />
      </NumberField.Root>,
    );
    await run([{ ref: 'Rate', action: 'increment' }]);
    expect(onValueChange).toHaveBeenLastCalledWith(0.3, expect.anything());
  });

  it('number: setValue off-step is accepted as typed (like a person typing)', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={10} step={5} onValueChange={onValueChange}>
        <NumberField.Input aria-label="Price" />
      </NumberField.Root>,
    );
    await run([{ ref: 'Price', action: 'setValue', args: [7] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(7, expect.anything());
  });

  it('number: disabled is refused', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberField.Root defaultValue={1} disabled onValueChange={onValueChange}>
        <NumberField.Input aria-label="Qty" />
      </NumberField.Root>,
    );
    const result = await attempt([{ ref: 'Qty', action: 'setValue', args: [3] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('slider: range (two thumbs) sets both ends', async () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Price range" defaultValue={[20, 80]} onValueChange={onValueChange} />);
    expect(find('slider')).toMatchObject({ value: [20, 80] });
    await run([{ ref: 'Price range', action: 'setValue', args: [[30, 70]] }]);
    expect(onValueChange).toHaveBeenLastCalledWith([30, 70], expect.anything());
  });

  it('slider: range refuses a single number with a helpful message', async () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Price range" defaultValue={[20, 80]} onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Price range', action: 'setValue', args: [50] }]);
    expect(result.error?.message).toMatch(/list of 2 numbers/);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('slider: outside min/max is refused', async () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Volume" min={0} max={10} defaultValue={5} onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Volume', action: 'setValue', args: [50] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('number: a change by the agent commits, as leaving the field does', async () => {
    const onValueCommitted = vi.fn();
    render(
      <NumberField.Root defaultValue={1} onValueCommitted={onValueCommitted}>
        <NumberField.Input aria-label="Seats" />
      </NumberField.Root>,
    );
    await run([{ ref: 'Seats', action: 'setValue', args: [4] }]);
    expect(onValueCommitted).toHaveBeenLastCalledWith(4, expect.objectContaining({ source: 'agent' }));
  });

  it('slider: a change by the agent commits, as releasing the thumb does', async () => {
    const onValueCommitted = vi.fn();
    render(<Slider aria-label="Volume" defaultValue={5} onValueCommitted={onValueCommitted} />);
    await run([{ ref: 'Volume', action: 'setValue', args: [7] }]);
    expect(onValueCommitted).toHaveBeenLastCalledWith(7, expect.objectContaining({ source: 'agent' }));
  });

  it('slider: steps count from min', async () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Odd" min={1} max={9} step={2} defaultValue={1} onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Odd', action: 'setValue', args: [4] }]);
    expect(result.error?.message).toMatch(/took 5, not 4/);
    expect(onValueChange).toHaveBeenLastCalledWith(5, expect.anything());
  });

  it('slider: disabled is refused', async () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Volume" disabled defaultValue={5} onValueChange={onValueChange} />);
    const result = await attempt([{ ref: 'Volume', action: 'setValue', args: [6] }]);
    expect(result.ok).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Menus
// ---------------------------------------------------------------------------
describe('DropdownMenu and ContextMenu', () => {
  function RowMenu(props: {
    onRename?: () => void;
    onArchive?: () => void;
    onDelete?: () => void;
    onShowArchived?: (checked: boolean) => void;
    onSort?: (value: unknown) => void;
  }) {
    return (
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <Button>Actions</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item onClick={props.onRename}>Rename</DropdownMenu.Item>
          <DropdownMenu.Item disabled onClick={props.onDelete}>
            Delete
          </DropdownMenu.Item>
          <DropdownMenu.CheckboxItem onCheckedChange={props.onShowArchived}>Show archived</DropdownMenu.CheckboxItem>
          <DropdownMenu.RadioGroup defaultValue="newest" onValueChange={props.onSort}>
            <DropdownMenu.RadioItem value="newest">Newest</DropdownMenu.RadioItem>
            <DropdownMenu.RadioItem value="oldest">Oldest</DropdownMenu.RadioItem>
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger>Move to</DropdownMenu.SubTrigger>
            <DropdownMenu.SubContent>
              <DropdownMenu.Item onClick={props.onArchive}>Archive folder</DropdownMenu.Item>
            </DropdownMenu.SubContent>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    );
  }

  it('dropdown: lists the menu by its trigger', () => {
    render(<RowMenu />);
    expect(find('menu')).toMatchObject({ label: 'Actions', open: false });
  });

  it('dropdown: presses a plain item', async () => {
    const onRename = vi.fn();
    render(<RowMenu onRename={onRename} />);
    await run([{ ref: 'Actions', action: 'press', args: ['Rename'] }]);
    expect(onRename).toHaveBeenCalledTimes(1);
  });

  it('dropdown: a disabled item is refused', async () => {
    const onDelete = vi.fn();
    render(<RowMenu onDelete={onDelete} />);
    const result = await attempt([{ ref: 'Actions', action: 'press', args: ['Delete'] }]);
    expect(result.ok).toBe(false);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('dropdown: presses a checkbox item', async () => {
    const onShowArchived = vi.fn();
    render(<RowMenu onShowArchived={onShowArchived} />);
    await run([{ ref: 'Actions', action: 'press', args: ['Show archived'] }]);
    expect(onShowArchived).toHaveBeenLastCalledWith(true, expect.anything());
  });

  it('dropdown: presses a radio item', async () => {
    const onSort = vi.fn();
    render(<RowMenu onSort={onSort} />);
    await run([{ ref: 'Actions', action: 'press', args: ['Oldest'] }]);
    expect(onSort).toHaveBeenLastCalledWith('oldest', expect.anything());
  });

  it.fails('known limitation, as in ui-sdk: checkbox and radio item state is not read while the menu is closed', () => {
    render(<RowMenu />);
    const entry = find('menu') as Record<string, unknown> | undefined;
    expect(JSON.stringify(entry)).toMatch(/Newest/);
  });

  it('dropdown: presses an item inside a submenu', async () => {
    const onArchive = vi.fn();
    render(<RowMenu onArchive={onArchive} />);
    expect(byLabel('Move to')).toBeUndefined();
    await run([
      { ref: 'Actions', action: 'setOpen', args: [true] },
      { ref: 'Move to', action: 'press', args: ['Archive folder'] },
    ]);
    expect(onArchive).toHaveBeenCalledTimes(1);
  });

  it('dropdown: a menu with a detached `handle` trigger is listed', () => {
    const handle = DropdownMenu.createHandle();
    render(
      <>
        <DropdownMenu.Trigger handle={handle}>
          <Button>More</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Root handle={handle}>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Rename</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </>,
    );
    expect(find('menu')).toBeDefined();
  });

  it('context menu: presses a checkbox item on a row', async () => {
    const onPin = vi.fn();
    render(
      <ContextMenu.Root>
        <ContextMenu.Trigger>
          <div>Invoice #42</div>
        </ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.CheckboxItem onCheckedChange={onPin}>Pinned</ContextMenu.CheckboxItem>
        </ContextMenu.Content>
      </ContextMenu.Root>,
    );
    await run([{ ref: 'Invoice #42', action: 'press', args: ['Pinned'] }]);
    expect(onPin).toHaveBeenLastCalledWith(true, expect.anything());
  });

  it('context menu: presses an item in a submenu', async () => {
    const onMove = vi.fn();
    render(
      <ContextMenu.Root>
        <ContextMenu.Trigger>
          <div>Invoice #42</div>
        </ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Sub>
            <ContextMenu.SubTrigger>Move</ContextMenu.SubTrigger>
            <ContextMenu.SubContent>
              <ContextMenu.Item onClick={onMove}>Paid folder</ContextMenu.Item>
            </ContextMenu.SubContent>
          </ContextMenu.Sub>
        </ContextMenu.Content>
      </ContextMenu.Root>,
    );
    await run([
      { ref: 'Invoice #42', action: 'setOpen', args: [true] },
      { ref: 'Move', action: 'press', args: ['Paid folder'] },
    ]);
    expect(onMove).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// Popups and reveal
// ---------------------------------------------------------------------------
describe('dialogs, drawers, sheets, popovers', () => {
  function ReasonDialog({
    onChange,
    onOpenChange,
  }: {
    onChange?: (v: string) => void;
    onOpenChange?: (o: boolean) => void;
  }) {
    return (
      <Dialog.Root onOpenChange={onOpenChange}>
        <Dialog.Trigger>
          <Button>Refund</Button>
        </Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Title>Refund payment</Dialog.Title>
          <TextField.Input aria-label="Reason" onChange={(event) => onChange?.(event.target.value)} />
          <Dialog.Close>
            <Button>Cancel</Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Root>
    );
  }

  it('dialog: opens and closes with setOpen', async () => {
    const onOpenChange = vi.fn();
    render(<ReasonDialog onOpenChange={onOpenChange} />);
    expect(find('dialog')).toMatchObject({ label: 'Refund', open: false });
    await run([{ ref: 'Refund', action: 'setOpen', args: [true] }]);
    expect(onOpenChange).toHaveBeenLastCalledWith(true, expect.anything());
    await run([{ ref: 'dialog', action: 'setOpen', args: [false] }]);
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything());
  });

  it('dialog: a field is reachable after opening it in the same act call', async () => {
    const onChange = vi.fn();
    render(<ReasonDialog onChange={onChange} />);
    await run([
      { ref: 'Refund', action: 'setOpen', args: [true] },
      { ref: 'Reason', action: 'setValue', args: ['Duplicate'] },
    ]);
    expect(onChange).toHaveBeenLastCalledWith('Duplicate');
  });

  it('dialog: is opened on purpose, not to reach a field inside, as in ui-sdk', async () => {
    const onChange = vi.fn();
    render(<ReasonDialog onChange={onChange} />);
    const result = await attempt([{ ref: 'Reason', action: 'setValue', args: ['Duplicate'] }]);
    expect(result.ok).toBe(false);
    expect(find('dialog')).toMatchObject({ open: false });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('dialog: lists its title', async () => {
    render(<ReasonDialog />);
    await run([{ ref: 'Refund', action: 'setOpen', args: [true] }]);
    expect(JSON.stringify(find('dialog'))).toMatch(/Refund payment/);
  });

  it('dialog: a detached `handle` trigger opens it', async () => {
    const handle = Dialog.createHandle();
    const onOpenChange = vi.fn();
    render(
      <>
        <Dialog.Trigger handle={handle}>
          <Button>Invite</Button>
        </Dialog.Trigger>
        <Dialog.Root handle={handle} onOpenChange={onOpenChange}>
          <Dialog.Content>
            <Dialog.Title>Invite people</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    expect(find('dialog')).toMatchObject({ label: 'Invite', open: false });
    await run([{ ref: 'Invite', action: 'setOpen', args: [true] }]);
    expect(onOpenChange).toHaveBeenLastCalledWith(true, expect.anything());
  });

  it('alert dialog: opens from its trigger and presses the action', async () => {
    const onConfirm = vi.fn();
    render(
      <AlertDialog.Root>
        <AlertDialog.Trigger>
          <Button>Cancel subscription</Button>
        </AlertDialog.Trigger>
        <AlertDialog.Content>
          <AlertDialog.Title>Are you sure?</AlertDialog.Title>
          <AlertDialog.Cancel>
            <Button>Keep</Button>
          </AlertDialog.Cancel>
          <AlertDialog.Action>
            <Button onClick={onConfirm}>Yes, cancel</Button>
          </AlertDialog.Action>
        </AlertDialog.Content>
      </AlertDialog.Root>,
    );
    expect(find('alert-dialog')).toMatchObject({ label: 'Cancel subscription' });
    await run([{ ref: 'Cancel subscription', action: 'press', args: ['Yes, cancel'] }]);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('sheet: opens and presses a button inside', async () => {
    const onSave = vi.fn();
    render(
      <Sheet.Root>
        <Sheet.Trigger>
          <Button>Edit member</Button>
        </Sheet.Trigger>
        <Sheet.Content>
          <Sheet.Title>Member</Sheet.Title>
          <Button onClick={onSave}>Save member</Button>
        </Sheet.Content>
      </Sheet.Root>,
    );
    expect(byLabel('Edit member')).toMatchObject({ component: 'drawer' });
    await run([{ ref: 'Edit member', action: 'press', args: ['Save member'] }]);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('drawer: is opened on purpose, then its field is filled', async () => {
    const onChange = vi.fn();
    render(
      <Drawer.Root>
        <Drawer.Trigger>
          <Button>Details</Button>
        </Drawer.Trigger>
        <Drawer.Content>
          <Drawer.Title>Order</Drawer.Title>
          <TextField.Input aria-label="Tracking number" onChange={(event) => onChange(event.target.value)} />
        </Drawer.Content>
      </Drawer.Root>,
    );
    expect((await attempt([{ ref: 'Tracking number', action: 'setValue', args: ['1Z999'] }])).ok).toBe(false);
    await run([
      { ref: 'Details', action: 'setOpen', args: [true] },
      { ref: 'Tracking number', action: 'setValue', args: ['1Z999'] },
    ]);
    expect(onChange).toHaveBeenLastCalledWith('1Z999');
  });

  it('popover: the agent opens it, then fills a field inside', async () => {
    const onChange = vi.fn();
    render(
      <Popover.Root>
        <Popover.Trigger>
          <Button>Filters</Button>
        </Popover.Trigger>
        <Popover.Content>
          <TextField.Input aria-label="Min amount" onChange={(event) => onChange(event.target.value)} />
        </Popover.Content>
      </Popover.Root>,
    );
    await run([
      { ref: 'Filters', action: 'setOpen', args: [true] },
      { ref: 'Min amount', action: 'setValue', args: ['100'] },
    ]);
    expect(onChange).toHaveBeenLastCalledWith('100');
  });

  it('tabs inside a dialog: open dialog, then reveal a closed tab field', async () => {
    const onChange = vi.fn();
    render(
      <Dialog.Root>
        <Dialog.Trigger>
          <Button>Settings</Button>
        </Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Title>Settings</Dialog.Title>
          <Tabs.Root defaultValue="a">
            <Tabs.List aria-label="Sections">
              <Tabs.Trigger value="a">Profile</Tabs.Trigger>
              <Tabs.Trigger value="b">Security</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="a">profile</Tabs.Content>
            <Tabs.Content value="b">
              <TextField.Input aria-label="Recovery email" onChange={(event) => onChange(event.target.value)} />
            </Tabs.Content>
          </Tabs.Root>
        </Dialog.Content>
      </Dialog.Root>,
    );
    await run([
      { ref: 'Settings', action: 'setOpen', args: [true] },
      { ref: 'Recovery email', action: 'setValue', args: ['me@x.io'] },
    ]);
    expect(onChange).toHaveBeenLastCalledWith('me@x.io');
  });
});

// ---------------------------------------------------------------------------
// OTP / Button
// ---------------------------------------------------------------------------
describe('OTP field and buttons', () => {
  it('otp: fills the code and redacts it', async () => {
    const onChange = vi.fn();
    render(
      <OTPField.Root
        aria-label="Verification code"
        maxLength={6}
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
    expect(byLabel('Verification code')).toMatchObject({ component: 'input' });
    await run([{ ref: 'Verification code', action: 'setValue', args: ['123456'] }]);
    expect(onChange).toHaveBeenLastCalledWith('123456');
    expect(byLabel('Verification code')?.value).toBe('[redacted]');
  });

  it('button: disabled is listed disabled and refused', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Publish
      </Button>,
    );
    expect(byLabel('Publish')).toMatchObject({ disabled: true });
    const result = await attempt([{ ref: 'Publish', action: 'press' }]);
    expect(result.ok).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('button: loading is refused', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Publish
      </Button>,
    );
    const result = await attempt([{ ref: 'Publish', action: 'press' }]);
    expect(result.ok).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Dates and fields
// ---------------------------------------------------------------------------
describe('dates and fields', () => {
  it('date picker: reads and sets an ISO day, handing the app a date value', async () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Start date" defaultValue={parseDate('2026-01-01')} onChange={onChange} />);
    expect(live().map((entry) => entry.component)).toEqual(['date-picker']);
    expect(byLabel('Start date')).toMatchObject({ value: '2026-01-01' });
    await run([{ ref: 'Start date', action: 'setValue', args: ['2026-02-01'] }]);
    expect(onChange.mock.lastCall?.[0]?.toString()).toBe('2026-02-01');
    expect(byLabel('Start date')).toMatchObject({ value: '2026-02-01' });
  });

  it('date picker: keeps the time of day of a date with a time', async () => {
    const onChange = vi.fn();
    render(
      <DatePicker
        aria-label="Starts"
        defaultValue={parseDateTime('2026-01-01T09:30')}
        granularity="minute"
        onChange={onChange}
      />,
    );
    await run([{ ref: 'Starts', action: 'setValue', args: ['2026-02-01'] }]);
    expect(onChange.mock.lastCall?.[0]?.toString()).toBe('2026-02-01T09:30:00');
  });

  it('date picker: refuses days outside its bounds and malformed ones', async () => {
    const onChange = vi.fn();
    render(
      <DatePicker
        aria-label="Start date"
        minValue={parseDate('2026-01-01')}
        maxValue={parseDate('2026-12-31')}
        onChange={onChange}
      />,
    );
    expect((await attempt([{ ref: 'Start date', action: 'setValue', args: ['2027-01-01'] }])).ok).toBe(false);
    expect((await attempt([{ ref: 'Start date', action: 'setValue', args: ['next tuesday'] }])).ok).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('date picker: a disabled one is refused', async () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Start date" isDisabled onChange={onChange} />);
    expect((await attempt([{ ref: 'Start date', action: 'setValue', args: ['2026-02-01'] }])).ok).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('date field: sets an ISO day by its label', async () => {
    const onChange = vi.fn();
    render(<DateField aria-label="Due date" onChange={onChange} />);
    await run([{ ref: 'Due date', action: 'setValue', args: ['2026-03-04'] }]);
    expect(onChange.mock.lastCall?.[0]?.toString()).toBe('2026-03-04');
  });

  it('date range picker: sets [start, end] and refuses a backwards range', async () => {
    const onChange = vi.fn();
    render(<DateRangePicker aria-label="Stay" onChange={onChange} />);
    expect(live().map((entry) => entry.component)).toEqual(['date-picker']);
    expect((await attempt([{ ref: 'Stay', action: 'setValue', args: [['2026-04-05', '2026-04-01']] }])).ok).toBe(false);
    await run([{ ref: 'Stay', action: 'setValue', args: [['2026-04-01', '2026-04-05']] }]);
    const range = onChange.mock.lastCall?.[0];
    expect([range?.start.toString(), range?.end.toString()]).toEqual(['2026-04-01', '2026-04-05']);
  });

  it('field: lists the error messages base-ui shows, and none when valid', async () => {
    const { rerender } = render(
      <Field.Root invalid>
        <Field.Label>Email</Field.Label>
        <Field.Control />
        <Field.Error match>Enter a valid email</Field.Error>
      </Field.Root>,
    );
    await act(() => Promise.resolve());
    expect(byLabel('Email')).toMatchObject({ component: 'input' });
    expect(find('field')).toMatchObject({ errors: ['Enter a valid email'] });
    rerender(
      <AgentProvider>
        <Theme>
          <Field.Root invalid={false}>
            <Field.Label>Email</Field.Label>
            <Field.Control />
            <Field.Error match="valueMissing">Enter a valid email</Field.Error>
          </Field.Root>
        </Theme>
      </AgentProvider>,
    );
    await act(() => Promise.resolve());
    expect(find('field')).toBeUndefined();
  });
});
