import { parseDate, type DateValue } from '@internationalized/date';
import { act, cleanup, fireEvent, render as renderPlain, screen } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import * as React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AgentProvider } from '../../agent';
import { Button } from '../../components/button';
import { Calendar, RangeCalendar } from '../../components/calendar';
import { Callout } from '../../components/callout';
import { CreditCard } from '../../components/credit-card';
import { FilterChip } from '../../components/filter-chip';
import { SegmentedControlNav } from '../../components/segmented-control-nav';
import { TabsNav } from '../../components/tabs-nav';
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
const WithoutProvider = ({ children }: { children: React.ReactNode }) => <Theme>{children}</Theme>;

const modes = [
  ['without AgentProvider', WithoutProvider],
  ['with AgentProvider', WithProvider],
] as const;

const render = (ui: React.ReactElement) => renderPlain(ui, { wrapper: WithProvider });
const live = () => agent.snapshot().filter((entry) => entry.component !== 'more' && !entry.offPage);
const run = (steps: Parameters<typeof agent.act>[0]['steps']) => agent.act({ steps });
const settle = (ms = 20) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

const entry = (label: string) => live().find((one) => one.label === label);

describe('FilterChip', () => {
  it('is a checkbox the agent checks and unchecks the way a person does', async () => {
    const onCheckedChange = vi.fn();
    render(<FilterChip onCheckedChange={onCheckedChange}>Unread</FilterChip>);
    await settle();
    expect(entry('Unread')).toMatchObject({ component: 'checkbox', checked: false });

    let result = await run([{ ref: 'Unread', action: 'setChecked', args: [true] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Unread' })).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange).toHaveBeenLastCalledWith(true, expect.anything());

    result = await run([{ ref: 'Unread', action: 'setChecked', args: [false] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Unread' })).toHaveAttribute('aria-checked', 'false');
  });

  it('respects a controlled value the app keeps', async () => {
    render(
      <FilterChip checked={false} onCheckedChange={() => undefined}>
        Unread
      </FilterChip>,
    );
    await settle();
    await run([{ ref: 'Unread', action: 'setChecked', args: [true] }]);
    expect(screen.getByRole('checkbox', { name: 'Unread' })).toHaveAttribute('aria-checked', 'false');
    expect(entry('Unread')).toMatchObject({ checked: false });
  });

  it('is disabled for the agent when disabled', async () => {
    render(<FilterChip disabled>Unread</FilterChip>);
    await settle();
    expect(entry('Unread')).toMatchObject({ disabled: true });
  });
});

type NavProps = { onClick?: () => void; linkRef?: React.Ref<HTMLAnchorElement> };

const tabsNav = ({ onClick, linkRef }: NavProps = {}) => (
  <TabsNav.Root aria-label="Sections">
    <TabsNav.Link href="#overview" active>
      Overview
    </TabsNav.Link>
    <TabsNav.Link href="#billing" onClick={onClick} ref={linkRef}>
      Billing
    </TabsNav.Link>
  </TabsNav.Root>
);

const segmentedNav = ({ onClick, linkRef }: NavProps = {}) => (
  <SegmentedControlNav.Root aria-label="Range">
    <SegmentedControlNav.Link href="#day" active>
      Day
    </SegmentedControlNav.Link>
    <SegmentedControlNav.Link href="#week" onClick={onClick} ref={linkRef}>
      Week
    </SegmentedControlNav.Link>
  </SegmentedControlNav.Root>
);

describe.each([
  ['TabsNav', tabsNav, ['Overview', 'Billing']],
  ['SegmentedControlNav', segmentedNav, ['Day', 'Week']],
] as const)('%s', (_name, nav, [current, other]) => {
  it('lists each link as a button the agent presses to follow it', async () => {
    const onClick = vi.fn();
    render(nav({ onClick }));
    await settle();
    expect(live()).toEqual([
      expect.objectContaining({ component: 'button', label: current, actions: ['press'] }),
      expect.objectContaining({ component: 'button', label: other, actions: ['press'] }),
    ]);
    expect(screen.getByRole('link', { name: current })).toHaveAttribute('aria-current', 'page');

    const result = await run([{ ref: other, action: 'press' }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('keeps a ref the app passes to a link', async () => {
    const linkRef = React.createRef<HTMLAnchorElement>();
    render(nav({ linkRef }));
    await settle();
    expect(linkRef.current).toBe(screen.getByRole('link', { name: other }));
  });
});

describe.each([
  ['TabsNav', TabsNav],
  ['SegmentedControlNav', SegmentedControlNav],
] as const)('%s: the current link', (_name, Nav) => {
  const Sections = ({ current, onPick }: { current: string; onPick?: (name: string) => void }) => (
    <Nav.Root aria-label="Sections">
      {['Overview', 'Billing'].map((name) => (
        <Nav.Link
          key={name}
          href={`#${name}`}
          active={current === name}
          onClick={(event) => {
            event.preventDefault();
            onPick?.(name);
          }}
        >
          {name}
        </Nav.Link>
      ))}
    </Nav.Root>
  );

  const App = () => {
    const [current, setCurrent] = React.useState('Overview');
    return <Sections current={current} onPick={setCurrent} />;
  };

  it('the agent sees which link the page is on, and follows the app when it moves', async () => {
    const { rerender } = render(<Sections current="Overview" />);
    await settle();
    expect(entry('Overview')).toMatchObject({ component: 'button', current: true });
    expect(entry('Billing')).toMatchObject({ component: 'button', current: false });

    rerender(<Sections current="Billing" />);
    await settle();
    expect(entry('Overview')).toMatchObject({ current: false });
    expect(entry('Billing')).toMatchObject({ current: true });
  });

  it('pressing a link follows it, and the agent hears it became current', async () => {
    render(<App />);
    await settle();
    const result = await run([{ ref: 'Billing', action: 'press' }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('link', { name: 'Billing' })).toHaveAttribute('aria-current', 'page');
    expect(entry('Billing')).toMatchObject({ current: true });
    expect(entry('Overview')).toMatchObject({ current: false });
  });
});

it('a plain button has no current link state', async () => {
  render(<Button aria-current="page">Save</Button>);
  await settle();
  expect(entry('Save')).toMatchObject({ component: 'button' });
  expect(entry('Save')).not.toHaveProperty('current');
});

describe('CreditCard', () => {
  const Card = ({
    onNumberChange,
    defaultFace,
    errors,
  }: {
    onNumberChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
    defaultFace?: 'front' | 'back';
    errors?: boolean;
  }) => (
    <CreditCard.Root defaultFace={defaultFace}>
      <CreditCard.Content>
        <CreditCard.Front>
          <CreditCard.Field invalid={errors}>
            <CreditCard.FieldLabel>Card number</CreditCard.FieldLabel>
            <CreditCard.NumberField onChange={onNumberChange} />
            <CreditCard.FieldError match={!!errors}>Card number is invalid</CreditCard.FieldError>
          </CreditCard.Field>
        </CreditCard.Front>
        <CreditCard.Back>
          <CreditCard.Field>
            <CreditCard.FieldLabel>CVV</CreditCard.FieldLabel>
            <CreditCard.CVVField />
          </CreditCard.Field>
        </CreditCard.Back>
      </CreditCard.Content>
      <CreditCard.Trigger render={<Button />}>Flip card</CreditCard.Trigger>
    </CreditCard.Root>
  );

  it('lists its fields as inputs the agent types into, with the card formatting', async () => {
    const onNumberChange = vi.fn();
    render(<Card onNumberChange={onNumberChange} />);
    await settle();
    // Card details are secret to the agent: it can type them, but not read them back.
    expect(entry('Card number')).toMatchObject({ component: 'input', value: '' });

    const result = await run([{ ref: 'Card number', action: 'setValue', args: ['4242424242424242'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByLabelText('Card number')).toHaveValue('4242 4242 4242 4242');
    expect(onNumberChange).toHaveBeenCalled();
    expect(entry('Card number')).toMatchObject({ value: '[redacted]' });
  });

  it('shows the agent a field error', async () => {
    render(<Card errors />);
    await settle();
    expect(live()).toContainEqual(expect.objectContaining({ component: 'field', errors: ['Card number is invalid'] }));
  });

  it('flips to the back face when the agent presses its trigger, listed once', async () => {
    render(<Card />);
    await settle();
    expect(live().filter((one) => one.label === 'Flip card')).toHaveLength(1);
    expect(entry('CVV')).toMatchObject({ disabled: true });

    const result = await run([{ ref: 'Flip card', action: 'press' }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(screen.getByRole('button', { name: 'Flip card' })).toHaveAttribute('aria-expanded', 'true');
    await settle();
    expect(entry('CVV')?.disabled).toBeUndefined();
  });

  it('keeps refs the app passes to its input and trigger', async () => {
    const input = React.createRef<HTMLInputElement>();
    const trigger = React.createRef<HTMLButtonElement>();
    render(
      <CreditCard.Root>
        <CreditCard.TextField aria-label="Name" ref={input} />
        <CreditCard.Trigger ref={trigger}>Flip</CreditCard.Trigger>
      </CreditCard.Root>,
    );
    await settle();
    expect(input.current).toBe(screen.getByRole('textbox', { name: 'Name' }));
    expect(trigger.current).toBe(screen.getByRole('button', { name: 'Flip' }));
  });
});

describe('Callout.Action', () => {
  it('is a button the agent presses, and waits on while loading', async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Callout.Root>
        <Callout.Title>Payment failed</Callout.Title>
        <Callout.Actions>
          <Callout.Action onClick={onClick}>Retry</Callout.Action>
        </Callout.Actions>
      </Callout.Root>,
    );
    await settle();
    expect(entry('Retry')).toMatchObject({ component: 'button', actions: ['press'] });

    const result = await run([{ ref: 'Retry', action: 'press' }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Callout.Root>
        <Callout.Actions>
          <Callout.Action loading>Retry</Callout.Action>
        </Callout.Actions>
      </Callout.Root>,
    );
    await settle();
    expect(entry('Retry')).toMatchObject({ pending: true });
  });
});

describe('Calendar', () => {
  it('is a calendar whose day the agent reads and sets', async () => {
    const onChange = vi.fn();
    render(<Calendar aria-label="Start date" defaultValue={parseDate('2020-02-03')} onChange={onChange} />);
    await settle();
    // Its month and year selects and arrows are the calendar's month actions, as in ui-sdk's calendar.
    expect(live()).toEqual([expect.objectContaining({ component: 'calendar', value: '2020-02-03', month: '2020-02' })]);

    let result = await run([{ ref: live()[0].ref, action: 'setValue', args: ['2020-02-10'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith(parseDate('2020-02-10'));
    expect(document.querySelector('[data-selection-state="selected"]')).toHaveTextContent('10');

    result = await run([{ ref: live()[0].ref, action: 'setValue', args: ['2020-05-10'] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith(parseDate('2020-05-10'));
    expect(live()[0]).toMatchObject({ value: '2020-05-10' });
  });

  it('respects its bounds and a controlled value', async () => {
    const Controlled = () => {
      const [value, setValue] = React.useState<DateValue>(parseDate('2020-02-03'));
      return (
        <Calendar
          aria-label="Due"
          value={value}
          onChange={setValue}
          minValue={parseDate('2020-02-01')}
          maxValue={parseDate('2020-03-31')}
        />
      );
    };
    render(<Controlled />);
    await settle();
    const ref = live()[0].ref;
    expect(live()[0]).toMatchObject({ min: '2020-02-01', max: '2020-03-31' });
    const outside = await run([{ ref, action: 'setValue', args: ['2021-01-01'] }]);
    expect(outside.ok).toBe(false);
    const inside = await run([{ ref, action: 'setValue', args: ['2020-03-15'] }]);
    expect(inside.ok, inside.error?.message).toBe(true);
    expect(live()[0]).toMatchObject({ value: '2020-03-15' });
  });

  it('is a range for a RangeCalendar', async () => {
    const onChange = vi.fn();
    render(
      <RangeCalendar
        aria-label="Stay"
        defaultValue={{ start: parseDate('2020-02-03'), end: parseDate('2020-02-05') }}
        onChange={onChange}
      />,
    );
    await settle();
    expect(live()).toEqual([expect.objectContaining({ component: 'calendar', value: ['2020-02-03', '2020-02-05'] })]);
    const result = await run([{ ref: live()[0].ref, action: 'setValue', args: [['2020-02-10', '2020-02-12']] }]);
    expect(result.ok, result.error?.message).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith({ start: parseDate('2020-02-10'), end: parseDate('2020-02-12') });
  });
});

describe.each(modes)('%s, a person', (_mode, wrapper) => {
  it('toggles a FilterChip', () => {
    const onCheckedChange = vi.fn();
    renderPlain(<FilterChip onCheckedChange={onCheckedChange}>Unread</FilterChip>, { wrapper });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Unread' }));
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    expect(screen.getByRole('checkbox', { name: 'Unread' })).toHaveAttribute('aria-checked', 'true');
  });

  it('follows a TabsNav link, with the active one current', () => {
    const onClick = vi.fn();
    renderPlain(tabsNav({ onClick }), { wrapper });
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('link', { name: 'Billing' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('flips a CreditCard and types its number', () => {
    renderPlain(
      <CreditCard.Root>
        <CreditCard.NumberField aria-label="Card number" />
        <CreditCard.Trigger>Flip card</CreditCard.Trigger>
      </CreditCard.Root>,
      { wrapper },
    );
    fireEvent.change(screen.getByLabelText('Card number'), { target: { value: '4242424242424242' } });
    expect(screen.getByLabelText('Card number')).toHaveValue('4242 4242 4242 4242');
    fireEvent.click(screen.getByRole('button', { name: 'Flip card' }));
    expect(screen.getByRole('button', { name: 'Flip card' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('picks a Calendar day, and its view selects are named Month and Year', () => {
    const onChange = vi.fn();
    renderPlain(<Calendar aria-label="Start date" defaultValue={parseDate('2020-02-03')} onChange={onChange} />, {
      wrapper,
    });
    expect(screen.getByRole('combobox', { name: 'Month' })).toHaveTextContent('February');
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveTextContent('2020');
    fireEvent.click(screen.getByText('10'));
    expect(onChange).toHaveBeenCalledWith(parseDate('2020-02-10'));
  });

  it('presses a Callout.Action', () => {
    const onClick = vi.fn();
    renderPlain(<Callout.Action onClick={onClick}>Retry</Callout.Action>, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

it('lists none of them without AgentProvider', async () => {
  renderPlain(
    <>
      <FilterChip>Unread</FilterChip>
      {tabsNav()}
      {segmentedNav()}
      <CreditCard.Root>
        <CreditCard.Field>
          <CreditCard.TextField aria-label="Name" />
        </CreditCard.Field>
        <CreditCard.Trigger>Flip card</CreditCard.Trigger>
      </CreditCard.Root>
      <Callout.Action>Retry</Callout.Action>
      <Calendar aria-label="Start date" defaultValue={parseDate('2020-02-03')} />
      <RangeCalendar aria-label="Stay" />
    </>,
    { wrapper: WithoutProvider },
  );
  await settle();
  expect(live()).toEqual([]);
});
