import { act, cleanup, fireEvent, render as renderPlain, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Accordion } from '../../components/accordion';
import { Checkbox } from '../../components/checkbox';
import { Dialog } from '../../components/dialog';
import { RadioGroup } from '../../components/radio-group';
import { SegmentedControl } from '../../components/segmented-control';
import { Select } from '../../components/select';
import { Sheet } from '../../components/sheet';
import { Slider } from '../../components/slider';
import { Switch } from '../../components/switch';
import { Tabs } from '../../components/tabs';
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

type CancelDetails = { cancel: () => void };

describe.each(modes)('%s: a parent that cancels the change keeps the old value', (_, wrapper) => {
  const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper });

  it('Checkbox (uncontrolled) stays unchecked when onCheckedChange cancels', () => {
    render(
      <Checkbox aria-label="Agree" onCheckedChange={(_checked: boolean, details: CancelDetails) => details.cancel()} />,
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Agree' }));
    expect(screen.getByRole('checkbox', { name: 'Agree' })).toHaveAttribute('aria-checked', 'false');
  });

  it('Switch (uncontrolled) stays off when onCheckedChange cancels', () => {
    render(
      <Switch aria-label="Wifi" onCheckedChange={(_checked: boolean, details: CancelDetails) => details.cancel()} />,
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Wifi' }));
    expect(screen.getByRole('switch', { name: 'Wifi' })).toHaveAttribute('aria-checked', 'false');
  });

  it('RadioGroup (uncontrolled) keeps its default when onValueChange cancels', () => {
    render(
      <RadioGroup.Root
        aria-label="Plan"
        defaultValue="free"
        onValueChange={(_value: unknown, details: CancelDetails) => details.cancel()}
      >
        <RadioGroup.Item value="free">Free</RadioGroup.Item>
        <RadioGroup.Item value="pro">Pro</RadioGroup.Item>
      </RadioGroup.Root>,
    );
    fireEvent.click(screen.getAllByRole('radio')[1]);
    expect(screen.getAllByRole('radio')[0]).toHaveAttribute('aria-checked', 'true');
    expect(screen.getAllByRole('radio')[1]).toHaveAttribute('aria-checked', 'false');
  });

  it('Accordion (uncontrolled) stays closed when onValueChange cancels', () => {
    render(
      <Accordion.Root onValueChange={(_value: unknown, details: CancelDetails) => details.cancel()}>
        <Accordion.Item value="a">
          <Accordion.Trigger>Section A</Accordion.Trigger>
          <Accordion.Content>Body A</Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Section A/ }));
    expect(screen.getByRole('button', { name: /Section A/ })).toHaveAttribute('aria-expanded', 'false');
  });

  it('Dialog (uncontrolled) stays open when onOpenChange cancels the close', async () => {
    render(
      <Dialog.Root
        defaultOpen
        onOpenChange={(open: boolean, details: CancelDetails) => {
          if (!open) details.cancel();
        }}
      >
        <Dialog.Content>
          <Dialog.Title>Edit</Dialog.Title>
          <Dialog.Close>
            <button type="button">Close it</button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Root>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close it' }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveAttribute('data-open');
  });
});

