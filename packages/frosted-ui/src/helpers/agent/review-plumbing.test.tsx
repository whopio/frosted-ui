import { parseDate } from '@internationalized/date';
import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Button } from '../../components/button';
import { Calendar } from '../../components/calendar';
import { Checkbox } from '../../components/checkbox';
import { CreditCard } from '../../components/credit-card';
import { Dialog } from '../../components/dialog';
import { DropdownMenu } from '../../components/dropdown-menu';
import { FilterChip } from '../../components/filter-chip';
import { Popover } from '../../components/popover';
import { RadioGroup } from '../../components/radio-group';
import { Select } from '../../components/select';
import { TabsNav } from '../../components/tabs-nav';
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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const WithProvider = ({ children }: { children: React.ReactNode }) => (
  <AgentProvider>
    <Theme>{children}</Theme>
  </AgentProvider>
);
const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper: WithProvider });

const live = () => agent.snapshot().filter((entry) => entry.component !== 'more' && !entry.offPage);
const run = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const settle = (ms = 20) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

type Detachable = {
  createHandle: () => object;
  Root: React.ComponentType<{ handle: object; children?: React.ReactNode }>;
  Trigger: React.ComponentType<{ handle: object; children: React.ReactElement }>;
};
const detachables: Array<[string, Detachable]> = [
  ['Dialog', Dialog as unknown as Detachable],
  ['Popover', Popover as unknown as Detachable],
  ['DropdownMenu', DropdownMenu as unknown as Detachable],
];

