import { cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';

import { AgentProvider } from '../../agent';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { Combobox } from '../../components/combobox';
import { ContextMenu } from '../../components/context-menu';
import { Drawer } from '../../components/drawer';
import { NumberField } from '../../components/number-field';
import { RadioButtonGroup } from '../../components/radio-button-group';
import { RadioGroup } from '../../components/radio-group';
import { SegmentedControl } from '../../components/segmented-control';
import { SegmentedControlRadioGroup } from '../../components/segmented-control-radio-group';
import { Slider } from '../../components/slider';
import { TextArea } from '../../components/text-area';
import { Toggle } from '../../components/toggle';
import { ToggleGroup } from '../../components/toggle-group';
import { Theme } from '../../theme';

const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper: AgentProvider });

const agent = createAgent({ allow: () => true });

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView ??= vi.fn();
  window.HTMLElement.prototype.hasPointerCapture ??= () => false;
  window.HTMLElement.prototype.releasePointerCapture ??= vi.fn();
  window.Element.prototype.getAnimations ??= () => [];
  window.ResizeObserver ??= class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  };
});

afterEach(cleanup);

const renderInTheme = (ui: React.ReactElement) => render(<Theme>{ui}</Theme>);

const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const find = (component: string) => live().find((entry) => entry.component === component);
const run = async (steps: Parameters<typeof agent.act>[0]['steps']) => {
  const result = await agent.act({ steps });
  expect(result.ok, result.error?.message).toBe(true);
  return result;
};
const labels = (component: string) => find(component)?.items?.map((item) => item.label);

