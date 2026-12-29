import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Accordion } from '../../components/accordion';
import { Button } from '../../components/button';
import { Checkbox } from '../../components/checkbox';
import { Popover } from '../../components/popover';
import { RadioGroup } from '../../components/radio-group';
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
// Not wrapped in React's test `act()`: the bridge checks each change once React commits it.
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)));
const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const byLabel = (label: string) => live().find((entry) => entry.label === label);
const later = (update: () => void) => void setTimeout(update);

describe('a single press the app commits later', () => {
  it('a checkbox that turns mixed while it saves is not reported as checked', async () => {
    function Notifications() {
      const [saving, setSaving] = React.useState(false);
      return (
        <Checkbox checked={false} indeterminate={saving} onCheckedChange={() => later(() => setSaving(true))}>
          Notify me
        </Checkbox>
      );
    }
    render(<Notifications />);
    const result = await attempt([{ ref: 'Notify me', action: 'setChecked', args: [true] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/"indeterminate" now, not true/);
  });

  it('a radio the app moves to another value is not reported as picked', async () => {
    function Plan() {
      const [value, setValue] = React.useState('free');
      return (
        <RadioGroup.Root
          aria-label="Plan"
          value={value}
          onValueChange={(next) => later(() => setValue(next === 'pro' ? 'team' : (next as string)))}
        >
          <RadioGroup.Item value="free">Free</RadioGroup.Item>
          <RadioGroup.Item value="pro">Pro</RadioGroup.Item>
          <RadioGroup.Item value="team">Team</RadioGroup.Item>
        </RadioGroup.Root>
      );
    }
    render(<Plan />);
    const result = await attempt([{ ref: 'Plan', action: 'setValue', args: ['Pro'] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/"team" now, not "pro"/);
  });

  it('a toggle the app presses later is reported done, with no result that reads as a failure', async () => {
    function Mute() {
      const [pressed, setPressed] = React.useState(false);
      return (
        <Toggle pressed={pressed} onPressedChange={(next) => React.startTransition(() => setPressed(next))}>
          Mute
        </Toggle>
      );
    }
    render(<Mute />);
    const result = await attempt([{ ref: 'Mute', action: 'setPressed', args: [true] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(result.steps[0]).not.toHaveProperty('result');
    expect(screen.getByRole('button', { name: 'Mute' })).toHaveAttribute('aria-pressed', 'true');
    expect(byLabel('Mute')).not.toHaveProperty('pending');
  });
});

describe('several presses the app commits later', () => {
  it('each press builds on the one before, so the app hears each section added once', async () => {
    const changes: unknown[] = [];
    function Faq() {
      const [value, setValue] = React.useState<unknown[]>([]);
      return (
        <Accordion.Root
          aria-label="FAQ"
          multiple
          value={value}
          onValueChange={(next: unknown[]) => {
            changes.push(next);
            later(() => setValue(next));
          }}
        >
          {['a', 'b', 'c'].map((key) => (
            <Accordion.Item key={key} value={key}>
              <Accordion.Trigger>Section {key}</Accordion.Trigger>
              <Accordion.Content>Body {key}</Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      );
    }
    render(<Faq />);
    const result = await attempt([{ ref: 'FAQ', action: 'setValue', args: [['a', 'b', 'c']] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(changes).toEqual([['a'], ['a', 'b'], ['a', 'b', 'c']]);
    expect(byLabel('FAQ')?.value).toEqual(['a', 'b', 'c']);
  });

  it('a group the app takes only part of says so, and the next action clears what it said', async () => {
    function Filters() {
      const [value, setValue] = React.useState<string[]>([]);
      return (
        <ToggleGroup
          aria-label="Filters"
          multiple
          value={value}
          onValueChange={(next: string[]) => later(() => setValue(next.filter((key) => key !== 'b')))}
        >
          <Toggle value="a">Active</Toggle>
          <Toggle value="b">Banned</Toggle>
        </ToggleGroup>
      );
    }
    render(<Filters />);
    const partial = await attempt([{ ref: 'Filters', action: 'setValue', args: [['a', 'b']] }]);
    expect(partial.ok).toBe(false);
    expect(partial.error?.message).toMatch(/\["a"\] now, not \["a","b"\]/);
    expect(byLabel('Filters')).toMatchObject({ value: ['a'], error: expect.stringMatching(/not \["a","b"\]/) });

    const next = await attempt([{ ref: 'Filters', action: 'setValue', args: [[]] }]);
    expect(next.ok, next.error?.message).toBe(true);
    await settle();
    expect(byLabel('Filters')).toMatchObject({ value: [] });
    expect(byLabel('Filters')).not.toHaveProperty('error');
  });
});

describe('verbs ui-sdk takes for its own components', () => {
  it('a popover takes toggle, which opens and then closes it', async () => {
    render(
      <Popover.Root>
        <Popover.Trigger>
          <Button>Filters</Button>
        </Popover.Trigger>
        <Popover.Content>body</Popover.Content>
      </Popover.Root>,
    );
    await settle();
    const opened = await attempt([{ ref: 'Filters', action: 'toggle' }]);
    expect(opened.ok, opened.error?.message).toBe(true);
    expect(byLabel('Filters')).toMatchObject({ open: true });
    await settle();
    const closed = await attempt([{ ref: 'Filters', action: 'toggle' }]);
    expect(closed.ok, closed.error?.message).toBe(true);
    expect(byLabel('Filters')).toMatchObject({ open: false });
  });

  it('toggle, select and open are taken but not listed, as ui-sdk lists its own', async () => {
    render(
      <>
        <Checkbox>Agree</Checkbox>
        <Toggle>Mute</Toggle>
      </>,
    );
    expect(byLabel('Agree')?.actions).toEqual(['setChecked']);
    expect(byLabel('Mute')?.actions).toEqual(['setPressed']);
  });
});