describe('a trigger detached from its root by a base-ui handle', () => {
  function MountCounter({ onMount }: { onMount: () => void }) {
    React.useEffect(onMount, [onMount]);
    return null;
  }

  it('mounts its children once', async () => {
    const onMount = vi.fn();
    const handle = Dialog.createHandle();
    render(
      <>
        <Dialog.Trigger handle={handle}>
          <button type="button">
            Open <MountCounter onMount={onMount} />
          </button>
        </Dialog.Trigger>
        <Dialog.Root handle={handle}>
          <Dialog.Content>
            <Dialog.Title>Detached</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    await settle();
    expect(onMount).toHaveBeenCalledTimes(1);
  });

  it.each(detachables)('%s: keeps its element and focus when the root mounts later', async (_name, Comp) => {
    const handle = Comp.createHandle();
    const Example = ({ withRoot }: { withRoot: boolean }) => (
      <>
        <Comp.Trigger handle={handle}>
          <button type="button">Open</button>
        </Comp.Trigger>
        {withRoot && <Comp.Root handle={handle} />}
      </>
    );
    const { rerender } = render(<Example withRoot={false} />);
    const before = screen.getByRole('button', { name: 'Open' });
    before.focus();
    rerender(<Example withRoot />);
    await settle();
    expect(screen.getByRole('button', { name: 'Open' })).toBe(before);
    expect(document.activeElement).toBe(before);
  });

  it.each(detachables)('%s: keeps its element when the root unmounts', async (_name, Comp) => {
    const handle = Comp.createHandle();
    const Example = ({ withRoot }: { withRoot: boolean }) => (
      <>
        <Comp.Trigger handle={handle}>
          <button type="button">Open</button>
        </Comp.Trigger>
        {withRoot && <Comp.Root handle={handle} />}
      </>
    );
    const { rerender } = render(<Example withRoot />);
    await settle();
    const before = screen.getByRole('button', { name: 'Open' });
    rerender(<Example withRoot={false} />);
    await settle();
    expect(screen.getByRole('button', { name: 'Open' })).toBe(before);
  });
});

describe('interactive components the agent cannot see', () => {
  it('FilterChip is listed as a checkbox', async () => {
    render(<FilterChip>Unread</FilterChip>);
    await settle();
    expect(live()).toEqual([expect.objectContaining({ component: 'checkbox', label: 'Unread' })]);
  });

  it('TabsNav links are listed', async () => {
    render(
      <TabsNav.Root>
        <TabsNav.Link href="#overview" active>
          Overview
        </TabsNav.Link>
        <TabsNav.Link href="#billing">Billing</TabsNav.Link>
      </TabsNav.Root>,
    );
    await settle();
    expect(live().map((entry) => entry.label)).toEqual(expect.arrayContaining(['Overview', 'Billing']));
  });

  it('CreditCard.TextField is listed as an input', async () => {
    render(
      <>
        <label htmlFor="holder">Cardholder</label>
        <CreditCard.Root>
          <CreditCard.TextField id="holder" />
        </CreditCard.Root>
      </>,
    );
    await settle();
    expect(live()).toEqual([expect.objectContaining({ component: 'input', label: 'Cardholder' })]);
  });

  it('a standalone Calendar exposes its selected day', async () => {
    render(<Calendar aria-label="Start date" defaultValue={parseDate('2020-02-03')} />);
    await settle();
    expect(live().some((entry) => entry.value === '2020-02-03')).toBe(true);
  });
});

// Guards that pass today and aren't covered by the other agent test files.
describe('robustness guards', () => {
  it('works under StrictMode: one entry per component, and act still lands', async () => {
    renderPlain(
      <React.StrictMode>
        <Checkbox aria-label="Strict" />
        <Select.Root
          items={[
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ]}
          defaultValue="a"
        >
          <Select.Trigger aria-label="Letter" />
        </Select.Root>
      </React.StrictMode>,
      { wrapper: WithProvider },
    );
    await settle();
    expect(live().map((entry) => entry.label)).toEqual(['Strict', 'Letter']);
    const result = await run([
      { ref: 'Strict', action: 'setChecked', args: [true] },
      { ref: 'Letter', action: 'setValue', args: ['B'] },
    ]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('combobox', { name: 'Letter' })).toHaveTextContent('B');
  });

  it('a step that unmounts the next target fails that step instead of hanging', async () => {
    const Example = () => {
      const [show, setShow] = React.useState(true);
      return (
        <>
          <Button onClick={() => setShow(false)}>Hide</Button>
          {show && <Checkbox aria-label="Gone" />}
        </>
      );
    };
    render(<Example />);
    const result = await run([
      { ref: 'Hide', action: 'press' },
      { ref: 'Gone', action: 'setChecked', args: [true] },
    ]);
    expect(result.ok).toBe(false);
    expect(result.error?.step).toBe(1);
  });

  it('an agent flow across popups logs no React lifecycle warnings', async () => {
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previous = env.IS_REACT_ACT_ENVIRONMENT;
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    env.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      render(
        <>
          <label htmlFor="name">Name</label>
          <TextField.Input id="name" defaultValue="x" />
          <RadioGroup.Root aria-label="Plan" defaultValue="free">
            <RadioGroup.Item value="free">Free</RadioGroup.Item>
            <RadioGroup.Item value="pro">Pro</RadioGroup.Item>
          </RadioGroup.Root>
          <Popover.Root>
            <Popover.Trigger>
              <button type="button">Filters</button>
            </Popover.Trigger>
            <Popover.Content>
              <Checkbox aria-label="Archived" />
            </Popover.Content>
          </Popover.Root>
          <Dialog.Root>
            <Dialog.Trigger>
              <Button>Edit</Button>
            </Dialog.Trigger>
            <Dialog.Content>
              <Dialog.Title>Edit it</Dialog.Title>
              <Dialog.Close>
                <Button>Done</Button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Root>
        </>,
      );
      const result = await run([
        { ref: 'Name', action: 'setValue', args: ['y'] },
        { ref: 'Plan', action: 'setValue', args: ['Pro'] },
        { ref: 'Filters', action: 'setOpen', args: [true] },
        { ref: 'Archived', action: 'setChecked', args: [true] },
        { ref: 'Edit', action: 'setOpen', args: [true] },
        { ref: 'Done', action: 'press' },
      ]);
      expect(result.ok, result.error?.message).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 100));
    } finally {
      env.IS_REACT_ACT_ENVIRONMENT = previous;
    }
    const messages = error.mock.calls.map((call) => String(call[0]));
    expect(
      messages.filter((message) =>
        /flushSync|Cannot update a component|Maximum update depth|unique "key"|while rendering a different component/.test(
          message,
        ),
      ),
    ).toEqual([]);
  });
});
