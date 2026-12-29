import { parseDate } from '@internationalized/date';
import { act, cleanup, render as renderPlain } from '@testing-library/react';
import * as Theirs_Accordion from '@ui-sdk/react/accordion';
import { createAgent } from '@ui-sdk/react/agent';
import * as Theirs_Checkbox from '@ui-sdk/react/checkbox';
import * as Theirs_Combobox from '@ui-sdk/react/combobox';
import * as Theirs_DateInput from '@ui-sdk/react/date-input';
import * as Theirs_DatePicker from '@ui-sdk/react/date-picker';
import * as Theirs_Dialog from '@ui-sdk/react/dialog';
import * as Theirs_Input from '@ui-sdk/react/input';
import * as Theirs_Menu from '@ui-sdk/react/menu';
import * as Theirs_NumberInput from '@ui-sdk/react/number-input';
import * as Theirs_Popover from '@ui-sdk/react/popover';
import * as Theirs_Radio from '@ui-sdk/react/radio';
import * as Theirs_Segmented from '@ui-sdk/react/segmented-control';
import * as Theirs_Select from '@ui-sdk/react/select';
import * as Theirs_Switch from '@ui-sdk/react/switch';
import * as Theirs_Tabs from '@ui-sdk/react/tabs';
import * as Theirs_Textarea from '@ui-sdk/react/textarea';
import * as Theirs_Toggle from '@ui-sdk/react/toggle';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Accordion } from '../../components/accordion';
import { Button } from '../../components/button';
import { Checkbox } from '../../components/checkbox';
import { Combobox } from '../../components/combobox';
import { DateField } from '../../components/date-field';
import { DatePicker } from '../../components/date-picker';
import { Dialog } from '../../components/dialog';
import { DropdownMenu } from '../../components/dropdown-menu';
import { NumberField } from '../../components/number-field';
import { Popover } from '../../components/popover';
import { RadioGroup } from '../../components/radio-group';
import { SegmentedControl } from '../../components/segmented-control';
import { Select } from '../../components/select';
import { Switch } from '../../components/switch';
import { Tabs } from '../../components/tabs';
import { TextArea } from '../../components/text-area';
import { TextField } from '../../components/text-field';
import { Toggle } from '../../components/toggle';
import { ToggleGroup } from '../../components/toggle-group';
import { Theme } from '../../theme';

// Each test renders ui-sdk's own component next to ours, and expects the agent to see and use
// ours the way it sees and uses theirs.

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
const settle = (ms = 30) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const byLabel = (label: string) => live().find((entry) => entry.label === label);
const step = (ref: string, action: string, args?: unknown[]) =>
  agent.act({ steps: [{ ref, action, ...(args ? { args } : {}) }] });
const resultOf = (result: Awaited<ReturnType<typeof step>>) =>
  (result.steps[0] as { result?: unknown } | undefined)?.result;

const letters = ['Alpha', 'Beta', 'Gamma'];

// ui-sdk's types ask for a `controller`, which its trigger doesn't need inside a `Dialog`.
const TheirsDialogTrigger = Theirs_Dialog.DialogTrigger as (props: { children: React.ReactNode }) => React.ReactElement;

