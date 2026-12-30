import { parseDate } from '@internationalized/date';
import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Button } from '../../components/button';
import { Checkbox } from '../../components/checkbox';
import { DatePicker } from '../../components/date-picker';
import { Dialog } from '../../components/dialog';
import { Field } from '../../components/field';
import { Popover } from '../../components/popover';
import { RadioGroup } from '../../components/radio-group';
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
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const settle = (ms = 50) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const live = () => agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more');
const byLabel = (label: string) => live().find((entry) => entry.label === label);

describe('a press the app commits later, as it moves the page on', () => {
  it('a radio whose pick moves a wizard to its next step in a transition is reported done', async () => {
    function Wizard() {
      const [plan, setPlan] = React.useState('free');
      const [step, setStep] = React.useState(1);
      if (step === 2) return <p>Plan {plan} chosen</p>;
      return (
        <RadioGroup.Root
          aria-label="Plan"
          value={plan}
          onValueChange={(next) =>
            React.startTransition(() => {
              setPlan(next as string);
              setStep(2);
            })
          }
        >
          <RadioGroup.Item value="free">Free</RadioGroup.Item>
          <RadioGroup.Item value="pro">Pro</RadioGroup.Item>
        </RadioGroup.Root>
      );
    }
    render(<Wizard />);
    const result = await attempt([{ ref: 'Plan', action: 'setValue', args: ['Pro'] }]);
    await settle();
    expect(screen.getByText('Plan pro chosen')).toBeInTheDocument();
    expect(result.ok, result.error?.message).toBe(true);
  });

  it('a checkbox whose check moves the page on in a transition is reported done', async () => {
    function Terms() {
      const [done, setDone] = React.useState(false);
      if (done) return <p>Thanks</p>;
      return (
        <Checkbox checked={false} onCheckedChange={() => React.startTransition(() => setDone(true))}>
          I agree
        </Checkbox>
      );
    }
    render(<Terms />);
    const result = await attempt([{ ref: 'I agree', action: 'setChecked', args: [true] }]);
    await settle();
    expect(screen.getByText('Thanks')).toBeInTheDocument();
    expect(result.ok, result.error?.message).toBe(true);
  });

  it('an error from a press that did not take leaves the snapshot once a person makes the change', async () => {
    function Agree() {
      const [checked, setChecked] = React.useState(false);
      const presses = React.useRef(0);
      return (
        <Checkbox
          checked={checked}
          onCheckedChange={(next) => {
            presses.current++;
            if (presses.current > 1) setTimeout(() => setChecked(next as boolean));
          }}
        >
          Agree
        </Checkbox>
      );
    }
    render(<Agree />);
    const failed = await attempt([{ ref: 'Agree', action: 'setChecked', args: [true] }]);
    expect(failed.ok).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Agree' }));
    await settle(100);
    expect(byLabel('Agree')).toMatchObject({ checked: true });
    expect(byLabel('Agree')).not.toHaveProperty('error');
  });
});

