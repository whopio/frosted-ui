import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';

import { AgentProvider } from '../../agent';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { Button } from '../../components/button';
import { Checkbox } from '../../components/checkbox';
import { Dialog } from '../../components/dialog';
import { Select } from '../../components/select';
import { TextField } from '../../components/text-field';

let approve = false;
const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper: AgentProvider });

const agent = createAgent({ allow: (step) => !step.confirm || approve });

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView ??= vi.fn();
  window.HTMLElement.prototype.hasPointerCapture ??= () => false;
  window.HTMLElement.prototype.releasePointerCapture ??= vi.fn();
});

afterEach(() => {
  cleanup();
  approve = false;
});

const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const find = (component: string) => live().find((entry) => entry.component === component);
// Not wrapped in React's test `act()`: it holds renders until it ends, and the bridge
// checks each change once React commits it, as in a browser.
const run = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });

const visibility = [
  { value: 'private', label: 'Private' },
  { value: 'internal', label: 'Internal' },
  { value: 'public', label: 'Public' },
];

function ProjectSettings({ onSave, onDelete }: { onSave: (data: unknown) => void; onDelete: () => void }) {
  const [name, setName] = React.useState('Apollo');
  const [vis, setVis] = React.useState<string | null>('private');
  const [digest, setDigest] = React.useState(false);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ name, vis, digest });
      }}
    >
      <label htmlFor="name">Project name</label>
      <TextField.Input id="name" value={name} onChange={(event) => setName(event.target.value)} />

      <Select.Root items={visibility} value={vis} onValueChange={(value) => setVis(value as string | null)}>
        <Select.Trigger aria-label="Visibility" />
        <Select.Content>
          {visibility.map((item) => (
            <Select.Item key={item.value} value={item.value}>
              {item.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>

      <Checkbox checked={digest} onCheckedChange={setDigest}>
        Weekly digest
      </Checkbox>

      <Button type="submit">Save</Button>
      <Button render={<a href="/billing" />} nativeButton={false}>
        Billing
      </Button>

      <Dialog.Root>
        <Dialog.Trigger>
          <Button type="button">Delete project</Button>
        </Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Title>Delete Apollo?</Dialog.Title>
          <Dialog.Close>
            <Button type="button">Cancel</Button>
          </Dialog.Close>
          <Dialog.Close>
            <Button type="button" data-agent-confirm="Deletes the project" onClick={onDelete}>
              Delete forever
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Root>
    </form>
  );
}

describe('without AgentProvider', () => {
  it('lists nothing, and uncontrolled defaults still reach base-ui', () => {
    renderPlain(
      <>
        <Checkbox defaultChecked>Weekly digest</Checkbox>
        <Select.Root items={visibility} defaultValue="internal">
          <Select.Trigger aria-label="Visibility" />
        </Select.Root>
      </>,
    );
    expect(live()).toEqual([]);
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toHaveTextContent('Internal');

    act(() => {
      fireEvent.click(screen.getByRole('checkbox'));
    });
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
  });
});

describe('agent bridge on frosted-ui (Option A spike)', () => {
  it('Checkbox: lists, checks, and sees a person', async () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox onCheckedChange={onCheckedChange}>Weekly digest</Checkbox>);
    expect(find('checkbox')).toMatchObject({ label: 'Weekly digest', checked: false, actions: ['setChecked'] });

    const result = await run([{ ref: 'Weekly digest', action: 'setChecked', args: [true] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange).toHaveBeenLastCalledWith(true, expect.anything());

    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox'));
    });
    expect(find('checkbox')?.checked).toBe(false);
  });

  it('TextField: fills an uncontrolled input through onChange', async () => {
    const onChange = vi.fn();
    render(
      <>
        <label htmlFor="email">Email</label>
        <TextField.Input id="email" defaultValue="a@b.co" onChange={(event) => onChange(event.target.value)} />
      </>,
    );
    expect(find('input')).toMatchObject({ label: 'Email', value: 'a@b.co' });

    const result = await run([{ ref: 'Email', action: 'setValue', args: ['hi@whop.com'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('hi@whop.com');
    expect(onChange).toHaveBeenLastCalledWith('hi@whop.com');
  });

  it('Select: lists items while closed and selects by label', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root items={visibility} defaultValue="private" onValueChange={onValueChange}>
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
    const entry = find('select');
    expect(entry).toMatchObject({ label: 'Visibility', value: 'private' });
    expect(entry?.items?.map((item) => item.label)).toEqual(['Private', 'Internal', 'Public']);

    const result = await run([{ ref: 'Visibility', action: 'setValue', args: ['Public'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith('public', expect.anything());
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toHaveTextContent('Public');

    const refused = await run([{ ref: 'Visibility', action: 'setValue', args: ['Secret'] }]);
    expect(refused.ok).toBe(false);
  });

  it('Button: presses a button, and sees a Button rendered as a link', async () => {
    const onClick = vi.fn();
    render(
      <>
        <Button onClick={onClick}>Save</Button>
        <Button render={<a href="/billing" />} nativeButton={false}>
          Billing
        </Button>
      </>,
    );
    expect(live().map((entry) => entry.label)).toEqual(expect.arrayContaining(['Save', 'Billing']));

    const result = await run([{ ref: 'Save', action: 'press' }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a whole settings task in one act call, with a confirm-gated delete', async () => {
    const onSave = vi.fn();
    const onDelete = vi.fn();
    render(<ProjectSettings onSave={onSave} onDelete={onDelete} />);

    const result = await run([
      { ref: 'Project name', action: 'setValue', args: ['Atlas'] },
      { ref: 'Visibility', action: 'setValue', args: ['Internal'] },
      { ref: 'Weekly digest', action: 'setChecked', args: [true] },
      { ref: 'Save', action: 'press' },
    ]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onSave).toHaveBeenLastCalledWith({ name: 'Atlas', vis: 'internal', digest: true });

    const remove = [{ ref: 'Delete project', action: 'press', args: ['Delete forever'] }];
    const refused = await run(remove);
    expect(refused.ok).toBe(false);
    expect(onDelete).not.toHaveBeenCalled();

    approve = true;
    const done = await run(remove);
    expect(done.ok, done.error?.message).toBe(true);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
