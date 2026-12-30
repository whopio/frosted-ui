import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import * as Theirs_Input from '@ui-sdk/react/input';
import * as Theirs_Popover from '@ui-sdk/react/popover';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Button } from '../../components/button';
import { ContextMenu } from '../../components/context-menu';
import { Dialog } from '../../components/dialog';
import { DropdownMenu } from '../../components/dropdown-menu';
import { Popover } from '../../components/popover';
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
  document.elementFromPoint ??= () => null;
  window.matchMedia ??= (query: string) =>
    ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as never;
});

afterEach(cleanup);

const render = (ui: React.ReactElement) =>
  renderPlain(
    <AgentProvider>
      <Theme>{ui}</Theme>
    </AgentProvider>,
  );
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const settle = (ms = 50) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

describe('a popover the agent opened, then acting outside it', () => {
  const openThenOutside = async (ui: React.ReactElement, label: string) => {
    render(ui);
    const result = await attempt([
      { ref: label, action: 'setOpen', args: [true] },
      { ref: `${label} outside`, action: 'setValue', args: ['x'] },
    ]);
    await settle(100);
    const shown = !!screen.queryByText(`${label} body`);
    cleanup();
    return { ok: result.ok, shown, open: result.open?.map((entry) => entry.label) };
  };

  it('stays open, as ui-sdk’s own popover does, and the result lists it as open', async () => {
    const theirs = await openThenOutside(
      <>
        <Theirs_Popover.Popover>
          <Theirs_Popover.PopoverTrigger>Theirs</Theirs_Popover.PopoverTrigger>
          <Theirs_Popover.PopoverContent>Theirs body</Theirs_Popover.PopoverContent>
        </Theirs_Popover.Popover>
        <Theirs_Input.Input aria-label="Theirs outside" />
      </>,
      'Theirs',
    );
    const ours = await openThenOutside(
      <>
        <Popover.Root>
          <Popover.Trigger>
            <Button>Ours</Button>
          </Popover.Trigger>
          <Popover.Content>Ours body</Popover.Content>
        </Popover.Root>
        <TextField.Input aria-label="Ours outside" />
      </>,
      'Ours',
    );
    expect(theirs).toEqual({ ok: true, shown: true, open: ['Theirs'] });
    expect(ours).toEqual({ ok: true, shown: true, open: ['Ours'] });
  });
});

// A trigger child that counts its renders, as an app's own button component would.
const Counted = React.forwardRef<HTMLButtonElement, React.ComponentProps<'button'> & { counts: number[] }>(
  function Counted({ counts, ...props }, ref) {
    counts[0] = (counts[0] ?? 0) + 1;
    return <button ref={ref} type="button" {...props} />;
  },
);

describe('what a person does renders and calls as without the agent', () => {
  it('an uncontrolled popover a person opens shows in the same click, and the app hears it once', async () => {
    const onOpenChange = vi.fn();
    render(
      <Popover.Root onOpenChange={onOpenChange}>
        <Popover.Trigger>
          <Button>Filters</Button>
        </Popover.Trigger>
        <Popover.Content>Filter body</Popover.Content>
      </Popover.Root>,
    );
    act(() => screen.getByRole('button', { name: 'Filters' }).click());
    expect(screen.getByText('Filter body')).toBeInTheDocument();
    expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true]);
  });

  it('a third and later detached trigger do not render the ones already there again', async () => {
    const handle = Dialog.createHandle<string>();
    const counts: number[][] = [];
    function Rows({ rows }: { rows: number }) {
      return Array.from({ length: rows }, (_, at) => {
        counts[at] ??= [];
        return (
          <Dialog.Trigger key={at} handle={handle} payload={`Row ${at}`}>
            <Counted counts={counts[at]}>Edit {at}</Counted>
          </Dialog.Trigger>
        );
      });
    }
    const ui = (rows: number) => (
      <AgentProvider>
        <Theme>
          <Rows rows={rows} />
          <Dialog.Root handle={handle}>
            <Dialog.Content>
              <Dialog.Title>Edit</Dialog.Title>
            </Dialog.Content>
          </Dialog.Root>
        </Theme>
      </AgentProvider>
    );
    const { rerender } = renderPlain(ui(2));
    const before = counts[0][0];
    rerender(ui(3));
    rerender(ui(10));
    expect(counts[0][0] - before).toBe(2);
  });
});