describe('a popup the agent opens with its trigger', () => {
  it('a trigger nobody can see, like a mobile-only one, does not make opening ambiguous', async () => {
    render(
      <Popover.Root>
        <Popover.Trigger>
          <Button style={{ display: 'none' }}>Menu</Button>
        </Popover.Trigger>
        <Popover.Trigger>
          <Button>Menu</Button>
        </Popover.Trigger>
        <Popover.Content>Links</Popover.Content>
      </Popover.Root>,
    );
    const result = await attempt([{ ref: 'popover', action: 'setOpen', args: [true] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.queryByText('Links')).not.toBeNull();
  });

  it('a dialog with an in-root trigger and a detached one, neither with a payload, opens', async () => {
    const handle = Dialog.createHandle();
    render(
      <>
        <Dialog.Trigger handle={handle}>
          <Button>New project (toolbar)</Button>
        </Dialog.Trigger>
        <Dialog.Root handle={handle}>
          <Dialog.Trigger>
            <Button>New project</Button>
          </Dialog.Trigger>
          <Dialog.Content>
            <Dialog.Title>Create project</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    const result = await attempt([{ ref: 'dialog', action: 'setOpen', args: [true] }]);
    await settle();
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeNull();
  });

  it('a dialog the agent opens and closes hands focus back to the field the person was in, not its trigger', async () => {
    render(
      <>
        <TextField.Input aria-label="Notes" />
        <Dialog.Root>
          <Dialog.Trigger>
            <Button>Invite</Button>
          </Dialog.Trigger>
          <Dialog.Content>
            <Dialog.Title>Invite people</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    act(() => notes.focus());
    await attempt([{ ref: 'Invite', action: 'setOpen', args: [true] }]);
    await settle(100);
    await attempt([{ ref: 'Invite', action: 'setOpen', args: [false] }]);
    await settle(100);
    expect(document.activeElement).toBe(notes);
  });
});

describe('a select the agent opens', () => {
  it('a person who closes it with Escape does not lose focus to the page', async () => {
    render(
      <>
        <TextField.Input aria-label="Notes" />
        <Select.Root>
          <Select.Trigger aria-label="Fruit" placeholder="Pick" />
          <Select.Content>
            <Select.Item value="apple">Apple</Select.Item>
            <Select.Item value="pear">Pear</Select.Item>
          </Select.Content>
        </Select.Root>
      </>,
    );
    const notes = screen.getByLabelText('Notes');
    act(() => notes.focus());
    await attempt([{ ref: 'Fruit', action: 'setOpen', args: [true] }]);
    await settle(100);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
    await settle(100);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe('a date picker the agent opened', () => {
  it('a person who picks a day in it gets focus back on the trigger, as when they open it', async () => {
    render(<DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} />);
    await attempt([{ ref: 'Due', action: 'setOpen', args: [true] }]);
    await settle();
    const day = screen.getByRole('button', { name: /October 20, 2026/ });
    act(() => day.focus());
    fireEvent.click(day);
    await settle(100);
    expect(screen.queryByRole('application')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /calendar/i }));
  });

  it('when the app later opens it from its own button, focus still lands in the calendar', async () => {
    function App() {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>Pick due date</Button>
          <DatePicker aria-label="Due" defaultValue={parseDate('2026-10-16')} isOpen={open} onOpenChange={setOpen} />
        </>
      );
    }
    render(<App />);
    await attempt([{ ref: 'Due', action: 'setOpen', args: [true] }]);
    await settle();
    await attempt([{ ref: 'Due', action: 'setOpen', args: [false] }]);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Pick due date' }));
    await settle(100);
    expect(screen.getByRole('application').contains(document.activeElement)).toBe(true);
  });
});

describe('typing as a person enters and leaves a field (guards)', () => {
  it('a base-ui Field is left touched and dirty, and not focused', async () => {
    render(
      <Field.Root>
        <Field.Label>Email</Field.Label>
        <Field.Control />
      </Field.Root>,
    );
    await attempt([{ ref: 'Email', action: 'setValue', args: ['a@b.c'] }]);
    await settle();
    const input = screen.getByLabelText('Email');
    expect(input).not.toHaveAttribute('data-focused');
    expect(input).toHaveAttribute('data-touched');
    expect(input).toHaveAttribute('data-dirty');
  });

  it('typing into one field of an open dialog leaves the dialog open and the person in their field', async () => {
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>Edit</Dialog.Title>
          <TextField.Input aria-label="First" />
          <TextField.Input aria-label="Second" />
        </Dialog.Content>
      </Dialog.Root>,
    );
    await settle();
    const first = screen.getByLabelText('First');
    act(() => first.focus());
    const result = await attempt([{ ref: 'Second', action: 'setValue', args: ['x'] }]);
    await settle(100);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeNull();
    expect(document.activeElement).toBe(first);
  });
});