describe.each(modes)('%s: Tabs and SegmentedControl default selection', (_, wrapper) => {
  const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper });

  it('Tabs without defaultValue selects the first enabled tab (string values)', async () => {
    render(
      <Tabs.Root>
        <Tabs.List>
          <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
          <Tabs.Trigger value="settings">Settings</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="overview">Overview panel</Tabs.Content>
        <Tabs.Content value="settings">Settings panel</Tabs.Content>
      </Tabs.Root>,
    );
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true'));
  });

  it('Tabs without defaultValue reports the implicit initial selection through onValueChange', async () => {
    const onValueChange = vi.fn();
    render(
      <Tabs.Root onValueChange={onValueChange}>
        <Tabs.List>
          <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
          <Tabs.Trigger value="settings">Settings</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );
    await waitFor(() =>
      expect(onValueChange).toHaveBeenCalledWith('overview', expect.objectContaining({ reason: 'initial' })),
    );
  });

  it('Tabs whose defaultValue is a disabled tab falls back once it is removed', async () => {
    const Example = ({ showFirst }: { showFirst: boolean }) => (
      <Tabs.Root defaultValue="a">
        <Tabs.List>
          {showFirst && <Tabs.Trigger value="a">A</Tabs.Trigger>}
          <Tabs.Trigger value="b">B</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>
    );
    const { rerender } = render(<Example showFirst />);
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('aria-selected', 'true');
    rerender(<Example showFirst={false} />);
    await waitFor(() => expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true'));
  });

  it('SegmentedControl without defaultValue selects the first item (string values)', async () => {
    render(
      <SegmentedControl.Root>
        <SegmentedControl.List aria-label="Range">
          <SegmentedControl.Trigger value="day">Day</SegmentedControl.Trigger>
          <SegmentedControl.Trigger value="week">Week</SegmentedControl.Trigger>
        </SegmentedControl.List>
      </SegmentedControl.Root>,
    );
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Day' })).toHaveAttribute('aria-selected', 'true'));
  });
});

describe.each(modes)('%s: ToggleGroup without a value', (_, wrapper) => {
  const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper });

  it('does not log the "Toggle has no explicit value" error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <ToggleGroup aria-label="Formatting">
        <Toggle>Bold</Toggle>
        <Toggle>Italic</Toggle>
      </ToggleGroup>,
    );
    const messages = error.mock.calls.map((call) => call.join(' '));
    expect(messages.filter((message) => message.includes('has no explicit `value` prop'))).toEqual([]);
  });
});

describe.each(modes)('%s: a stable callback ref is not re-attached on every render', (_, wrapper) => {
  const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper });

  const cases: Array<[string, (ref: (el: HTMLElement | null) => void, tick: number) => React.ReactElement]> = [
    ['Switch', (ref, tick) => <Switch aria-label="s" ref={ref as never} data-tick={tick} />],
    ['TextField.Input', (ref, tick) => <TextField.Input aria-label="t" ref={ref as never} data-tick={tick} />],
    ['Checkbox', (ref, tick) => <Checkbox aria-label="c" ref={ref as never} data-tick={tick} />],
    [
      'Dialog.Trigger',
      (ref, tick) => (
        <Dialog.Root>
          <Dialog.Trigger ref={ref as never} data-tick={tick}>
            <button type="button">Open</button>
          </Dialog.Trigger>
        </Dialog.Root>
      ),
    ],
  ];

  it.each(cases)('%s', (_name, ui) => {
    const ref = vi.fn();
    const { rerender } = render(ui(ref, 0));
    const callsAfterMount = ref.mock.calls.length;
    rerender(ui(ref, 1));
    rerender(ui(ref, 2));
    expect(ref.mock.calls.length).toBe(callsAfterMount);
    expect(ref.mock.calls.some(([el]) => el === null)).toBe(false);
  });
});

describe.each(modes)('%s: a useState setter used as a ref', (_, wrapper) => {
  it('does not re-render its owner after mount', async () => {
    let renders = 0;
    const Owner = () => {
      renders += 1;
      const [, setEl] = React.useState<HTMLInputElement | null>(null);
      return <TextField.Input aria-label="anchor" ref={setEl} />;
    };
    renderPlain(<Owner />, { wrapper });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(renders).toBeLessThanOrEqual(2);
  });
});