describe('agent bridge: choices', () => {
  it('RadioGroup: lists its options and picks one by label', async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup.Root aria-label="Plan" defaultValue="free" onValueChange={onValueChange}>
        <RadioGroup.Item value="free">Free</RadioGroup.Item>
        <RadioGroup.Item value="pro">Pro</RadioGroup.Item>
      </RadioGroup.Root>,
    );
    expect(find('radio')).toMatchObject({ label: 'Plan', value: 'free' });
    expect(labels('radio')).toEqual(['Free', 'Pro']);

    await run([{ ref: 'Plan', action: 'setValue', args: ['Pro'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith('pro', expect.anything());
    expect(screen.getAllByRole('radio')[1]).toHaveAttribute('aria-checked', 'true');
  });

  it('RadioButtonGroup and SegmentedControlRadioGroup pick by label', async () => {
    const onBilling = vi.fn();
    const onView = vi.fn();
    render(
      <>
        <RadioButtonGroup.Root aria-label="Billing" onValueChange={onBilling}>
          <RadioButtonGroup.Item value="monthly">
            <div>Monthly</div>
          </RadioButtonGroup.Item>
          <RadioButtonGroup.Item value="yearly">
            <div>Yearly</div>
          </RadioButtonGroup.Item>
        </RadioButtonGroup.Root>
        <SegmentedControlRadioGroup.Root aria-label="View" defaultValue="list" onValueChange={onView}>
          <SegmentedControlRadioGroup.Item value="list">List</SegmentedControlRadioGroup.Item>
          <SegmentedControlRadioGroup.Item value="grid">Grid</SegmentedControlRadioGroup.Item>
        </SegmentedControlRadioGroup.Root>
      </>,
    );
    await run([
      { ref: 'Billing', action: 'setValue', args: ['Yearly'] },
      { ref: 'View', action: 'setValue', args: ['Grid'] },
    ]);
    expect(onBilling).toHaveBeenLastCalledWith('yearly', expect.anything());
    expect(onView).toHaveBeenLastCalledWith('grid', expect.anything());
  });

  it('SegmentedControl: switches by label', async () => {
    const onValueChange = vi.fn();
    render(
      <SegmentedControl.Root defaultValue="day" onValueChange={onValueChange}>
        <SegmentedControl.List aria-label="Range">
          <SegmentedControl.Trigger value="day">Day</SegmentedControl.Trigger>
          <SegmentedControl.Trigger value="week">Week</SegmentedControl.Trigger>
        </SegmentedControl.List>
      </SegmentedControl.Root>,
    );
    expect(find('segmented-control')).toMatchObject({ label: 'Range', value: 'day' });

    await run([{ ref: 'Range', action: 'setValue', args: ['Week'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith('week', expect.anything());
  });

  it('ToggleGroup: its toggles are its items, not components of their own', async () => {
    const onValueChange = vi.fn();
    render(
      <ToggleGroup aria-label="Formatting" multiple onValueChange={onValueChange}>
        <Toggle value="bold">Bold</Toggle>
        <Toggle value="italic" aria-label="Italic">
          <svg />
        </Toggle>
      </ToggleGroup>,
    );
    // ui-sdk names a toggle group `toggle`, as a lone toggle, so the group is the one toggle listed.
    expect(live().map((entry) => [entry.component, entry.label])).toEqual([['toggle', 'Formatting']]);
    expect(labels('toggle')).toEqual(['Bold', 'Italic']);

    await run([{ ref: 'Formatting', action: 'setValue', args: [['Bold', 'Italic']] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(['bold', 'italic'], expect.anything());
  });

  it('Toggle: a lone toggle is pressed', async () => {
    const onPressedChange = vi.fn();
    render(<Toggle onPressedChange={onPressedChange}>Mute</Toggle>);
    await run([{ ref: 'Mute', action: 'setPressed', args: [true] }]);
    expect(onPressedChange).toHaveBeenLastCalledWith(true, expect.anything());
    expect(screen.getByRole('button', { name: 'Mute' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('Combobox: picks an item by label instead of typing', async () => {
    const fruits = ['Apple', 'Banana', 'Cherry'];
    const onValueChange = vi.fn();
    renderInTheme(
      <>
        <label htmlFor="fruit">Fruit</label>
        <Combobox.Root items={fruits} onValueChange={onValueChange}>
          <Combobox.Input id="fruit" />
          <Combobox.Content>
            <Combobox.List>{(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}</Combobox.List>
          </Combobox.Content>
        </Combobox.Root>
      </>,
    );
    expect(live().filter((entry) => entry.component === 'input')).toEqual([]);
    expect(labels('combobox')).toEqual(fruits);

    await run([{ ref: 'Fruit', action: 'setValue', args: ['Banana'] }]);
    expect(onValueChange).toHaveBeenLastCalledWith('Banana', expect.anything());
  });
});

describe('agent bridge: numbers and text', () => {
  it('NumberField: sets, steps and keeps to min and max', async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <label htmlFor="seats">Seats</label>
        <NumberField.Root defaultValue={2} min={1} max={10} onValueChange={onValueChange}>
          <NumberField.Input id="seats" />
        </NumberField.Root>
      </>,
    );
    expect(find('number-input')).toMatchObject({ label: 'Seats', value: 2, min: 1, max: 10 });

    await run([{ ref: 'Seats', action: 'setValue', args: [5] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(5, expect.anything());
    await run([{ ref: 'Seats', action: 'increment' }]);
    expect(onValueChange).toHaveBeenLastCalledWith(6, expect.anything());
    const refused = await agent.act({ steps: [{ ref: 'Seats', action: 'setValue', args: [99] }] });
    expect(refused.error?.message).toMatch(/from 1 to 10/);
    expect(onValueChange).toHaveBeenLastCalledWith(6, expect.anything());
  });

  it('Slider: sets a value, and says so when one is off its step', async () => {
    const onValueChange = vi.fn();
    render(<Slider aria-label="Volume" defaultValue={20} step={10} onValueChange={onValueChange} />);
    expect(find('slider')).toMatchObject({ label: 'Volume', value: 20, step: 10 });

    await run([{ ref: 'Volume', action: 'setValue', args: [60] }]);
    expect(onValueChange).toHaveBeenLastCalledWith(60, expect.anything());

    const refused = await agent.act({ steps: [{ ref: 'Volume', action: 'setValue', args: [73] }] });
    expect(refused.error?.message).toMatch(/steps of 10/);
  });

  it('TextArea: fills through onChange', async () => {
    const onChange = vi.fn();
    render(<TextArea aria-label="Bio" onChange={(event) => onChange(event.target.value)} />);
    expect(find('textarea')).toMatchObject({ label: 'Bio' });

    await run([{ ref: 'Bio', action: 'setValue', args: ['Hello'] }]);
    expect(onChange).toHaveBeenLastCalledWith('Hello');
  });
});

describe('agent bridge: popups', () => {
  it('Drawer: opens itself to press a button inside', async () => {
    const onArchive = vi.fn();
    render(
      <Drawer.Root>
        <Drawer.Trigger>
          <button type="button">Details</button>
        </Drawer.Trigger>
        <Drawer.Content>
          <Drawer.Title>Order</Drawer.Title>
          <button type="button" onClick={onArchive}>
            Archive
          </button>
        </Drawer.Content>
      </Drawer.Root>,
    );
    expect(find('drawer')).toMatchObject({ label: 'Details' });

    await run([{ ref: 'Details', action: 'press', args: ['Archive'] }]);
    expect(onArchive).toHaveBeenCalledTimes(1);
  });

  it('ContextMenu: opens on a row and presses an item, and the row stays readable', async () => {
    const onRemove = vi.fn();
    renderInTheme(
      <ul>
        <li>
          <ContextMenu.Root>
            <ContextMenu.Trigger>
              <div>
                Jane Doe <TextArea aria-label="Note" />
              </div>
            </ContextMenu.Trigger>
            <ContextMenu.Content>
              <ContextMenu.Item onClick={onRemove}>Remove</ContextMenu.Item>
            </ContextMenu.Content>
          </ContextMenu.Root>
        </li>
      </ul>,
    );
    expect(find('textarea')).toMatchObject({ label: 'Note' });

    await run([{ ref: 'Jane Doe', action: 'press', args: ['Remove'] }]);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
