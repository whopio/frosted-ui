import { CheckboxGroup } from '@base-ui/react/checkbox-group';
import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Accordion } from '../../components/accordion';
import { Checkbox } from '../../components/checkbox';
import { Field } from '../../components/field';
import { RadioGroup } from '../../components/radio-group';
import { Switch } from '../../components/switch';
import { Tabs } from '../../components/tabs';
import { Toggle } from '../../components/toggle';
import { ToggleGroup } from '../../components/toggle-group';
import { Theme } from '../../theme';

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
  document.elementFromPoint ??= () => null;
});

afterEach(cleanup);

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <AgentProvider>
    <Theme>{children}</Theme>
  </AgentProvider>
);
const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper: Wrapper });

const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const find = (component: string) => live().find((entry) => entry.component === component);
const byLabel = (label: string) => live().find((entry) => entry.label === label);
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

describe('indeterminate checkboxes', () => {
  it('setChecked(false) on an indeterminate "select all" does not report success while checking everything', async () => {
    const onCheckedChange = vi.fn();
    function SelectAll() {
      const [rows, setRows] = React.useState([true, false]);
      const all = rows.every(Boolean);
      return (
        <Checkbox
          checked={all}
          indeterminate={rows.some(Boolean) && !all}
          onCheckedChange={(checked) => {
            onCheckedChange(checked);
            setRows(rows.map(() => checked));
          }}
        >
          Select all
        </Checkbox>
      );
    }
    render(<SelectAll />);
    expect(byLabel('Select all')).toMatchObject({ checked: 'indeterminate' });

    const result = await attempt([{ ref: 'Select all', action: 'setChecked', args: [false] }]);
    // Either the bridge unchecks it, or it says it couldn't. Today it checks every row and says ok.
    expect({ ok: result.ok, checked: byLabel('Select all')?.checked }).not.toEqual({ ok: true, checked: true });
  });

  it('setChecked(false) on a mixed CheckboxGroup parent does not select every option', async () => {
    const onValueChange = vi.fn();
    function Toppings() {
      const [value, setValue] = React.useState<string[]>(['cheese']);
      return (
        <CheckboxGroup
          value={value}
          allValues={['cheese', 'olives']}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        >
          <Checkbox parent>All toppings</Checkbox>
          <Checkbox value="cheese">Cheese</Checkbox>
          <Checkbox value="olives">Olives</Checkbox>
        </CheckboxGroup>
      );
    }
    render(<Toppings />);
    expect(byLabel('All toppings')).toMatchObject({ checked: 'indeterminate' });

    const result = await attempt([{ ref: 'All toppings', action: 'setChecked', args: [false] }]);
    expect({ ok: result.ok, last: onValueChange.mock.lastCall?.[0] }).not.toEqual({
      ok: true,
      last: ['cheese', 'olives'],
    });
  });
});

describe('a controlled parent that ignores the change', () => {
  it('accordion: open() reports that the section stayed closed', async () => {
    const onValueChange = vi.fn();
    render(
      <Accordion.Root aria-label="FAQ" value={[]} onValueChange={onValueChange}>
        <Accordion.Item value="shipping">
          <Accordion.Trigger>Shipping</Accordion.Trigger>
          <Accordion.Content>Body</Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>,
    );
    const result = await attempt([{ ref: 'FAQ', action: 'open', args: ['Shipping'] }]);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Shipping/ })).toHaveAttribute('aria-expanded', 'false');
    expect(result.ok).toBe(false);
  });

  it('toggle-group: toggle() reports that the item stayed off', async () => {
    const onValueChange = vi.fn();
    render(
      <ToggleGroup aria-label="Formatting" multiple value={[]} onValueChange={onValueChange}>
        <Toggle value="bold">Bold</Toggle>
        <Toggle value="italic">Italic</Toggle>
      </ToggleGroup>,
    );
    const result = await attempt([{ ref: 'Formatting', action: 'toggle', args: ['Bold'] }]);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'false');
    expect(result.ok).toBe(false);
  });

  // Covered nowhere else at the agent level; these pass today.
  it('setChecked / setPressed / setValue report "didn\'t take" (passes today)', async () => {
    render(
      <>
        <Checkbox checked={false} onCheckedChange={() => undefined}>
          Agree
        </Checkbox>
        <Toggle pressed={false} onPressedChange={() => undefined}>
          Mute
        </Toggle>
        <RadioGroup.Root aria-label="Plan" value="free" onValueChange={() => undefined}>
          <RadioGroup.Item value="free">Free</RadioGroup.Item>
          <RadioGroup.Item value="pro">Pro</RadioGroup.Item>
        </RadioGroup.Root>
        <Tabs.Root value="a" onValueChange={() => undefined}>
          <Tabs.List aria-label="Sections">
            <Tabs.Trigger value="a">General</Tabs.Trigger>
            <Tabs.Trigger value="b">Billing</Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>
      </>,
    );
    for (const step of [
      { ref: 'Agree', action: 'setChecked', args: [true] },
      { ref: 'Mute', action: 'setPressed', args: [true] },
      { ref: 'Plan', action: 'setValue', args: ['Pro'] },
      { ref: 'Sections', action: 'setValue', args: ['Billing'] },
    ]) {
      const result = await attempt([step]);
      expect(result.error?.message, step.ref).toMatch(/didn't take/);
    }
  });
});