describe('without AgentProvider: Sheet onOpenChange', () => {
  it('is called with the same arguments as vaul-base passes (just `open`)', async () => {
    const onOpenChange = vi.fn();
    renderPlain(
      <Sheet.Root onOpenChange={onOpenChange}>
        <Sheet.Trigger>
          <button type="button">Open sheet</button>
        </Sheet.Trigger>
      </Sheet.Root>,
      { wrapper: WithoutProvider },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open sheet' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalled());
    expect(onOpenChange.mock.calls[0]).toEqual([true]);
  });
});

// Things that should behave like main with the provider; these are expected to pass.
describe.each(modes)('%s: sanity checks', (_, wrapper) => {
  const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper });

  it('controlled Checkbox whose parent ignores onCheckedChange stays unchecked', () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox aria-label="Agree" checked={false} onCheckedChange={onCheckedChange} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Agree' }));
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    expect(screen.getByRole('checkbox', { name: 'Agree' })).toHaveAttribute('aria-checked', 'false');
  });

  it('controlled Switch follows the parent after mount', () => {
    const { rerender } = render(<Switch aria-label="Wifi" checked={false} />);
    rerender(<Switch aria-label="Wifi" checked />);
    expect(screen.getByRole('switch', { name: 'Wifi' })).toHaveAttribute('aria-checked', 'true');
  });

  it('uncontrolled Checkbox with name submits its value after a click', () => {
    const { container } = render(
      <form>
        <Checkbox aria-label="Agree" name="agree" value="yes" />
      </form>,
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Agree' }));
    const data = new FormData(container.querySelector('form') as HTMLFormElement);
    expect(data.get('agree')).toBe('yes');
  });

  it('disabled Checkbox ignores clicks', () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox aria-label="Agree" disabled onCheckedChange={onCheckedChange} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Agree' }));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('two uncontrolled Switches keep separate state', () => {
    render(
      <>
        <Switch aria-label="A" />
        <Switch aria-label="B" />
      </>,
    );
    fireEvent.click(screen.getByRole('switch', { name: 'A' }));
    expect(screen.getByRole('switch', { name: 'A' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('switch', { name: 'B' })).toHaveAttribute('aria-checked', 'false');
  });

  it('range Slider renders one thumb per value', () => {
    const { container } = render(<Slider aria-label="Price" defaultValue={[20, 80]} />);
    expect(container.querySelectorAll('.fui-SliderThumb')).toHaveLength(2);
  });

  it('Tabs with a defaultValue switch on click', async () => {
    render(
      <Tabs.Root defaultValue="a">
        <Tabs.List>
          <Tabs.Trigger value="a">A</Tabs.Trigger>
          <Tabs.Trigger value="b">B</Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'B' }));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true'));
  });

  it('multiple Select without a value adds the first pick to an empty list', async () => {
    const onValueChange = vi.fn();
    render(
      <Select.Root multiple onValueChange={onValueChange}>
        <Select.Trigger aria-label="Fruits" />
        <Select.Content>
          <Select.Item value="apple">Apple</Select.Item>
          <Select.Item value="pear">Pear</Select.Item>
        </Select.Content>
      </Select.Root>,
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Fruits' }));
    const apple = await screen.findByRole('option', { name: 'Apple' });
    await act(async () => {
      fireEvent.click(apple);
    });
    expect(onValueChange).toHaveBeenLastCalledWith(['apple'], expect.anything());
  });

  it('nested Dialogs open and close independently', async () => {
    render(
      <Dialog.Root defaultOpen>
        <Dialog.Content>
          <Dialog.Title>Outer</Dialog.Title>
          <Dialog.Root>
            <Dialog.Trigger>
              <button type="button">Open inner</button>
            </Dialog.Trigger>
            <Dialog.Content>
              <Dialog.Title>Inner</Dialog.Title>
              <Dialog.Close>
                <button type="button">Close inner</button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Root>
        </Dialog.Content>
      </Dialog.Root>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open inner' }));
    await screen.findByText('Inner');
    fireEvent.click(screen.getByRole('button', { name: 'Close inner' }));
    await waitFor(() => expect(screen.queryByText('Inner')).not.toBeInTheDocument());
    expect(screen.getByText('Outer')).toBeInTheDocument();
  });

  it('Dialog with a detached handle opens from its trigger and passes the payload', async () => {
    const handle = Dialog.createHandle<string>();
    render(
      <>
        <Dialog.Trigger handle={handle} payload="hello">
          <button type="button">Open detached</button>
        </Dialog.Trigger>
        <Dialog.Root handle={handle}>
          {({ payload }) => (
            <Dialog.Content>
              <Dialog.Title>Payload: {payload}</Dialog.Title>
            </Dialog.Content>
          )}
        </Dialog.Root>
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open detached' }));
    expect(await screen.findByText('Payload: hello')).toBeInTheDocument();
  });
});