describe('required, which ui-sdk lists for its own fields', () => {
  it('input lists required', async () => {
    render(
      <>
        <Theirs_Input.Input aria-label="Theirs" required />
        <TextField.Input aria-label="Ours" required />
      </>,
    );
    await settle();
    expect(byLabel('Theirs')).toMatchObject({ component: 'input', required: true });
    expect(byLabel('Ours')).toMatchObject({ component: 'input', required: true });
  });

  it('textarea lists required', async () => {
    render(
      <>
        <Theirs_Textarea.Textarea aria-label="Theirs" required />
        <TextArea aria-label="Ours" required />
      </>,
    );
    await settle();
    expect(byLabel('Theirs')).toMatchObject({ component: 'textarea', required: true });
    expect(byLabel('Ours')).toMatchObject({ component: 'textarea', required: true });
  });

  it('number-input lists required', async () => {
    render(
      <>
        <Theirs_NumberInput.NumberInput defaultValue={1} required>
          <Theirs_NumberInput.NumberInputControl aria-label="Theirs" />
        </Theirs_NumberInput.NumberInput>
        <NumberField.Root defaultValue={1} required>
          <NumberField.Input aria-label="Ours" />
        </NumberField.Root>
      </>,
    );
    await settle();
    expect(byLabel('Theirs')).toMatchObject({ component: 'number-input', required: true });
    expect(byLabel('Ours')).toMatchObject({ component: 'number-input', required: true });
  });

  it('select lists required and its placeholder', async () => {
    render(
      <>
        <Theirs_Select.Select required placeholder="Pick one">
          <Theirs_Select.SelectLabel>Theirs</Theirs_Select.SelectLabel>
          <Theirs_Select.SelectTrigger>
            <Theirs_Select.SelectValue />
          </Theirs_Select.SelectTrigger>
          <Theirs_Select.SelectContent>
            <Theirs_Select.SelectItem value="a">A</Theirs_Select.SelectItem>
          </Theirs_Select.SelectContent>
        </Theirs_Select.Select>
        <Select.Root required>
          <Select.Trigger aria-label="Ours" placeholder="Pick one" />
          <Select.Content>
            <Select.Item value="a">A</Select.Item>
          </Select.Content>
        </Select.Root>
      </>,
    );
    await settle();
    expect(byLabel('Theirs')).toMatchObject({ component: 'select', required: true, placeholder: 'Pick one' });
    expect(byLabel('Ours')).toMatchObject({ component: 'select', required: true, placeholder: 'Pick one' });
  });

  it('date-picker and date-input list required', async () => {
    render(
      <>
        <Theirs_DatePicker.DatePicker required>
          <Theirs_DatePicker.DatePickerInput aria-label="Theirs picker" />
        </Theirs_DatePicker.DatePicker>
        <DatePicker aria-label="Ours picker" isRequired />
        <Theirs_DateInput.DateInput aria-label="Theirs field" required />
        <DateField aria-label="Ours field" isRequired />
      </>,
    );
    await settle();
    expect(byLabel('Theirs picker')).toMatchObject({ component: 'date-picker', required: true });
    expect(byLabel('Theirs field')).toMatchObject({ component: 'date-input', required: true });
    expect(byLabel('Ours picker')).toMatchObject({ component: 'date-picker', required: true });
    expect(byLabel('Ours field')).toMatchObject({ component: 'date-input', required: true });
  });
});

