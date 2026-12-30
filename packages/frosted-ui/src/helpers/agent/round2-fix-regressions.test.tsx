import { parseDate } from '@internationalized/date';
import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as Theirs_Input from '@ui-sdk/react/input';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Accordion } from '../../components/accordion';
import { Calendar } from '../../components/calendar';
import { Checkbox } from '../../components/checkbox';
import { NumberField } from '../../components/number-field';
import { TextField } from '../../components/text-field';
import { Toggle } from '../../components/toggle';
import { ToggleGroup } from '../../components/toggle-group';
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

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const byLabel = (label: string) => live().find((entry) => entry.label === label);
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });

describe('checkbox pressed until it shows what was asked', () => {
  it('a box that shows a pending (mixed) state while it saves is pressed once, so the app saves once', async () => {
    const save = vi.fn();
    // A common optimistic pattern: the box shows mixed while the save is in flight.
    function Notifications() {
      const [saving, setSaving] = React.useState(false);
      return (
        <Checkbox
          checked={false}
          indeterminate={saving}
          onCheckedChange={(checked) => {
            save(checked);
            setSaving(true);
          }}
        >
          Notify me
        </Checkbox>
      );
    }
    render(<Notifications />);
    await attempt([{ ref: 'Notify me', action: 'setChecked', args: [true] }]);
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('groups that always keep one item', () => {
  it('toggle-group: setValue moves to another day, pressing the new one before letting go of the old', async () => {
    function Days() {
      const [value, setValue] = React.useState<string[]>(['mon']);
      return (
        <ToggleGroup
          aria-label="Days"
          multiple
          value={value}
          onValueChange={(next) => next.length > 0 && setValue(next)}
        >
          <Toggle value="mon">Mon</Toggle>
          <Toggle value="tue">Tue</Toggle>
        </ToggleGroup>
      );
    }
    render(<Days />);
    const result = await attempt([{ ref: 'Days', action: 'setValue', args: [['Tue']] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(byLabel('Days')?.value).toEqual(['tue']);
  });

  it('accordion: setValue moves to another section, opening the new one before closing the old', async () => {
    function FAQ() {
      const [value, setValue] = React.useState<unknown[]>(['shipping']);
      return (
        <Accordion.Root
          aria-label="FAQ"
          multiple
          value={value}
          onValueChange={(next) => next.length > 0 && setValue(next)}
        >
          <Accordion.Item value="shipping">
            <Accordion.Trigger>Shipping</Accordion.Trigger>
            <Accordion.Content>a</Accordion.Content>
          </Accordion.Item>
          <Accordion.Item value="returns">
            <Accordion.Trigger>Returns</Accordion.Trigger>
            <Accordion.Content>b</Accordion.Content>
          </Accordion.Item>
        </Accordion.Root>
      );
    }
    render(<FAQ />);
    const result = await attempt([{ ref: 'FAQ', action: 'setValue', args: [['Returns']] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(byLabel('FAQ')?.value).toEqual(['returns']);
  });
});

describe('number step at a bound', () => {
  it('increment on a value above max is refused, not turned into a decrease', async () => {
    const onValueChange = vi.fn();
    function Seats() {
      const [value, setValue] = React.useState<number | null>(12);
      return (
        <NumberField.Root
          value={value}
          max={10}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        >
          <NumberField.Input aria-label="Seats" />
        </NumberField.Root>
      );
    }
    render(<Seats />);
    const result = await attempt([{ ref: 'Seats', action: 'increment' }]);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });
});

describe('calendar view follows only picks that took', () => {
  it('a pick the app refuses leaves the calendar, and what screen readers hear, on the month it shows', async () => {
    render(<Calendar aria-label="Due" value={parseDate('2026-01-10')} onChange={() => undefined} />);
    await settle();
    const month = () => screen.getByRole('combobox', { name: 'Month' }).textContent;
    expect(month()).toBe('January');

    const result = await attempt([{ ref: live()[0].ref, action: 'setValue', args: ['2026-05-03'] }]);
    await settle();
    expect(result.ok).toBe(false);
    expect(month()).toBe('January');
    // react-aria adds its announcer with the first announcement.
    expect(document.querySelector('[data-live-announcer]')?.textContent ?? '').not.toContain('May 2026');
  });
});

describe('text the page consumes', () => {
  // ui-sdk judges a text field by what it shows once the step settles: a field that still shows
  // what it did, here "", didn't take the text, whatever the app did with it. Its own input says
  // the same, and a token input is the component that takes "react," as a tag.
  it('a tag input that turns "react," into a tag and clears itself gets the tag once, and the result ui-sdk gives its own input', async () => {
    const theirs: string[] = [];
    const ours: string[] = [];
    const take = (tags: string[], next: string, setValue: (value: string) => void) => {
      if (!next.endsWith(',')) return setValue(next);
      tags.push(next.slice(0, -1));
      setValue('');
    };
    function Tags() {
      const [mine, setMine] = React.useState('');
      const [their, setTheir] = React.useState('');
      return (
        <>
          <Theirs_Input.Input
            aria-label="Their tags"
            value={their}
            onValueChange={(next: string) => take(theirs, next, setTheir)}
          />
          <TextField.Input
            aria-label="Our tags"
            value={mine}
            onChange={(event) => take(ours, event.target.value, setMine)}
          />
        </>
      );
    }
    render(<Tags />);
    const their = await attempt([{ ref: 'Their tags', action: 'setValue', args: ['react,'] }]);
    const our = await attempt([{ ref: 'Our tags', action: 'setValue', args: ['react,'] }]);
    expect({ theirs, ours }).toEqual({ theirs: ['react'], ours: ['react'] });
    expect({ ok: our.ok, message: our.error?.message.replace(/ \(c\d+\)/, '').replace('Our', '') }).toEqual({
      ok: their.ok,
      message: their.error?.message.replace(/ \(c\d+\)/, '').replace('Their', ''),
    });
  });
});