describe('which trigger the agent opens a popup from', () => {
  const Rows = ({ hide }: { hide?: (at: number) => React.HTMLAttributes<HTMLElement> }) => {
    const [handle] = React.useState(() => DropdownMenu.createHandle());
    const [opened, setOpened] = React.useState<string>();
    return (
      <>
        {['Ann', 'Bo', 'Cy'].map((name, at) => (
          <span key={name} {...hide?.(at)}>
            <DropdownMenu.Trigger handle={handle}>
              <Button onClick={() => setOpened(name)}>Row {name}</Button>
            </DropdownMenu.Trigger>
          </span>
        ))}
        <DropdownMenu.Root handle={handle}>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Opened from {opened}</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </>
    );
  };

  it('several triggers without payloads open it from the first one a person can see', async () => {
    render(<Rows hide={(at) => (at === 0 ? { hidden: true } : at === 1 ? { inert: true } : {})} />);
    const result = await attempt([{ ref: 'menu', action: 'setOpen', args: [true] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('menuitem')).toHaveTextContent('Opened from Cy');
  });

  it('with payloads it refuses, naming at most five and suggesting a press on one by its label', async () => {
    const handle = Dialog.createHandle<number>();
    render(
      <>
        {Array.from({ length: 7 }, (_, at) => (
          <Dialog.Trigger key={at} handle={handle} payload={at}>
            <Button>Edit item {at}</Button>
          </Dialog.Trigger>
        ))}
        <Dialog.Root handle={handle}>
          <Dialog.Content>
            <Dialog.Title>Edit</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    const result = await attempt([{ ref: 'dialog', action: 'setOpen', args: [true] }]);
    const message = result.error?.message ?? '';
    expect(result.ok).toBe(false);
    expect(message).toContain('opens from 7 buttons');
    expect(message).toContain('"Edit item 4", and 2 more');
    expect(message).not.toContain('"Edit item 5"');
    expect(message).toContain('{"ref":"Edit item 0","action":"press"}');
    const followed = await attempt([{ ref: 'Edit item 0', action: 'press' }]);
    expect(followed.ok, followed.error?.message).toBe(true);
  });

  it('a context menu opens from its area, as a right click opens it', async () => {
    const onDuplicate = vi.fn();
    render(
      <ContextMenu.Root>
        <ContextMenu.Trigger>
          <div aria-label="Invoice #42">Invoice #42</div>
        </ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Item onClick={onDuplicate}>Duplicate</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>,
    );
    const result = await attempt([{ ref: 'Invoice #42', action: 'press', args: ['Duplicate'] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(onDuplicate).toHaveBeenCalledTimes(1);
  });

  it('a button inside a context menu’s area presses that button, and the menu stays closed', async () => {
    const onArchive = vi.fn();
    render(
      <ContextMenu.Root>
        <ContextMenu.Trigger>
          <div aria-label="Invoice #42">
            Invoice #42
            <Button onClick={onArchive}>Archive</Button>
          </div>
        </ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Item>Duplicate</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>,
    );
    const result = await attempt([{ ref: 'Archive', action: 'press' }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(onArchive).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  // A closed popup is listed through its triggers, so these have one a person can't see.
  const Unseen = ({ open, onOpenChange }: { open?: boolean; onOpenChange?: (open: boolean) => void }) => (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger>
        <Button style={{ display: 'none' }}>Settings</Button>
      </Dialog.Trigger>
      <Dialog.Content>
        <Dialog.Title>Settings</Dialog.Title>
      </Dialog.Content>
    </Dialog.Root>
  );

  it('a popup with no trigger to see opens when the app controls it, and the app can refuse', async () => {
    function App({ refuse }: { refuse: boolean }) {
      const [open, setOpen] = React.useState(false);
      return <Unseen open={open} onOpenChange={(next) => !refuse && setOpen(next)} />;
    }
    render(<App refuse={false} />);
    const opened = await attempt([{ ref: 'Settings', action: 'setOpen', args: [true] }]);
    await settle();
    expect(opened.ok, opened.error?.message).toBe(true);
    expect(screen.getByRole('dialog')).toHaveTextContent('Settings');
    cleanup();
    render(<App refuse />);
    const refused = await attempt([{ ref: 'Settings', action: 'setOpen', args: [true] }]);
    await settle();
    expect(refused.ok).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('an uncontrolled popup with no trigger to see is refused, rather than reported open', async () => {
    render(<Unseen />);
    const result = await attempt([{ ref: 'Settings', action: 'setOpen', args: [true] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain('no button on the page to open it from');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('a popup the agent opens leaves the person’s focus where it is', () => {
  const Notes = () => <TextField.Input aria-label="Notes" />;

  it('a menu stays open with the person still in their field, and closing leaves them there', async () => {
    render(
      <>
        <Notes />
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            <Button>Actions</Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Rename</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    act(() => notes.focus());
    await attempt([{ ref: 'Actions', action: 'setOpen', args: [true] }]);
    await settle(100);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(document.activeElement).toBe(notes);
    await attempt([{ ref: 'Actions', action: 'setOpen', args: [false] }]);
    await settle(100);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(notes);
  });

  it('pressing a menu item through its trigger leaves the person in their field', async () => {
    const onRename = vi.fn();
    render(
      <>
        <Notes />
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            <Button>Actions</Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content>
            <DropdownMenu.Item onClick={onRename}>Rename</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    act(() => notes.focus());
    const result = await attempt([{ ref: 'Actions', action: 'press', args: ['Rename'] }]);
    await settle(100);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onRename).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(notes);
  });

  it('a row menu the agent opens with its own button does not focus its first item', async () => {
    function Table() {
      const [handle] = React.useState(() => DropdownMenu.createHandle<string>());
      return (
        <>
          {['Ann', 'Bo'].map((name) => (
            <DropdownMenu.Trigger key={name} handle={handle} payload={name}>
              <Button>More for {name}</Button>
            </DropdownMenu.Trigger>
          ))}
          <DropdownMenu.Root handle={handle}>
            {({ payload }) => (
              <DropdownMenu.Content>
                <DropdownMenu.Item>Remove {payload}</DropdownMenu.Item>
              </DropdownMenu.Content>
            )}
          </DropdownMenu.Root>
        </>
      );
    }
    render(
      <>
        <Notes />
        <Table />
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    act(() => notes.focus());
    const result = await attempt([{ ref: 'More for Bo', action: 'press' }]);
    await settle(100);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('menuitem')).toHaveTextContent('Remove Bo');
    expect(document.activeElement).toBe(notes);
  });

  it('a modal dialog left open keeps the person typing in their field', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Notes />
        <Dialog.Root>
          <Dialog.Trigger>
            <Button>Invite</Button>
          </Dialog.Trigger>
          <Dialog.Content>
            <Dialog.Title>Invite people</Dialog.Title>
            <TextField.Input aria-label="Email" />
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    const notes = screen.getByLabelText<HTMLInputElement>('Notes');
    act(() => notes.focus());
    await attempt([{ ref: 'Invite', action: 'setOpen', args: [true] }]);
    await settle(100);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('abc');
    expect(document.activeElement).toBe(notes);
    expect(notes.value).toBe('abc');
  });

  it('once the person goes into it, closing it with Escape returns them to its trigger, not the page', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Notes />
        <Popover.Root>
          <Popover.Trigger>
            <Button>Filters</Button>
          </Popover.Trigger>
          <Popover.Content>
            <TextField.Input aria-label="Min amount" />
          </Popover.Content>
        </Popover.Root>
      </>,
    );
    act(() => screen.getByLabelText('Notes').focus());
    await attempt([{ ref: 'Filters', action: 'setOpen', args: [true] }]);
    await settle(100);
    await user.click(screen.getByLabelText('Min amount'));
    await user.keyboard('{Escape}');
    await settle(100);
    expect(screen.queryByLabelText('Min amount')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Filters' }));
  });

  it('with nothing focused, opening and closing a dialog leaves nothing focused', async () => {
    render(
      <Dialog.Root>
        <Dialog.Trigger>
          <Button>Invite</Button>
        </Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Title>Invite people</Dialog.Title>
          <TextField.Input aria-label="Email" />
        </Dialog.Content>
      </Dialog.Root>,
    );
    await attempt([{ ref: 'Invite', action: 'setOpen', args: [true] }]);
    await settle(100);
    expect(document.activeElement).toBe(document.body);
    await attempt([{ ref: 'Invite', action: 'setOpen', args: [false] }]);
    await settle(100);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it('a person having been inside it before does not count for the agent’s next open', async () => {
    const user = userEvent.setup();
    render(
      <Popover.Root>
        <Popover.Trigger>
          <Button>Filters</Button>
        </Popover.Trigger>
        <Popover.Content>
          <TextField.Input aria-label="Min amount" />
        </Popover.Content>
      </Popover.Root>,
    );
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.click(screen.getByLabelText('Min amount'));
    await user.keyboard('{Escape}');
    await settle(100);
    act(() => (document.activeElement as HTMLElement).blur());
    await attempt([{ ref: 'Filters', action: 'setOpen', args: [true] }]);
    await settle(100);
    await attempt([{ ref: 'Filters', action: 'setOpen', args: [false] }]);
    await settle(100);
    expect(screen.queryByLabelText('Min amount')).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it('a sheet the agent opens and closes leaves the person in their field', async () => {
    render(
      <>
        <Notes />
        <Sheet.Root>
          <Sheet.Trigger>
            <Button>Edit profile</Button>
          </Sheet.Trigger>
          <Sheet.Content>
            <Sheet.Title>Profile</Sheet.Title>
            <TextField.Input aria-label="Name" />
          </Sheet.Content>
        </Sheet.Root>
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    act(() => notes.focus());
    await attempt([{ ref: 'Edit profile', action: 'setOpen', args: [true] }]);
    await settle(100);
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(document.activeElement).toBe(notes);
    await attempt([{ ref: 'Edit profile', action: 'setOpen', args: [false] }]);
    await settle(400);
    expect(document.activeElement).toBe(notes);
  });

  it('a person who opens the same dialog afterwards still gets focus moved into it', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Notes />
        <Dialog.Root>
          <Dialog.Trigger>
            <Button>Invite</Button>
          </Dialog.Trigger>
          <Dialog.Content>
            <Dialog.Title>Invite people</Dialog.Title>
            <TextField.Input aria-label="Email" />
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    act(() => screen.getByLabelText('Notes').focus());
    await attempt([{ ref: 'Invite', action: 'setOpen', args: [true] }]);
    await attempt([{ ref: 'Invite', action: 'setOpen', args: [false] }]);
    await settle(100);
    await user.click(screen.getByRole('button', { name: 'Invite' }));
    await settle(100);
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });
});