describe('a set to the value a control already holds', () => {
  it('checkbox, switch and toggle say nothing changed, as ui-sdk tells the agent', async () => {
    render(
      <>
        <label>
          <Theirs_Checkbox.Checkbox /> Theirs checkbox
        </label>
        <Checkbox>Ours checkbox</Checkbox>
        <label>
          Theirs switch
          <Theirs_Switch.Switch />
        </label>
        <Switch aria-label="Ours switch" />
        <Theirs_Toggle.Toggle aria-label="Theirs toggle" />
        <Toggle aria-label="Ours toggle" />
      </>,
    );
    await settle();
    const results: Record<string, unknown> = {};
    for (const [kind, action] of [
      ['checkbox', 'setChecked'],
      ['switch', 'setChecked'],
      ['toggle', 'setPressed'],
    ]) {
      for (const who of ['Theirs', 'Ours']) {
        const result = await step(`${who} ${kind}`, action, [false]);
        expect(result.ok, result.error?.message).toBe(true);
        results[`${who} ${kind}`] = resultOf(result);
      }
    }
    const nothing = expect.stringMatching(/is already .*false, so nothing changed/);
    expect(results).toEqual({
      'Theirs checkbox': nothing,
      'Ours checkbox': nothing,
      'Theirs switch': nothing,
      'Ours switch': nothing,
      'Theirs toggle': nothing,
      'Ours toggle': nothing,
    });
  });

  it('radio, tabs, segmented-control and accordion say nothing changed, as ui-sdk tells the agent', async () => {
    render(
      <>
        <Theirs_Radio.RadioGroup aria-label="Theirs radio" defaultValue="beta">
          {letters.map((letter) => (
            <label key={letter}>
              <Theirs_Radio.Radio value={letter.toLowerCase()} />
              {letter}
            </label>
          ))}
        </Theirs_Radio.RadioGroup>
        <RadioGroup.Root aria-label="Ours radio" defaultValue="beta">
          {letters.map((letter) => (
            <RadioGroup.Item key={letter} value={letter.toLowerCase()}>
              {letter}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
        <Theirs_Tabs.Tabs defaultValue="beta">
          <Theirs_Tabs.TabsList aria-label="Theirs tabs">
            {letters.map((letter) => (
              <Theirs_Tabs.TabsTab key={letter} value={letter.toLowerCase()}>
                {letter}
              </Theirs_Tabs.TabsTab>
            ))}
          </Theirs_Tabs.TabsList>
        </Theirs_Tabs.Tabs>
        <Tabs.Root defaultValue="beta">
          <Tabs.List aria-label="Ours tabs">
            {letters.map((letter) => (
              <Tabs.Trigger key={letter} value={letter.toLowerCase()}>
                {letter}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs.Root>
        <Theirs_Segmented.SegmentedControl aria-label="Theirs segmented" defaultValue="beta">
          {letters.map((letter) => (
            <Theirs_Segmented.SegmentedControlItem key={letter} value={letter.toLowerCase()}>
              {letter}
            </Theirs_Segmented.SegmentedControlItem>
          ))}
        </Theirs_Segmented.SegmentedControl>
        <SegmentedControl.Root defaultValue="beta">
          <SegmentedControl.List aria-label="Ours segmented">
            {letters.map((letter) => (
              <SegmentedControl.Trigger key={letter} value={letter.toLowerCase()}>
                {letter}
              </SegmentedControl.Trigger>
            ))}
          </SegmentedControl.List>
        </SegmentedControl.Root>
        <Theirs_Accordion.Accordion aria-label="Theirs accordion" defaultValue={['beta']}>
          {letters.map((letter) => (
            <Theirs_Accordion.AccordionItem key={letter} value={letter.toLowerCase()}>
              <Theirs_Accordion.AccordionHeader>
                <Theirs_Accordion.AccordionTrigger>{letter}</Theirs_Accordion.AccordionTrigger>
              </Theirs_Accordion.AccordionHeader>
              <Theirs_Accordion.AccordionPanel>{letter} body</Theirs_Accordion.AccordionPanel>
            </Theirs_Accordion.AccordionItem>
          ))}
        </Theirs_Accordion.Accordion>
        <Accordion.Root aria-label="Ours accordion" defaultValue={['beta']}>
          {letters.map((letter) => (
            <Accordion.Item key={letter} value={letter.toLowerCase()}>
              <Accordion.Trigger>{letter}</Accordion.Trigger>
              <Accordion.Content>{letter} body</Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </>,
    );
    await settle();
    const results: Record<string, unknown> = {};
    for (const kind of ['radio', 'tabs', 'segmented', 'accordion']) {
      for (const who of ['Theirs', 'Ours']) {
        const result = await step(`${who} ${kind}`, 'setValue', ['Beta']);
        expect(result.ok, result.error?.message).toBe(true);
        results[`${who} ${kind}`] = resultOf(result);
      }
    }
    const nothing = expect.stringMatching(/is already .*"beta".*, so nothing changed/);
    expect(results).toEqual({
      'Theirs radio': nothing,
      'Ours radio': nothing,
      'Theirs tabs': nothing,
      'Ours tabs': nothing,
      'Theirs segmented': nothing,
      'Ours segmented': nothing,
      'Theirs accordion': nothing,
      'Ours accordion': nothing,
    });
  });
});

describe('actions ui-sdk runs on its own components', () => {
  it('popover, dialog and menu take open and close', async () => {
    render(
      <>
        <Theirs_Popover.Popover>
          <Theirs_Popover.PopoverTrigger>Theirs popover</Theirs_Popover.PopoverTrigger>
          <Theirs_Popover.PopoverContent>body</Theirs_Popover.PopoverContent>
        </Theirs_Popover.Popover>
        <Popover.Root>
          <Popover.Trigger>
            <Button>Ours popover</Button>
          </Popover.Trigger>
          <Popover.Content>body</Popover.Content>
        </Popover.Root>
        <Theirs_Dialog.Dialog>
          <TheirsDialogTrigger>Theirs dialog</TheirsDialogTrigger>
          <Theirs_Dialog.DialogContent>body</Theirs_Dialog.DialogContent>
        </Theirs_Dialog.Dialog>
        <Dialog.Root>
          <Dialog.Trigger>
            <Button>Ours dialog</Button>
          </Dialog.Trigger>
          <Dialog.Content>body</Dialog.Content>
        </Dialog.Root>
        <Theirs_Menu.Menu>
          <Theirs_Menu.MenuTrigger>Theirs menu</Theirs_Menu.MenuTrigger>
          <Theirs_Menu.MenuContent>
            <Theirs_Menu.MenuItem value="rename">Rename</Theirs_Menu.MenuItem>
          </Theirs_Menu.MenuContent>
        </Theirs_Menu.Menu>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            <Button>Ours menu</Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Rename</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </>,
    );
    await settle();
    const refs = Object.fromEntries(live().map((entry) => [`${entry.label}`, entry.ref]));
    const outcomes: Record<string, { open: boolean; close: boolean }> = {};
    for (const kind of ['popover', 'dialog', 'menu']) {
      for (const who of ['Theirs', 'Ours']) {
        const ref = refs[`${who} ${kind}`];
        const opened = await step(ref, 'open');
        await settle();
        const closed = await step(ref, 'close');
        await settle();
        outcomes[`${who} ${kind}`] = { open: opened.ok, close: closed.ok };
      }
    }
    const both = { open: true, close: true };
    expect(outcomes).toEqual({
      'Theirs popover': both,
      'Ours popover': both,
      'Theirs dialog': both,
      'Ours dialog': both,
      'Theirs menu': both,
      'Ours menu': both,
    });
  });

  it('checkbox, switch and toggle take toggle', async () => {
    render(
      <>
        <label>
          <Theirs_Checkbox.Checkbox /> Theirs checkbox
        </label>
        <Checkbox>Ours checkbox</Checkbox>
        <label>
          Theirs switch
          <Theirs_Switch.Switch />
        </label>
        <Switch aria-label="Ours switch" />
        <Theirs_Toggle.Toggle aria-label="Theirs toggle" />
        <Toggle aria-label="Ours toggle" />
      </>,
    );
    await settle();
    const outcomes: Record<string, boolean> = {};
    for (const kind of ['checkbox', 'switch', 'toggle']) {
      for (const who of ['Theirs', 'Ours']) outcomes[`${who} ${kind}`] = (await step(`${who} ${kind}`, 'toggle')).ok;
    }
    expect(outcomes).toEqual({
      'Theirs checkbox': true,
      'Ours checkbox': true,
      'Theirs switch': true,
      'Ours switch': true,
      'Theirs toggle': true,
      'Ours toggle': true,
    });
    expect(byLabel('Ours checkbox')).toMatchObject({ checked: true });
    expect(byLabel('Ours toggle')).toMatchObject({ pressed: true });
  });

  it('tabs take select', async () => {
    render(
      <>
        <Theirs_Tabs.Tabs defaultValue="alpha">
          <Theirs_Tabs.TabsList aria-label="Theirs tabs">
            {letters.map((letter) => (
              <Theirs_Tabs.TabsTab key={letter} value={letter.toLowerCase()}>
                {letter}
              </Theirs_Tabs.TabsTab>
            ))}
          </Theirs_Tabs.TabsList>
        </Theirs_Tabs.Tabs>
        <Tabs.Root defaultValue="alpha">
          <Tabs.List aria-label="Ours tabs">
            {letters.map((letter) => (
              <Tabs.Trigger key={letter} value={letter.toLowerCase()}>
                {letter}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs.Root>
      </>,
    );
    await settle();
    const theirs = await step('Theirs tabs', 'select', ['Beta']);
    expect(theirs.ok, theirs.error?.message).toBe(true);
    expect(byLabel('Theirs tabs')).toMatchObject({ value: 'beta' });
    const ours = await step('Ours tabs', 'select', ['Beta']);
    expect(ours.ok, ours.error?.message).toBe(true);
    expect(byLabel('Ours tabs')).toMatchObject({ value: 'beta' });
  });

  it('date-picker lists setOpen, as ui-sdk does for its date picker', async () => {
    render(
      <>
        <Theirs_DatePicker.DatePicker defaultValue="2026-10-16">
          <Theirs_DatePicker.DatePickerInput aria-label="Theirs" />
        </Theirs_DatePicker.DatePicker>
        <DatePicker aria-label="Ours" defaultValue={parseDate('2026-10-16')} />
      </>,
    );
    await settle();
    expect(byLabel('Theirs')?.actions).toContain('setOpen');
    expect(byLabel('Ours')?.actions).toContain('setOpen');
  });
});

describe('names and changes ui-sdk gives its own components', () => {
  it('toggle-group is named as ui-sdk names its toggle group', async () => {
    render(
      <>
        <Theirs_Toggle.ToggleGroup aria-label="Theirs" multiple>
          <Theirs_Toggle.Toggle value="b">Bold</Theirs_Toggle.Toggle>
        </Theirs_Toggle.ToggleGroup>
        <ToggleGroup aria-label="Ours" multiple>
          <Toggle value="b">Bold</Toggle>
        </ToggleGroup>
      </>,
    );
    await settle();
    const theirs = byLabel('Theirs');
    expect(theirs).toMatchObject({ actions: ['setValue', 'toggle'], value: [], multiple: true });
    expect(byLabel('Ours')).toMatchObject({ component: theirs?.component, actions: ['setValue', 'toggle'] });
  });

  it('combobox reports the query setQuery typed, as a change', async () => {
    render(
      <>
        <Theirs_Combobox.Combobox items={letters}>
          <Theirs_Combobox.ComboboxLabel>Theirs</Theirs_Combobox.ComboboxLabel>
          <Theirs_Combobox.ComboboxInput />
          <Theirs_Combobox.ComboboxContent>
            <Theirs_Combobox.ComboboxList>
              {letters.map((letter) => (
                <Theirs_Combobox.ComboboxItem key={letter} value={letter}>
                  {letter}
                </Theirs_Combobox.ComboboxItem>
              ))}
            </Theirs_Combobox.ComboboxList>
          </Theirs_Combobox.ComboboxContent>
        </Theirs_Combobox.Combobox>
        <label htmlFor="ours">Ours</label>
        <Combobox.Root items={letters}>
          <Combobox.Input id="ours" />
        </Combobox.Root>
      </>,
    );
    await settle();
    const queryChange = async (ref: string) => {
      const result = await step(ref, 'setQuery', ['al']);
      expect(result.ok, result.error?.message).toBe(true);
      const changes = (result.steps[0] as { changes?: Array<{ key: string; value: unknown }> }).changes ?? [];
      return changes.find((change) => change.key === 'query');
    };
    expect(await queryChange('Theirs')).toMatchObject({ value: 'al' });
    await step('Theirs', 'setOpen', [false]);
    await settle();
    expect(await queryChange('Ours')).toMatchObject({ value: 'al' });
  });
});
