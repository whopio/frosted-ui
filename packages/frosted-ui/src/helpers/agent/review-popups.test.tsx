import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { DropdownMenu } from '../../components/dropdown-menu';
import { Sheet } from '../../components/sheet';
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
  document.elementFromPoint ??= () => null;
});

afterEach(cleanup);

const wrap = (ui: React.ReactElement) => (
  <AgentProvider>
    <Theme>{ui}</Theme>
  </AgentProvider>
);
const render = (ui: React.ReactElement) => renderPlain(wrap(ui));

const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const find = (component: string) => live().find((entry) => entry.component === component);
const byLabel = (label: string) => live().find((entry) => entry.label === label);
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const run = async (steps: Parameters<typeof agent.act>[0]['steps']) => {
  const result = await attempt(steps);
  expect(result.ok, result.error?.message).toBe(true);
  return result;
};
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
// vaul's open/close transition.
const vaulTransition = () => wait(600);

describe('a popup with more than one trigger', () => {
  it('two triggers inside one Dialog.Root: the agent can use either', async () => {
    render(
      <Dialog.Root>
        <Dialog.Trigger>
          <Button>Open from header</Button>
        </Dialog.Trigger>
        <Dialog.Trigger>
          <Button>Open from footer</Button>
        </Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Title>Invite</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
    );
    // A popup with several triggers takes no label from them; it lists each as a button to press.
    expect(find('dialog')).toMatchObject({ buttons: ['Open from header', 'Open from footer'] });
    await run([{ ref: 'dialog', action: 'press', args: ['Open from header'] }]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('detached triggers with payloads (one per row): the agent can open the first row', async () => {
    const handle = Dialog.createHandle<string>();
    render(
      <>
        <Dialog.Trigger handle={handle} payload="Alpha">
          <Button>Edit Alpha</Button>
        </Dialog.Trigger>
        <Dialog.Trigger handle={handle} payload="Beta">
          <Button>Edit Beta</Button>
        </Dialog.Trigger>
        <Dialog.Root handle={handle}>
          {({ payload }) => (
            <Dialog.Content>
              <Dialog.Title>Edit {payload}</Dialog.Title>
            </Dialog.Content>
          )}
        </Dialog.Root>
      </>,
    );
    await run([{ ref: 'dialog', action: 'press', args: ['Edit Alpha'] }]);
    await wait(50);
    expect(screen.getByRole('dialog')).toHaveTextContent('Edit Alpha');
  });

  it('detached menu triggers: the agent can press an item through the first trigger', async () => {
    const handle = DropdownMenu.createHandle();
    const onRename = vi.fn();
    render(
      <>
        <DropdownMenu.Trigger handle={handle}>
          <Button>Row 1 actions</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Trigger handle={handle}>
          <Button>Row 2 actions</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Root handle={handle}>
          <DropdownMenu.Content>
            <DropdownMenu.Item onClick={onRename}>Rename</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </>,
    );
    await run([
      { ref: 'menu', action: 'press', args: ['Row 1 actions'] },
      { ref: 'menu', action: 'press', args: ['Rename'] },
    ]);
    expect(onRename).toHaveBeenCalledTimes(1);
  });

  it('removing one of two detached triggers keeps the dialog listed by the other', async () => {
    const handle = Dialog.createHandle();
    const Example = ({ second }: { second: boolean }) => (
      <>
        <Dialog.Trigger handle={handle}>
          <Button>Invite</Button>
        </Dialog.Trigger>
        {second && (
          <Dialog.Trigger handle={handle}>
            <Button>Invite again</Button>
          </Dialog.Trigger>
        )}
        <Dialog.Root handle={handle}>
          <Dialog.Content>
            <Dialog.Title>Invite people</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </>
    );
    const { rerender } = renderPlain(wrap(<Example second />));
    rerender(wrap(<Example second={false} />));
    await wait(50);
    expect(find('dialog')).toMatchObject({ label: 'Invite' });
  });
});

describe('Sheet (vaul): the agent opens and closes it the way a person does', () => {
  it('runs onClose when the agent closes it', async () => {
    const onClose = vi.fn();
    render(
      <Sheet.Root defaultOpen onClose={onClose}>
        <Sheet.Content>
          <Sheet.Title>Member sheet</Sheet.Title>
        </Sheet.Content>
      </Sheet.Root>,
    );
    await wait(50);
    await run([{ ref: 'drawer', action: 'setOpen', args: [false] }]);
    await vaulTransition();
    expect(onClose).toHaveBeenCalled();
  });

  it('runs onAnimationEnd when the agent opens it', async () => {
    const onAnimationEnd = vi.fn();
    render(
      <Sheet.Root onAnimationEnd={onAnimationEnd}>
        <Sheet.Trigger>
          <Button>Member</Button>
        </Sheet.Trigger>
        <Sheet.Content>
          <Sheet.Title>Member sheet</Sheet.Title>
        </Sheet.Content>
      </Sheet.Root>,
    );
    await run([{ ref: 'Member', action: 'setOpen', args: [true] }]);
    await vaulTransition();
    expect(onAnimationEnd).toHaveBeenCalledWith(true);
  });

  it('calls onOpenChange with just `open`, as vaul does for a person', async () => {
    const onOpenChange = vi.fn();
    render(
      <Sheet.Root onOpenChange={onOpenChange}>
        <Sheet.Trigger>
          <Button>Member</Button>
        </Sheet.Trigger>
        <Sheet.Content>
          <Sheet.Title>Member sheet</Sheet.Title>
        </Sheet.Content>
      </Sheet.Root>,
    );
    await run([{ ref: 'Member', action: 'setOpen', args: [true] }]);
    expect(onOpenChange.mock.calls[0]).toEqual([true]);
  });

  function NestedSheets() {
    return (
      <Sheet.Root defaultOpen>
        <Sheet.Content data-testid="outer">
          <Sheet.Title>Outer</Sheet.Title>
          <Sheet.NestedRoot>
            <Sheet.Trigger>
              <Button>Open inner</Button>
            </Sheet.Trigger>
            <Sheet.Content>
              <Sheet.Title>Inner</Sheet.Title>
            </Sheet.Content>
          </Sheet.NestedRoot>
        </Sheet.Content>
      </Sheet.Root>
    );
  }

  it('NestedRoot opened by the agent scales the outer sheet back, as for a person', async () => {
    render(<NestedSheets />);
    await wait(50);
    await run([{ ref: 'Open inner', action: 'setOpen', args: [true] }]);
    await wait(50);
    expect(screen.getByTestId('outer').style.transform).toMatch(/scale\(0\.98/);
  });

  it('NestedRoot opened by a person and closed by the agent does not leave the outer sheet scaled', async () => {
    render(<NestedSheets />);
    await wait(50);
    fireEvent.click(screen.getByRole('button', { name: 'Open inner' }));
    await wait(50);
    expect(screen.getByTestId('outer').style.transform).toMatch(/scale\(0\.98/);
    const inner = byLabel('Inner');
    if (!inner) throw new Error('Inner drawer not in snapshot');
    await run([{ ref: inner.ref, action: 'setOpen', args: [false] }]);
    await vaulTransition();
    expect(screen.getByTestId('outer').style.transform).toMatch(/scale\(1\)/);
  });
});

// Passing guards for popup behavior the other test files don't cover.
describe('popup guards (passing)', () => {
  it('a controlled dialog whose parent ignores onOpenChange stays closed, and the agent is told', async () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog.Root open={false} onOpenChange={onOpenChange}>
        <Dialog.Trigger>
          <Button>Refund</Button>
        </Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Title>Refund payment</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
    );
    const result = await attempt([{ ref: 'Refund', action: 'setOpen', args: [true] }]);
    expect(result.ok).toBe(false);
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a dialog a person opened hides the page behind it, and the agent can close it', async () => {
    render(
      <>
        <Button>Outside</Button>
        <Dialog.Root>
          <Dialog.Trigger>
            <Button>Refund</Button>
          </Dialog.Trigger>
          <Dialog.Content>
            <Dialog.Title>Refund payment</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refund' }));
    await wait(50);
    expect(byLabel('Outside')).toBeUndefined();
    await run([{ ref: 'dialog', action: 'setOpen', args: [false] }]);
    await wait(50);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(byLabel('Outside')).toBeDefined();
  });

  it('a closed keepMounted dialog does not expose the fields inside it', async () => {
    const onChange = vi.fn();
    render(
      <Dialog.Root>
        <Dialog.Trigger>
          <Button>Refund</Button>
        </Dialog.Trigger>
        <Dialog.Content keepMounted>
          <Dialog.Title>Refund payment</Dialog.Title>
          <TextField.Input aria-label="Reason" onChange={(event) => onChange(event.target.value)} />
        </Dialog.Content>
      </Dialog.Root>,
    );
    await wait(50);
    expect(byLabel('Reason')).toBeUndefined();
    expect((await attempt([{ ref: 'Reason', action: 'setValue', args: ['x'] }])).ok).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a submenu the agent opened is closed again when the menu reopens', async () => {
    render(
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <Button>Actions</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item>Rename</DropdownMenu.Item>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger>Move to</DropdownMenu.SubTrigger>
            <DropdownMenu.SubContent>
              <DropdownMenu.Item>Archive</DropdownMenu.Item>
            </DropdownMenu.SubContent>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );
    await run([
      { ref: 'Actions', action: 'setOpen', args: [true] },
      { ref: 'Move to', action: 'setOpen', args: [true] },
      { ref: 'Actions', action: 'setOpen', args: [false] },
    ]);
    await wait(50);
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    await wait(50);
    expect(screen.getAllByRole('menu')).toHaveLength(1);
  });

  it('a menu item with closeOnClick={false} keeps the menu open for the next press', async () => {
    const first = vi.fn();
    const second = vi.fn();
    render(
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <Button>Actions</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item closeOnClick={false} onClick={first}>
            Alpha
          </DropdownMenu.Item>
          <DropdownMenu.Item onClick={second}>Beta</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>,
    );
    await run([
      { ref: 'Actions', action: 'press', args: ['Alpha'] },
      { ref: 'Actions', action: 'press', args: ['Beta'] },
    ]);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    await wait(50);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
