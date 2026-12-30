import { act, cleanup, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Accordion } from '../../components/accordion';
import { Checkbox } from '../../components/checkbox';
import { Select } from '../../components/select';
import { Switch } from '../../components/switch';
import { Tabs } from '../../components/tabs';
import { TextArea } from '../../components/text-area';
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
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const render = (ui: React.ReactElement) =>
  renderPlain(
    <AgentProvider>
      <Theme>{ui}</Theme>
    </AgentProvider>,
  );
// Not wrapped in React's test `act()`: the bridge checks each change once React commits it.
const attempt = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)));

// How apps commonly hand a change to React later: a transition, as Next.js's router does for
// URL state, or a state update after an await.
const later = {
  startTransition: (update: () => void) => React.startTransition(update),
  setTimeout: (update: () => void) => void setTimeout(update),
};

describe('several presses in one action, when the app commits the change later', () => {
  it.each(Object.entries(later))(
    'accordion setValue(["a", "b", "c"]) with onValueChange in %s opens every section, or says it did not',
    async (_name, defer) => {
      function Faq() {
        const [value, setValue] = React.useState<unknown[]>([]);
        return (
          <Accordion.Root multiple value={value} onValueChange={(next: unknown[]) => defer(() => setValue(next))}>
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

      const result = await attempt([{ ref: 'accordion', action: 'setValue', args: [['a', 'b', 'c']] }]);
      await settle();
      const open = screen.getAllByRole('button').map((trigger) => trigger.getAttribute('aria-expanded') === 'true');
      // Today only "c" opens: each press is built on the value from before the first, and ok is true.
      expect({ ok: result.ok, allOpen: open.every(Boolean) }).not.toEqual({ ok: true, allOpen: false });
    },
  );

  it('toggle group filters kept in a transition: setValue(["a", "b"]) presses both, or says it did not', async () => {
    function Filters() {
      const [value, setValue] = React.useState<string[]>([]);
      return (
        <ToggleGroup
          aria-label="Filters"
          multiple
          value={value}
          onValueChange={(next: string[]) => React.startTransition(() => setValue(next))}
        >
          <Toggle value="a">Active</Toggle>
          <Toggle value="b">Banned</Toggle>
        </ToggleGroup>
      );
    }
    render(<Filters />);

    const result = await attempt([{ ref: 'Filters', action: 'setValue', args: [['a', 'b']] }]);
    await settle();
    const pressed = screen.getAllByRole('button').map((toggle) => toggle.getAttribute('aria-pressed') === 'true');
    expect({ ok: result.ok, pressed }).not.toEqual({ ok: true, pressed: [false, true] });
  });

  it('a mixed "select all" kept in a transition: setChecked(false) does not end checked and report ok', async () => {
    function SelectAll() {
      const [rows, setRows] = React.useState([true, false]);
      const all = rows.every(Boolean);
      return (
        <Checkbox
          checked={all}
          indeterminate={rows.some(Boolean) && !all}
          onCheckedChange={(checked) => React.startTransition(() => setRows(rows.map(() => checked)))}
        >
          Select all
        </Checkbox>
      );
    }
    render(<SelectAll />);

    const result = await attempt([{ ref: 'Select all', action: 'setChecked', args: [false] }]);
    await settle();
    expect({ ok: result.ok, checked: screen.getByRole('checkbox').getAttribute('aria-checked') }).not.toEqual({
      ok: true,
      checked: 'true',
    });
  });
});

describe('typing into a field whose value the app commits later', () => {
  type FieldProps = {
    'aria-label': string;
    value: string;
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  };
  const fields = {
    'TextField.Input': (props: FieldProps) => <TextField.Input {...props} />,
    TextArea: (props: FieldProps) => <TextArea {...props} />,
  };

  it.each(
    Object.entries(fields).flatMap(([field, Field]) =>
      Object.entries(later).map(([how, defer]) => [field, how, Field, defer] as const),
    ),
  )(
    '%s with onChange in %s: the agent is not told the text did not take when it does',
    async (_field, _how, Field, defer) => {
      function Form() {
        const [title, setTitle] = React.useState('Draft');
        return (
          <Field
            aria-label="Title"
            value={title}
            onChange={(event) => {
              const next = event.target.value;
              defer(() => setTitle(next));
            }}
          />
        );
      }
      render(<Form />);

      const result = await attempt([{ ref: 'Title', action: 'setValue', args: ['Launch'] }]);
      await settle();
      expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Launch');
      expect(result.ok, result.error?.message).toBe(true);
    },
  );
});

it('a select whose options load once it opens takes the option ui-sdk found in it', async () => {
  const countries = [
    { value: 'fr', label: 'France' },
    { value: 'de', label: 'Germany' },
  ];
  function Options() {
    const [loaded, setLoaded] = React.useState<typeof countries | null>(null);
    React.useEffect(() => {
      const timer = setTimeout(() => setLoaded(countries), 10);
      return () => clearTimeout(timer);
    }, []);
    if (!loaded) return <div>Loading…</div>;
    return (
      <>
        {loaded.map((country) => (
          <Select.Item key={country.value} value={country.value}>
            {country.label}
          </Select.Item>
        ))}
      </>
    );
  }
  const onValueChange = vi.fn();
  render(
    <Select.Root onValueChange={onValueChange}>
      <Select.Trigger aria-label="Country" />
      <Select.Content>
        <Options />
      </Select.Content>
    </Select.Root>,
  );

  // ui-sdk opens the popup, waits, and finds "Germany"; the select then reopens it and reads it
  // in the same tick, before the options are back, and says: No item "de" in select.
  const result = await attempt([{ ref: 'Country', action: 'setValue', args: ['Germany'] }]);
  expect(result.ok, result.error?.message).toBe(true);
  expect(onValueChange).toHaveBeenLastCalledWith('de', expect.anything());
});

describe('server rendering', () => {
  it('without AgentProvider, an accordion renders the markup origin/main does', () => {
    const html = renderToString(
      <Accordion.Root>
        <Accordion.Item value="a">
          <Accordion.Trigger>Returns</Accordion.Trigger>
          <Accordion.Content>Body</Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>,
    );
    // origin/main gives the trigger and panel these ids. The item's agent-only `useId` shifts
    // every id base-ui makes inside it, with no agent around.
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toEqual(['base-ui-«R0H2»', 'base-ui-«R0H1»']);
  });

  it('HTML rendered on the server with AgentProvider hydrates without a mismatch, and the agent drives it', async () => {
    const items = [
      { value: 'x', label: 'Ex' },
      { value: 'y', label: 'Why' },
    ];
    const page = (
      <AgentProvider>
        <Theme>
          <Checkbox defaultChecked>Agree</Checkbox>
          <Switch aria-label="Wifi" />
          <Tabs.Root defaultValue="one">
            <Tabs.List>
              <Tabs.Trigger value="one">One</Tabs.Trigger>
              <Tabs.Trigger value="two">Two</Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
          <Accordion.Root>
            <Accordion.Item value="a">
              <Accordion.Trigger>Returns</Accordion.Trigger>
              <Accordion.Content>Body</Accordion.Content>
            </Accordion.Item>
          </Accordion.Root>
          <Select.Root items={items} defaultValue="x">
            <Select.Trigger aria-label="Pick" />
          </Select.Root>
          <TextField.Input aria-label="Name" defaultValue="Ada" />
        </Theme>
      </AgentProvider>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(page);
    document.body.append(container);
    const errors: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args.map(String).join(' ')));
    const recoverable: unknown[] = [];
    let root: Root | undefined;
    await act(async () => {
      root = hydrateRoot(container, page, { onRecoverableError: (error) => void recoverable.push(error) });
    });
    expect({ errors, recoverable }).toEqual({ errors: [], recoverable: [] });

    const result = await attempt([
      { ref: 'Wifi', action: 'setChecked', args: [true] },
      { ref: 'Pick', action: 'setValue', args: ['Why'] },
      { ref: 'Name', action: 'setValue', args: ['Grace'] },
    ]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('switch', { name: 'Wifi' })).toHaveAttribute('aria-checked', 'true');
    act(() => root?.unmount());
    container.remove();
  });
});