describe('single-value groups asked for several values', () => {
  it('accordion: openAll on a single accordion does not report success with one section open', async () => {
    render(
      <Accordion.Root aria-label="FAQ">
        {['Shipping', 'Returns'].map((name) => (
          <Accordion.Item key={name} value={name}>
            <Accordion.Trigger>{name}</Accordion.Trigger>
            <Accordion.Content>{name} body</Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>,
    );
    const result = await attempt([{ ref: 'FAQ', action: 'openAll' }]);
    expect({ ok: result.ok, value: find('accordion')?.value }).not.toEqual({ ok: true, value: ['Returns'] });
  });

  it('toggle-group: setValue with two items on a single group does not report success with one pressed', async () => {
    render(
      <ToggleGroup aria-label="Align">
        <Toggle value="left">Left</Toggle>
        <Toggle value="right">Right</Toggle>
      </ToggleGroup>,
    );
    const result = await attempt([{ ref: 'Align', action: 'setValue', args: [['Left', 'Right']] }]);
    expect({ ok: result.ok, value: find('toggle-group')?.value }).not.toEqual({ ok: true, value: ['right'] });
  });
});

describe('item labels and values', () => {
  it('radio: items named by aria-label or <label htmlFor> are listed by that name and pickable', async () => {
    const onValueChange = vi.fn();
    render(
      <RadioGroup.Root aria-label="Size" onValueChange={onValueChange}>
        <RadioGroup.Item value="s" aria-label="Small" />
        <RadioGroup.Item value="m" id="size-m" />
        <label htmlFor="size-m">Medium</label>
      </RadioGroup.Root>,
    );
    expect(find('radio')?.items?.map((item) => item.label)).toEqual(['Small', 'Medium']);
    const result = await attempt([{ ref: 'Size', action: 'setValue', args: ['Small'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith('s', expect.anything());
  });

  it('toggle-group: toggles without a value, which base-ui accepts, are listed and pickable', async () => {
    const onValueChange = vi.fn();
    render(
      <ToggleGroup aria-label="Formatting" multiple onValueChange={onValueChange}>
        <Toggle>Bold</Toggle>
        <Toggle>Italic</Toggle>
      </ToggleGroup>,
    );
    expect(find('toggle-group')?.items?.map((item) => item.label)).toEqual(['Bold', 'Italic']);
    const result = await attempt([{ ref: 'Formatting', action: 'toggle', args: ['Bold'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
  });

  // Label sources and click parity aren't covered elsewhere; this passes today.
  it('labels from htmlFor, aria-labelledby, a wrapping <label> and Field.Label; one onClick per change (passes today)', async () => {
    const onClick = vi.fn();
    render(
      <>
        <label htmlFor="tos">Terms</label>
        <Checkbox id="tos" onClick={onClick} />
        <span id="nl">Newsletter</span>
        <Checkbox aria-labelledby="nl" />
        <label>
          <Switch /> Wifi
        </label>
        <Field.Root>
          <Field.Label>Dark mode</Field.Label>
          <Switch />
        </Field.Root>
      </>,
    );
    await flush();
    expect(live().map((entry) => [entry.component, entry.label])).toEqual([
      ['checkbox', 'Terms'],
      ['checkbox', 'Newsletter'],
      ['switch', 'Wifi'],
      ['switch', 'Dark mode'],
    ]);
    const result = await attempt([{ ref: 'Terms', action: 'setChecked', args: [true] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(document.body);
  });
});

describe('disabled and read-only', () => {
  it('a refused disabled section names the section, not the whole accordion', async () => {
    render(
      <Accordion.Root aria-label="FAQ" multiple>
        <Accordion.Item value="a" disabled>
          <Accordion.Trigger>Locked</Accordion.Trigger>
          <Accordion.Content>a</Accordion.Content>
        </Accordion.Item>
        <Accordion.Item value="b">
          <Accordion.Trigger>Open</Accordion.Trigger>
          <Accordion.Content>b</Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>,
    );
    expect(find('accordion')).not.toHaveProperty('disabled');
    const result = await attempt([{ ref: 'FAQ', action: 'openAll' }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).not.toMatch(/^accordion is disabled/);
  });

  it('a checkbox inside a disabled <fieldset> is listed as disabled', () => {
    render(
      <fieldset disabled>
        <Checkbox>Marketing emails</Checkbox>
      </fieldset>,
    );
    expect(byLabel('Marketing emails')).toMatchObject({ disabled: true });
  });

  // Read-only refusal isn't covered elsewhere; this passes today.
  it('read-only checkbox, switch and radio group are refused (passes today)', async () => {
    const onCheckedChange = vi.fn();
    render(
      <>
        <Checkbox readOnly onCheckedChange={onCheckedChange}>
          Locked check
        </Checkbox>
        <Switch readOnly aria-label="Locked switch" onCheckedChange={onCheckedChange} />
        <RadioGroup.Root aria-label="Locked plan" readOnly defaultValue="a">
          <RadioGroup.Item value="a">A</RadioGroup.Item>
          <RadioGroup.Item value="b">B</RadioGroup.Item>
        </RadioGroup.Root>
      </>,
    );
    for (const step of [
      { ref: 'Locked check', action: 'setChecked', args: [true] },
      { ref: 'Locked switch', action: 'setChecked', args: [true] },
      { ref: 'Locked plan', action: 'setValue', args: ['B'] },
    ]) {
      expect((await attempt([step])).ok, step.ref).toBe(false);
    }
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(byLabel('Locked plan')).toMatchObject({ value: 'a' });
  });
});
