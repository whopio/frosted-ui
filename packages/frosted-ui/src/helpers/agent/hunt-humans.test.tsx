import { act, cleanup, fireEvent, render as renderPlain, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { parseDate } from '@internationalized/date';
import { Accordion } from '../../components/accordion';
import { Autocomplete } from '../../components/autocomplete';
import { DateField } from '../../components/date-field';
import { Button } from '../../components/button';
import { Checkbox } from '../../components/checkbox';
import { Combobox } from '../../components/combobox';
import { DatePicker } from '../../components/date-picker';
import { Dialog } from '../../components/dialog';
import { DropdownMenu } from '../../components/dropdown-menu';
import { Field } from '../../components/field';
import { NumberField } from '../../components/number-field';
import { Popover } from '../../components/popover';
import { RadioGroup } from '../../components/radio-group';
import { Select } from '../../components/select';
import { Sheet } from '../../components/sheet';
import { Slider } from '../../components/slider';
import { Switch } from '../../components/switch';
import { Tabs } from '../../components/tabs';
import { TextArea } from '../../components/text-area';
import { TextField } from '../../components/text-field';
import { Toggle } from '../../components/toggle';
import { ToggleGroup } from '../../components/toggle-group';
import { Theme } from '../../theme';

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView ??= vi.fn();
  window.HTMLElement.prototype.hasPointerCapture ??= () => false;
  window.HTMLElement.prototype.releasePointerCapture ??= vi.fn();
  window.HTMLElement.prototype.setPointerCapture ??= vi.fn();
  window.Element.prototype.getAnimations ??= () => [];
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
const WithoutProvider = ({ children }: { children: React.ReactNode }) => <Theme>{children}</Theme>;

const modes = [
  ['without AgentProvider', WithoutProvider],
  ['with AgentProvider', WithProvider],
] as const;

const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

describe.each(modes)('%s: detached trigger keeps its element', (_, wrapper) => {
  it('Dialog.Trigger with a handle does not remount its button after mount', async () => {
    const handle = Dialog.createHandle<string>();
    const ref = vi.fn();
    renderPlain(
      <>
        <Dialog.Trigger handle={handle} payload="a" ref={ref as never}>
          <button type="button">Open</button>
        </Dialog.Trigger>
        <Dialog.Root handle={handle}>
          <Dialog.Content>
            <Dialog.Title>Title</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </>,
      { wrapper },
    );
    await tick();
    expect(ref.mock.calls.map(([el]) => (el ? 'el' : 'null'))).toEqual(['el']);
  });
});

describe.each(modes)('%s: detached trigger and a root that mounts later', (_, wrapper) => {
  function Counter() {
    const [count, setCount] = React.useState(0);
    return (
      <button type="button" onClick={() => setCount((n) => n + 1)}>
        Count {count}
      </button>
    );
  }

  it('Dialog.Trigger child keeps its state and focus when the Dialog.Root mounts', async () => {
    const handle = Dialog.createHandle();
    const Example = ({ showRoot }: { showRoot: boolean }) => (
      <>
        <Dialog.Trigger handle={handle}>
          <Counter />
        </Dialog.Trigger>
        {showRoot && (
          <Dialog.Root handle={handle}>
            <Dialog.Content>
              <Dialog.Title>Lazy</Dialog.Title>
            </Dialog.Content>
          </Dialog.Root>
        )}
      </>
    );
    const { rerender } = renderPlain(<Example showRoot={false} />, { wrapper });
    const button = screen.getByRole('button', { name: 'Count 0' });
    fireEvent.click(button);
    button.focus();
    expect(screen.getByRole('button', { name: 'Count 1' })).toHaveFocus();

    rerender(<Example showRoot />);
    await tick();
    expect(screen.getByRole('button', { name: /Count/ })).toHaveTextContent('Count 1');
    expect(screen.getByRole('button', { name: /Count/ })).toHaveFocus();
  });

  it('DropdownMenu.Trigger child keeps its state when the DropdownMenu.Root mounts', async () => {
    const handle = DropdownMenu.createHandle();
    const Example = ({ showRoot }: { showRoot: boolean }) => (
      <>
        <DropdownMenu.Trigger handle={handle}>
          <Counter />
        </DropdownMenu.Trigger>
        {showRoot && (
          <DropdownMenu.Root handle={handle}>
            <DropdownMenu.Content>
              <DropdownMenu.Item>Item</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        )}
      </>
    );
    const { rerender } = renderPlain(<Example showRoot={false} />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Count 0' }));
    expect(screen.getByRole('button', { name: /Count/ })).toHaveTextContent('Count 1');
    rerender(<Example showRoot />);
    await tick();
    expect(screen.getByRole('button', { name: /Count/ })).toHaveTextContent('Count 1');
  });
});

describe.each(modes)('%s: more human interactions', (_, wrapper) => {
  it('DateField (uncontrolled) steps its month with ArrowUp and calls onChange once', async () => {
    const onChange = vi.fn();
    renderPlain(<DateField aria-label="Day" defaultValue={parseDate('2024-01-15')} onChange={onChange} />, {
      wrapper,
    });
    const month = screen.getAllByRole('spinbutton')[0];
    act(() => month.focus());
    fireEvent.keyDown(month, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(String(onChange.mock.calls[0][0])).toBe('2024-02-15');
    expect(screen.getAllByRole('spinbutton')[0]).toHaveAttribute('aria-valuenow', '2');
  });

  it('NumberField (uncontrolled) takes typed text on blur', async () => {
    const onValueChange = vi.fn();
    renderPlain(
      <NumberField.Root onValueChange={onValueChange}>
        <NumberField.Input aria-label="typed" />
      </NumberField.Root>,
      { wrapper },
    );
    const input = screen.getByRole('textbox', { name: 'typed' }) as HTMLInputElement;
    act(() => input.focus());
    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.blur(input);
    await waitFor(() => expect(input.value).toBe('12'));
    expect(onValueChange).toHaveBeenLastCalledWith(12, expect.anything());
  });

  it('Popover moves to the other detached trigger while open', async () => {
    const handle = Popover.createHandle<string>();
    renderPlain(
      <>
        <Popover.Trigger handle={handle} payload="first">
          <button type="button">One</button>
        </Popover.Trigger>
        <Popover.Trigger handle={handle} payload="second">
          <button type="button">Two</button>
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => <Popover.Content>Payload: {String(payload)}</Popover.Content>}
        </Popover.Root>
      </>,
      { wrapper },
    );
    fireEvent.click(screen.getByRole('button', { name: 'One' }));
    await screen.findByText('Payload: first');
    fireEvent.click(screen.getByRole('button', { name: 'Two' }));
    expect(await screen.findByText('Payload: second')).toBeInTheDocument();
  });
});

describe.each(modes)('%s: items base-ui never serializes', (_, wrapper) => {
  type Node = { id: string; name: string; parent?: Node; children: Node[] };
  const makeTree = () => {
    const root: Node = { id: 'root', name: 'Root', children: [] };
    const child: Node = { id: 'c', name: 'Child', parent: root, children: [] };
    root.children.push(child);
    return [root, child];
  };

  it('Combobox renders with circular object items', () => {
    const items = makeTree();
    expect(() =>
      renderPlain(
        <Combobox.Root items={items} itemToStringLabel={(node: Node) => node.name}>
          <Combobox.Input aria-label="node" />
        </Combobox.Root>,
        { wrapper },
      ),
    ).not.toThrow();
  });

  it('Select renders with circular object values', () => {
    const [root, child] = makeTree();
    const items = [
      { value: root, label: 'Root' },
      { value: child, label: 'Child' },
    ];
    expect(() =>
      renderPlain(
        <Select.Root items={items} defaultValue={root}>
          <Select.Trigger aria-label="node" />
        </Select.Root>,
        { wrapper },
      ),
    ).not.toThrow();
  });

  it('Select without `items` renders with a circular object value', () => {
    const [root] = makeTree();
    expect(() =>
      renderPlain(
        <Select.Root defaultValue={root} itemToStringLabel={(node: Node) => node.name}>
          <Select.Trigger aria-label="node" />
        </Select.Root>,
        { wrapper },
      ),
    ).not.toThrow();
  });

  it('RadioGroup.Item renders with a circular object value', () => {
    const [root, child] = makeTree();
    expect(() =>
      renderPlain(
        <RadioGroup.Root aria-label="node" defaultValue={root}>
          <RadioGroup.Item value={root}>Root</RadioGroup.Item>
          <RadioGroup.Item value={child}>Child</RadioGroup.Item>
        </RadioGroup.Root>,
        { wrapper },
      ),
    ).not.toThrow();
  });

  it('Autocomplete renders with circular object items', () => {
    const items = makeTree();
    expect(() =>
      renderPlain(
        <Autocomplete.Root items={items} itemToStringValue={(node) => (node as Node).name}>
          <Autocomplete.Input aria-label="node" />
        </Autocomplete.Root>,
        { wrapper },
      ),
    ).not.toThrow();
  });

  it('Combobox renders with BigInt items', () => {
    expect(() =>
      renderPlain(
        <Combobox.Root items={[BigInt(1), BigInt(2)]} itemToStringLabel={(n: bigint) => n.toString()}>
          <Combobox.Input aria-label="big" />
        </Combobox.Root>,
        { wrapper },
      ),
    ).not.toThrow();
  });

  it('Combobox does not call itemToStringLabel for every item on mount', () => {
    const itemToStringLabel = vi.fn((s: string) => s);
    const items = Array.from({ length: 50 }, (_, i) => `Item ${i}`);
    renderPlain(
      <Combobox.Root items={items} itemToStringLabel={itemToStringLabel}>
        <Combobox.Input aria-label="many" />
      </Combobox.Root>,
      { wrapper },
    );
    expect(itemToStringLabel.mock.calls.length).toBeLessThan(items.length);
  });
});

describe.each(modes)('%s: refs reach the element', (_, wrapper) => {
  it('Dialog.Title object ref', async () => {
    const ref = React.createRef<HTMLHeadingElement>();
    renderPlain(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title ref={ref}>Title</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
      { wrapper },
    );
    await screen.findByText('Title');
    expect(ref.current).toBe(screen.getByText('Title'));
  });

  it('Sheet.Content object ref', async () => {
    const ref = React.createRef<HTMLDivElement>();
    renderPlain(
      <Sheet.Root defaultOpen>
        <Sheet.Content ref={ref as never}>
          <Sheet.Title>Sheet title</Sheet.Title>
        </Sheet.Content>
      </Sheet.Root>,
      { wrapper },
    );
    await screen.findByText('Sheet title');
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });
});

describe.each(modes)('%s: callback ref is not re-attached on re-render', (_, wrapper) => {
  type Case = [string, (ref: (el: HTMLElement | null) => void, n: number) => React.ReactElement];
  const cases: Case[] = [
    [
      'Button',
      (ref, n) => (
        <Button ref={ref as never} data-n={n}>
          Go
        </Button>
      ),
    ],
    ['TextArea', (ref, n) => <TextArea aria-label="ta" ref={ref as never} data-n={n} />],
    [
      'Toggle',
      (ref, n) => (
        <Toggle ref={ref as never} data-n={n}>
          B
        </Toggle>
      ),
    ],
    [
      'ToggleGroup',
      (ref, n) => (
        <ToggleGroup ref={ref as never} data-n={n}>
          <Toggle value="a">A</Toggle>
        </ToggleGroup>
      ),
    ],
    [
      'Tabs.Trigger',
      (ref, n) => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Trigger value="a" ref={ref as never} data-n={n}>
              A
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs.Root>
      ),
    ],
    [
      'Accordion.Trigger',
      (ref, n) => (
        <Accordion.Root>
          <Accordion.Item value="a">
            <Accordion.Trigger ref={ref as never} data-n={n}>
              A
            </Accordion.Trigger>
          </Accordion.Item>
        </Accordion.Root>
      ),
    ],
    [
      'RadioGroup.Root',
      (ref, n) => (
        <RadioGroup.Root ref={ref as never} data-n={n}>
          <RadioGroup.Item value="a">A</RadioGroup.Item>
        </RadioGroup.Root>
      ),
    ],
    ['Slider', (ref, n) => <Slider aria-label="s" ref={ref as never} data-n={n} />],
    [
      'NumberField.Input',
      (ref, n) => (
        <NumberField.Root>
          <NumberField.Input aria-label="n" ref={ref as never} data-n={n} />
        </NumberField.Root>
      ),
    ],
    [
      'Select.Trigger',
      (ref, n) => (
        <Select.Root>
          <Select.Trigger aria-label="sel" ref={ref as never} data-n={n} />
        </Select.Root>
      ),
    ],
    [
      'Field.Root',
      (ref, n) => (
        <Field.Root ref={ref as never} data-n={n}>
          <Field.Control aria-label="fc" />
        </Field.Root>
      ),
    ],
    [
      'Popover.Trigger',
      (ref, n) => (
        <Popover.Root>
          <Popover.Trigger ref={ref as never} data-n={n}>
            <button type="button">P</button>
          </Popover.Trigger>
        </Popover.Root>
      ),
    ],
    [
      'DropdownMenu.Trigger',
      (ref, n) => (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger ref={ref as never} data-n={n}>
            <button type="button">M</button>
          </DropdownMenu.Trigger>
        </DropdownMenu.Root>
      ),
    ],
  ];

  it.each(cases)('%s', (_name, ui) => {
    const ref = vi.fn();
    const { rerender } = renderPlain(ui(ref, 0), { wrapper });
    const callsAfterMount = ref.mock.calls.length;
    rerender(ui(ref, 1));
    rerender(ui(ref, 2));
    expect(ref.mock.calls.length).toBe(callsAfterMount);
    expect(ref.mock.calls.some(([el]) => el === null)).toBe(false);
  });
});

describe.each(modes)('%s: handlers are called like base-ui calls them', (_, wrapper) => {
  it('Slider keyboard step calls onValueChange once with a number', async () => {
    const onValueChange = vi.fn();
    const { container } = renderPlain(<Slider aria-label="vol" defaultValue={10} onValueChange={onValueChange} />, {
      wrapper,
    });
    const input = container.querySelector('input[type="range"]') as HTMLInputElement;
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0][0]).toBe(11);
    expect(input).toHaveAttribute('aria-valuenow', '11');
  });

  it('NumberField (uncontrolled) increments from its default', async () => {
    const onValueChange = vi.fn();
    renderPlain(
      <NumberField.Root defaultValue={3} onValueChange={onValueChange}>
        <NumberField.Input aria-label="qty" />
      </NumberField.Root>,
      { wrapper },
    );
    const input = screen.getByRole('textbox', { name: 'qty' }) as HTMLInputElement;
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    await waitFor(() => expect(input.value).toBe('4'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('Combobox (uncontrolled) shows the picked item in its input', async () => {
    const onValueChange = vi.fn();
    renderPlain(
      <Combobox.Root items={['Apple', 'Pear']} onValueChange={onValueChange}>
        <Combobox.Input aria-label="fruit" />
        <Combobox.Content>
          <Combobox.List>
            {(item: string) => (
              <Combobox.Item key={item} value={item}>
                {item}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Content>
      </Combobox.Root>,
      { wrapper },
    );
    const input = screen.getByRole('combobox', { name: 'fruit' }) as HTMLInputElement;
    await act(async () => {
      fireEvent.keyDown(input, { key: 'ArrowDown' });
    });
    const pear = await screen.findByRole('option', { name: 'Pear' });
    await act(async () => {
      fireEvent.click(pear);
    });
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0][0]).toBe('Pear');
    await waitFor(() => expect(input.value).toBe('Pear'));
  });
});

describe.each(modes)('%s: StrictMode', (_, wrapper) => {
  const strict = ({ children }: { children: React.ReactNode }) =>
    React.createElement(wrapper, null, <React.StrictMode>{children}</React.StrictMode>);

  it('uncontrolled Dialog opens from its trigger', async () => {
    renderPlain(
      <Dialog.Root>
        <Dialog.Trigger>
          <button type="button">Open</button>
        </Dialog.Trigger>
        <Dialog.Content>
          <Dialog.Title>Strict</Dialog.Title>
        </Dialog.Content>
      </Dialog.Root>,
      { wrapper: strict },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByText('Strict')).toBeInTheDocument();
  });

  it('a TextField ref ends attached', async () => {
    const ref = React.createRef<HTMLInputElement>();
    renderPlain(<TextField.Input aria-label="t" ref={ref} />, { wrapper: strict });
    await tick();
    expect(ref.current).toBe(screen.getByRole('textbox'));
  });
});

describe.each(modes)('%s: SSR', (_, wrapper) => {
  it('renderToString does not throw or log', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const handle = Dialog.createHandle();
    const html = renderToString(
      React.createElement(
        wrapper,
        null,
        <>
          <Button>Go</Button>
          <Checkbox>Agree</Checkbox>
          <Switch aria-label="s" />
          <TextField.Input aria-label="t" />
          <TextArea aria-label="ta" />
          <Slider aria-label="sl" defaultValue={[1, 5]} />
          <NumberField.Root defaultValue={1}>
            <NumberField.Input aria-label="n" />
          </NumberField.Root>
          <Select.Root defaultValue="a">
            <Select.Trigger aria-label="sel" />
          </Select.Root>
          <Tabs.Root defaultValue="a">
            <Tabs.List>
              <Tabs.Trigger value="a">A</Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
          <Accordion.Root>
            <Accordion.Item value="a">
              <Accordion.Trigger>A</Accordion.Trigger>
            </Accordion.Item>
          </Accordion.Root>
          <Dialog.Trigger handle={handle}>
            <button type="button">Open</button>
          </Dialog.Trigger>
          <Dialog.Root handle={handle} />
          <DatePicker aria-label="when" />
        </>,
      ),
    );
    expect(html).toContain('Go');
    expect(error.mock.calls.map((c) => String(c[0]))).toEqual([]);
    expect(warn.mock.calls.map((c) => String(c[0]))).toEqual([]);
  });
});
