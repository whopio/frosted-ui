import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { DropdownMenu } from '../../components/dropdown-menu';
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

const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const find = (component: string) => live().find((entry) => entry.component === component);
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const run = async (steps: Parameters<typeof agent.act>[0]['steps']) => {
  const result = await attempt(steps);
  expect(result.ok, result.error?.message).toBe(true);
  return result;
};
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

type Member = { id: string; name: string };
const members: Member[] = [
  { id: 'm1', name: 'Jane Doe' },
  { id: 'm2', name: 'John Roe' },
  { id: 'm3', name: 'Kim Lee' },
];

function MembersTable({ onSave, onRemove }: { onSave: (id?: string) => void; onRemove: (id?: string) => void }) {
  const [dialog] = React.useState(() => Dialog.createHandle<Member>());
  const [menu] = React.useState(() => DropdownMenu.createHandle<Member>());
  return (
    <>
      <table>
        <tbody>
          {members.map((member) => (
            <tr key={member.id}>
              <td>{member.name}</td>
              <td>
                <Dialog.Trigger handle={dialog} payload={member}>
                  <Button>Edit</Button>
                </Dialog.Trigger>
              </td>
              <td>
                <DropdownMenu.Trigger handle={menu} payload={member}>
                  <Button aria-label={`More for ${member.name}`}>More</Button>
                </DropdownMenu.Trigger>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <DropdownMenu.Root handle={menu}>
        {({ payload }) => (
          <DropdownMenu.Content>
            <DropdownMenu.Item onClick={() => onRemove(payload?.id)}>Remove</DropdownMenu.Item>
          </DropdownMenu.Content>
        )}
      </DropdownMenu.Root>
      <Dialog.Root handle={dialog}>
        {({ payload }) => (
          <Dialog.Content>
            <Dialog.Title>Edit {payload?.name}</Dialog.Title>
            <Button onClick={() => onSave(payload?.id)}>Save member</Button>
          </Dialog.Content>
        )}
      </Dialog.Root>
    </>
  );
}

describe('a popup opened from a trigger in each row', () => {
  it('each row trigger is a button the agent finds by its row, and opening it hands the dialog its row', async () => {
    const onSave = vi.fn();
    render(<MembersTable onSave={onSave} onRemove={vi.fn()} />);
    await run([{ ref: 'John Roe', action: 'press', args: ['Edit'] }]);
    await wait(50);
    expect(screen.getByRole('dialog')).toHaveTextContent('Edit John Roe');
    await run([{ ref: 'Save member', action: 'press' }]);
    expect(onSave).toHaveBeenCalledWith('m2');
  });

  it('a row trigger is found by its own label, and the menu item acts on that row', async () => {
    const onRemove = vi.fn();
    render(<MembersTable onSave={vi.fn()} onRemove={onRemove} />);
    await run([
      { ref: 'More for Kim Lee', action: 'press' },
      { ref: 'menu', action: 'press', args: ['Remove'] },
    ]);
    expect(onRemove).toHaveBeenCalledWith('m3');
  });

  it('opening the dialog without saying which row is refused, naming the rows, and nothing opens', async () => {
    render(<MembersTable onSave={vi.fn()} onRemove={vi.fn()} />);
    const result = await attempt([{ ref: 'dialog', action: 'setOpen', args: [true] }]);
    expect(result.ok).toBe(false);
    expect(result.error?.message).toMatch(/opens from 3 buttons/);
    expect(result.error?.message).toMatch(/Jane Doe/);
    expect(result.error?.message).toMatch(/Kim Lee/);
    await wait(50);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pressing a menu item without saying which row is refused, so it never runs without its row', async () => {
    const onRemove = vi.fn();
    render(<MembersTable onSave={vi.fn()} onRemove={onRemove} />);
    const result = await attempt([{ ref: 'menu', action: 'press', args: ['Remove'] }]);
    expect(result.ok).toBe(false);
    expect(onRemove).not.toHaveBeenCalled();
  });
});

describe('popups with one trigger, or none, open as before', () => {
  it('a single detached trigger opens the dialog with its payload', async () => {
    const handle = Dialog.createHandle<string>();
    render(
      <>
        <Dialog.Trigger handle={handle} payload="Alpha">
          <Button>Edit Alpha</Button>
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
    await run([{ ref: 'dialog', action: 'setOpen', args: [true] }]);
    await wait(50);
    expect(screen.getByRole('dialog')).toHaveTextContent('Edit Alpha');
  });

  it('a trigger inside the root opens it, and the app hears the change once', async () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog.Root onOpenChange={onOpenChange}>
        <Dialog.Trigger>
          <Button>Invite</Button>
        </Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Title>Invite people</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
    );
    await run([{ ref: 'Invite', action: 'setOpen', args: [true] }]);
    await wait(50);
    expect(screen.getByRole('dialog')).toHaveTextContent('Invite people');
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange.mock.calls[0][0]).toBe(true);
  });
});

describe('a list the agent opens only to read its options', () => {
  it('picking an option leaves focus where the person has it, and the list closed', async () => {
    const onValueChange = vi.fn();
    render(
      <>
        <TextField.Input aria-label="Notes" />
        <Select.Root onValueChange={onValueChange}>
          <Select.Trigger aria-label="Fruit" placeholder="Pick" />
          <Select.Content>
            <Select.Item value="apple">Apple</Select.Item>
            <Select.Item value="pear">Pear</Select.Item>
          </Select.Content>
        </Select.Root>
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    notes.focus();
    await run([{ ref: 'Fruit', action: 'setValue', args: ['pear'] }]);
    await wait(100);
    expect(onValueChange).toHaveBeenCalledWith('pear', expect.anything());
    expect(document.activeElement).toBe(notes);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(find('select')).toMatchObject({ value: 'pear' });
  });

  it('picking an option with nothing focused leaves nothing focused, rather than the select', async () => {
    render(
      <Select.Root>
        <Select.Trigger aria-label="Fruit" placeholder="Pick" />
        <Select.Content>
          <Select.Item value="apple">Apple</Select.Item>
          <Select.Item value="pear">Pear</Select.Item>
        </Select.Content>
      </Select.Root>,
    );
    await run([{ ref: 'Fruit', action: 'setValue', args: ['pear'] }]);
    await wait(100);
    expect(document.activeElement).toBe(document.body);
  });

  it('a list a person opens still hands focus back to its trigger when it closes', async () => {
    render(
      <Select.Root>
        <Select.Trigger aria-label="Fruit" placeholder="Pick" />
        <Select.Content>
          <Select.Item value="apple">Apple</Select.Item>
        </Select.Content>
      </Select.Root>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Fruit' });
    act(() => trigger.click());
    await wait(100);
    await run([{ ref: 'Fruit', action: 'setOpen', args: [false] }]);
    await wait(100);
    expect(document.activeElement).toBe(trigger);
  });
});
