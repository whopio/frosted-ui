import { createChange, definePrimitive, type ChangeDetails, type Part } from '@ui-sdk/core';
import { flushSync } from 'react-dom';

import { agentKey as keyOf, rawValueOf, type AgentDataItem } from './items';
import { watchValue, type TextControl } from './watch-value';

function fieldsetsAround(el: Element) {
  const fieldsets: HTMLFieldSetElement[] = [];
  for (let at = el.closest('fieldset'); at; at = at.parentElement?.closest('fieldset') ?? null) fieldsets.push(at);
  return fieldsets;
}

// A disabled <fieldset> disables what it holds, except what's in its first <legend>. `:disabled`
// covers native controls, but base-ui's render as spans and buttons with roles.
const inDisabledFieldset = (el: Element) =>
  fieldsetsAround(el).some((fieldset) => fieldset.disabled && !fieldset.querySelector(':scope > legend')?.contains(el));

const isDisabled = (el: Element) =>
  el.matches(':disabled, [aria-disabled="true"], [data-disabled]') || inDisabledFieldset(el);

// What base-ui says about a control, read from the attributes it renders.
const flagsOf = (el: Element | undefined) => ({
  disabled: !!el && isDisabled(el),
  readOnly: !!el?.matches('[readonly], [aria-readonly="true"], [data-readonly]'),
  required: el?.matches('[required], [aria-required="true"], [data-required]') || undefined,
});

type Flags = ReturnType<typeof flagsOf>;
const noFlags: Flags = { disabled: false, readOnly: false, required: undefined };

type Reads = { internal: { read: () => object } };

const sameRead = (a: unknown, b: unknown) => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);

// Base-ui owns the state of what a person clicks, and the agent reads it back from the page:
// whatever base-ui, a parent's controlled value or a canceled change decides is what the agent
// sees. An action's error tells of the page it failed on, so it goes once the page moves on,
// as when a person makes the change.
const readPage = (part: Part<object, Reads>) => {
  const read = part.api.internal.read();
  const held = part.store.get() as Record<string, unknown>;
  const moved = held.error !== undefined && Object.entries(read).some(([key, value]) => !sameRead(value, held[key]));
  part.store.set(moved ? { ...read, error: undefined } : read);
};

const watchRoot = {
  bind: (el: HTMLElement, part: Part<object, Reads>) => {
    readPage(part);
    const observer = new MutationObserver(() => readPage(part));
    observer.observe(el, { attributes: true, childList: true, subtree: true });
    fieldsetsAround(el).forEach((fieldset) =>
      observer.observe(fieldset, { attributes: true, attributeFilter: ['disabled'] }),
    );
    return () => observer.disconnect();
  },
};

const watchItem = {
  bind: (_el: HTMLElement, part: Part<object, Reads>) => {
    readPage(part);
    return () => queueMicrotask(() => readPage(part));
  },
};

function pressable(el: HTMLElement | undefined, what: string): HTMLElement {
  if (!el) throw new Error(`${what} isn't on the page.`);
  if (isDisabled(el)) throw new Error(`${what} is disabled.`);
  return el;
}

// The agent acts on these controls the way a person does, so base-ui runs its own checks. What
// the app commits at once renders before this returns. `what` names what is pressed, for the
// agent, like `checkbox` or `"Returns" in accordion`.
function press(el: HTMLElement | undefined, what: string) {
  const target = pressable(el, what);
  flushSync(() => target.click());
}

type Press = { el: HTMLElement | undefined; what: string; shown: () => boolean };

// A press has shown once the page moves from what it read when the press was made.
function pressOf<T>(
  el: HTMLElement | undefined,
  what: string,
  read: () => T,
  same: (a: T, b: T) => boolean = Object.is,
) {
  const at = read();
  return { el, what, shown: () => !same(read(), at) };
}

// The one press of an action, unless `make` finds the page already shows what was asked.
function once(make: () => Press | undefined) {
  let made = false;
  return () => {
    if (made) return undefined;
    made = true;
    return make();
  };
}

type ItemContext = { parts(): Iterable<Part>; element(slot: string, key?: string): HTMLElement | undefined };

type PageItem = { key: string; value: unknown; el: HTMLElement; control: HTMLElement };

// `control` finds the element that takes the click inside an item, like the radio inside its label.
function pageItems(context: ItemContext, control: (el: HTMLElement) => HTMLElement | null): PageItem[] {
  const items: PageItem[] = [];
  for (const part of context.parts()) {
    const el = part.slot === 'item' ? part.el : undefined;
    const target = el?.isConnected ? control(el) : null;
    if (el && target) items.push({ key: part.key, value: rawValueOf(part.props), el, control: target });
  }
  return items;
}

const findItem = (items: PageItem[], value: unknown) =>
  items.find((item) => item.key === keyOf(value) || Object.is(item.value, value));

function itemOf(items: PageItem[], value: unknown) {
  const item = findItem(items, value);
  if (!item) throw new Error(`No item ${JSON.stringify(value)}.`);
  return item;
}

// The item as the agent reads it, like `"Returns" in accordion`. A radio's text is in the label
// around it.
const itemName = (item: PageItem, group: string) => {
  const text = item.control.getAttribute('aria-label') ?? item.el.textContent ?? '';
  return `"${text.replace(/\s+/g, ' ').trim() || item.key}" in ${group}`;
};

const sameKeys = (a: string[], b: string[]) => a.length === b.length && a.every((key) => b.includes(key));

// What an action reports once the page has handled it: `true` when it shows what was asked,
// `false` when nothing moved, which ui-sdk reports as a change that didn't take, or, when the
// page showed it all along, as one already made. Anything else moved somewhere the agent didn't
// ask for, and it has to hear where.
function outcome<T>(name: string, now: T, asked: T, before: T, same: (a: T, b: T) => boolean = Object.is) {
  if (same(now, asked)) return !same(before, asked);
  if (same(now, before)) return false;
  throw new Error(`${name} is ${JSON.stringify(now)} now, not ${JSON.stringify(asked)}.`);
}

// The state ui-sdk reads to wait for an action that goes on after it returns, and to hear how it
// ended, as for its own actions that are still running.
const idle = { pending: false, error: undefined as unknown };

// Reads the page, and tells the bridge before the page's observer would.
const reporting =
  <S extends object>(context: { store: { set: (patch: S) => void } }, read: () => S) =>
  () => {
    const state = read();
    context.store.set(state);
    return state;
  };

type Turns<T> = {
  name: string;
  // The next press, from what the page shows now, or none once there's nothing left to press.
  next: () => Press | undefined;
  // What the page shows now, which the bridge hears too.
  read: () => T;
  asked: T;
  before: T;
  same?: (a: T, b: T) => boolean;
};

type Busy = {
  store: { set: (patch: Partial<typeof idle>) => void };
  element: (slot: string) => HTMLElement | undefined;
};

// ui-sdk waits for a change to show for up to 30 pairs of frames.
const patience = 30;
const frames = () =>
  new Promise<void>((resolve) => {
    if (document.hidden) setTimeout(resolve, 32);
    else requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

// Runs an action's presses in turn. base-ui builds each press on the value it renders, so a press
// waits until the page shows the one before, as when an app commits a change in a transition or
// after an `await`. Until a press doesn't show at once, all of it happens before this returns.
function pressInTurn<T>(context: Busy, turns: Turns<T>): boolean | undefined {
  const { name, next, read, asked, before, same = Object.is } = turns;
  context.store.set({ error: undefined });
  for (let at = next(); at; at = next()) {
    press(at.el, at.what);
    if (!at.shown()) {
      void finishLater(context, turns, at);
      return undefined;
    }
  }
  return outcome(name, read(), asked, before, same);
}

// The rest of an action whose press the page hasn't shown yet. ui-sdk waits while it's pending
// and reports its error. A press that never shows ends it, so nothing is built on a stale value.
// The app may move on as it takes the change, like a wizard to its next step, and take the
// component off the page: then there's nothing left to read, and nothing went wrong.
async function finishLater<T>(context: Busy, turns: Turns<T>, pressed: Press) {
  const { name, next, read, asked, before, same = Object.is } = turns;
  const gone = () => !context.element('root')?.isConnected;
  context.store.set({ pending: true });
  try {
    let at: Press | undefined = pressed;
    while (at && !gone()) {
      for (let tries = 0; tries < patience && !at.shown() && !gone(); tries++) await frames();
      if (!at.shown()) break;
      at = next();
      if (at) press(at.el, at.what);
    }
    const now = gone() ? undefined : { value: read() };
    if (now && !outcome(name, now.value, asked, before, same)) {
      throw new Error(`${name} didn't take the change: it is still ${JSON.stringify(now.value)}.`);
    }
    context.store.set({ pending: false });
  } catch (error) {
    context.store.set({ pending: false, error });
  }
}

const self = (el: HTMLElement) => el;
const byAttribute = (name: string) => (el: HTMLElement) => el.getAttribute(name) === 'true';

const readChecked = (el: HTMLElement | undefined): boolean | 'indeterminate' => {
  const checked = el?.getAttribute('aria-checked');
  return checked === 'mixed' ? 'indeterminate' : checked === 'true';
};

const checkable = (name: string) =>
  definePrimitive({
    name,
    // Only tells the bridge which arguments `setChecked` takes: the page holds the value.
    options: { checked: 'boolean' },
    controlled: ['checked'],
    state: (options: { checked?: boolean }) => ({
      checked: (options.checked ?? false) as boolean | 'indeterminate',
      ...noFlags,
      ...idle,
    }),
    api: (context) => {
      const control = () => context.element('root');
      const checked = () => readChecked(control());
      const read = () => ({ checked: checked(), ...flagsOf(control()) });
      const report = reporting(context, read);
      // A mixed box, like a "select all", can take two presses, as for a person: the first
      // checks everything, the second clears it. A box that turns mixed once pressed, like one
      // that shows it's saving, was pressed once, and is left to save.
      const setChecked = (asked: boolean) => {
        const before = checked();
        let presses = before === 'indeterminate' ? 2 : 1;
        return pressInTurn(context, {
          name,
          next: () => {
            if (checked() === asked || presses === 0) return undefined;
            presses--;
            return pressOf(control(), name, checked);
          },
          read: () => report().checked,
          asked,
          before,
        });
      };
      return {
        setChecked,
        // Not listed: ui-sdk takes `toggle` for `setChecked`, as for its own checkbox. A mixed
        // box becomes checked.
        toggle: () => setChecked(checked() !== true),
        internal: { read },
      };
    },
    slots: (slot) => ({ root: slot(watchRoot) }),
    agent: { actions: ['setChecked'] },
  });

const agentCheckbox = checkable('checkbox');
const agentSwitch = checkable('switch');

const agentToggle = definePrimitive({
  name: 'toggle',
  options: { pressed: 'boolean' },
  controlled: ['pressed'],
  state: (options: { pressed?: boolean }) => ({ pressed: !!options.pressed, ...noFlags, ...idle }),
  api: (context) => {
    const control = () => context.element('root');
    const pressed = () => control()?.getAttribute('aria-pressed') === 'true';
    const read = () => ({ pressed: pressed(), ...flagsOf(control()) });
    const report = reporting(context, read);
    const setPressed = (asked: boolean) =>
      pressInTurn(context, {
        name: 'toggle',
        next: once(() => (pressed() === asked ? undefined : pressOf(control(), 'toggle', pressed))),
        read: () => report().pressed,
        asked,
        before: pressed(),
      });
    return {
      setPressed,
      // Not listed: ui-sdk takes `toggle` for `setPressed`, as for its own toggle.
      toggle: () => setPressed(!pressed()),
      internal: { read },
    };
  },
  slots: (slot) => ({ root: slot(watchRoot) }),
  agent: { actions: ['setPressed'] },
});

type ChoiceConfig = {
  control?: (el: HTMLElement) => HTMLElement | null;
  selected: (control: HTMLElement) => boolean;
  reveals?: boolean;
  // Takes `select` for `setValue` too, as ui-sdk's tabs do.
  selects?: boolean;
};

// One value out of the items a group renders, like radios or tabs.
const choice = (name: string, { control = self, selected, reveals = false, selects = false }: ChoiceConfig) =>
  definePrimitive({
    name,
    options: { value: 'value' },
    controlled: ['value'],
    state: (options: { value?: unknown }) => ({
      value: options.value == null ? null : keyOf(options.value),
      ...noFlags,
      ...idle,
    }),
    api: (context) => {
      const items = () => pageItems(context, control);
      const read = () => ({
        value: items().find((item) => selected(item.control))?.key ?? null,
        ...flagsOf(context.element('root')),
      });
      const report = reporting(context, read);
      const value = () => read().value;
      const setValue = (asked: unknown) => {
        const item = itemOf(items(), asked);
        return pressInTurn(context, {
          name,
          next: once(() => (selected(item.control) ? undefined : pressOf(item.control, itemName(item, name), value))),
          read: () => report().value,
          asked: item.key,
          before: value(),
        });
      };
      return {
        setValue,
        ...(selects ? { select: setValue } : {}),
        internal: { keyOf, elementOf: (key: string) => findItem(items(), key)?.control, read },
      };
    },
    slots: (slot) => ({ root: slot(watchRoot), item: slot(watchItem) }),
    agent: { actions: ['setValue'], closed: true, reveals },
  });

const ariaChecked = byAttribute('aria-checked');
const radioControl = (el: HTMLElement) =>
  el.matches('[role="radio"]') ? el : el.querySelector<HTMLElement>('[role="radio"]');

const agentRadio = choice('radio', { control: radioControl, selected: ariaChecked });
const agentTabs = choice('tabs', { selected: byAttribute('aria-selected'), reveals: true, selects: true });
const agentSegmentedControl = choice('segmented-control', { selected: byAttribute('aria-selected') });
const agentSegmentedRadio = choice('segmented-control', { control: radioControl, selected: ariaChecked });

type ManyOptions = { value?: unknown; multiple?: boolean };

// Any number of values out of the items a group renders, like accordion sections.
const many = (name: string, actions: string[], selected: (control: HTMLElement) => boolean, reveals: boolean) =>
  definePrimitive({
    name,
    options: { value: 'value', multiple: 'boolean' },
    controlled: ['value'],
    state: (options: ManyOptions) => ({ value: [] as string[], multiple: !!options.multiple, ...noFlags, ...idle }),
    sync: (options: ManyOptions) => ({ multiple: !!options.multiple }),
    api: (context) => {
      const items = () => pageItems(context, self);
      const read = () => ({
        value: items()
          .filter((item) => selected(item.control))
          .map((item) => item.key),
        ...flagsOf(context.element('root')),
      });
      const report = reporting(context, read);
      const single = () => !context.options().multiple;
      const keyFor = (value: unknown) => itemOf(items(), value).key;
      const current = () => read().value;
      // Each action names the items that should end up selected, and presses the ones that
      // differ, as a person would. Nothing is pressed unless every press is allowed. Items to
      // turn on go first, so a group that always keeps one on lets go of the old one after. A
      // single-value group lets go of the old item by itself when the new one opens.
      const reach = (wanted: string[]) => {
        if (single() && wanted.length > 1) {
          throw new Error(`${name} takes one item at a time, not ${wanted.length}.`);
        }
        const lets = single() && wanted.length > 0;
        const differs = (item: PageItem) => selected(item.control) !== wanted.includes(item.key);
        const differing = items().filter(differs);
        const on = differing.filter((item) => wanted.includes(item.key));
        const off = lets ? [] : differing.filter((item) => !wanted.includes(item.key));
        const presses = [...on, ...off];
        presses.forEach((item) => pressable(item.control, itemName(item, name)));
        const keys = presses.map((item) => item.key);
        return pressInTurn(context, {
          name,
          next: () => {
            for (let key = keys.shift(); key !== undefined; key = keys.shift()) {
              const item = findItem(items(), key);
              if (item && differs(item)) return pressOf(item.control, itemName(item, name), current, sameKeys);
            }
            return undefined;
          },
          read: () => report().value,
          asked: wanted,
          before: current(),
          same: sameKeys,
        });
      };
      const open = (key: string) => reach(single() ? [key] : [...new Set([...current(), key])]);
      const close = (key: string) => reach(current().filter((one) => one !== key));
      return {
        setValue: (value: unknown) => {
          const list = Array.isArray(value) ? value : value == null ? [] : [value];
          return reach([...new Set(list.map(keyFor))]);
        },
        open: (value: unknown) => open(keyFor(value)),
        close: (value: unknown) => close(keyFor(value)),
        toggle: (value: unknown) => {
          const key = keyFor(value);
          return current().includes(key) ? close(key) : open(key);
        },
        openAll: () => reach(items().map((item) => item.key)),
        closeAll: () => reach([]),
        internal: { keyOf, elementOf: (key: string) => findItem(items(), key)?.control, read },
      };
    },
    slots: (slot) => ({ root: slot(watchRoot), item: slot(watchItem) }),
    agent: { actions, closed: true, reveals },
  });

const agentAccordion = many(
  'accordion',
  ['setValue', 'open', 'close', 'toggle', 'openAll', 'closeAll'],
  byAttribute('aria-expanded'),
  true,
);
// ui-sdk names its toggle group `toggle`, as its lone toggle.
const agentToggleGroup = many('toggle', ['setValue', 'toggle'], byAttribute('aria-pressed'), false);

// Text inputs stay uncontrolled, as react-hook-form's `register` expects. The agent writes
// the DOM value and fires `input`, so React's `onChange` runs as if a person typed. React
// handles the event before this returns, and puts back a controlled value the app didn't take.
function typeInto(input: TextControl, value: string) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const focusEvent = (input: TextControl, type: string, bubbles = false) =>
  input.dispatchEvent(new FocusEvent(type, { bubbles }));

// A person's typing starts when they enter a field and ends when they leave it, which is when
// base-ui's Field and form libraries validate in their `onBlur` modes. Real focus stays where it
// is, and a field a person is in is theirs to leave.
function typeAsPerson(input: TextControl, value: string) {
  const visits = input.ownerDocument.activeElement !== input;
  if (visits) {
    focusEvent(input, 'focus');
    focusEvent(input, 'focusin', true);
  }
  typeInto(input, value);
  if (visits) {
    focusEvent(input, 'blur');
    focusEvent(input, 'focusout', true);
  }
}

const watchTyping = (key: string) => ({
  bind: (el: HTMLElement, part: Part) => {
    const input = el as TextControl;
    const read = () => part.store.set({ [key]: input.value });
    read();
    return watchValue(input, read);
  },
});

const requiredAttributes = ['required', 'aria-required', 'data-required'];

// A text field's text, and whether its form needs it, as the page shows them.
const watchText = {
  bind: (el: HTMLElement, part: Part) => {
    const input = el as TextControl;
    const read = () => part.store.set({ value: input.value, required: flagsOf(input).required });
    read();
    const unwatch = watchValue(input, read);
    const observer = new MutationObserver(read);
    observer.observe(input, { attributes: true, attributeFilter: requiredAttributes });
    return () => {
      unwatch();
      observer.disconnect();
    };
  },
};

// ui-sdk's own rule for the fields whose values it never reads back.
const isSecretField = (el: Element) =>
  /\b(password|one-time-code|cc-[a-z-]+)\b/i.test(`${el.getAttribute('type')} ${el.getAttribute('autocomplete')}`) ||
  !!el.closest('[data-agent-secret]');

type TypeableOptions = { items?: AgentDataItem[] };

// `items` are suggestions, like an autocomplete's: the agent may type any text. A read-only or
// disabled input refuses the agent, as ui-sdk checks `internal.control` for that.
const typeable = (name: string) =>
  definePrimitive({
    name,
    options: { items: 'value' },
    state: (options: TypeableOptions) => ({ value: '', required: undefined as true | undefined, items: options.items }),
    sync: (options: TypeableOptions) => ({ items: options.items }),
    api: (context) => {
      const control = () => context.element('root') as TextControl | undefined;
      const setValue = (value: string) => {
        const input = control();
        if (!input) throw new Error(`${name} isn't on the page.`);
        // The browser stops a person's typing there.
        if (input.maxLength >= 0 && value.length > input.maxLength) {
          throw new Error(`${name} takes at most ${input.maxLength} characters, not ${value.length}.`);
        }
        const before = input.value;
        typeAsPerson(input, value);
        // Text the page reshaped, like a code it uppercased, took, and the agent hears what it
        // became.
        if (input.value === value) return undefined;
        if (input.value !== before) return `${name} shows ${JSON.stringify(input.value)}.`;
        // The app may commit the text later, as in a transition, and ui-sdk waits for it before
        // it says the text didn't take. It doesn't wait on a secret field, so that one is
        // judged now.
        if (isSecretField(input)) throw new Error(`${name} didn't take the text: it still shows what it did.`);
        return undefined;
      };
      return { setValue, clear: () => setValue(''), internal: { control } };
    },
    slots: (slot) => ({ root: slot(watchText) }),
    agent: { actions: ['setValue', 'clear'] },
  });

const agentInput = typeable('input');
const agentTextarea = typeable('textarea');

// The app's handler gets the values it gave, so object values come back as the same object.
type PickDetails = ChangeDetails & { picked?: unknown };

type ListboxOptions = {
  value?: string | string[] | null;
  items?: AgentDataItem[];
  multiple?: boolean;
  open?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  onValueChange?: (value: string | string[] | null, details: PickDetails) => void;
  onOpenChange?: (open: boolean, details: ChangeDetails) => void;
};

const rememberGiven = {
  bind: (_el: HTMLElement, part: Part<object, { internal: { given: Map<string, unknown> } }>) => {
    const raw = rawValueOf(part.props);
    if (!Object.is(raw, (part.props as { value?: unknown }).value)) part.api.internal.given.set(part.key, raw);
  },
};

// A value picked from a list in a popup, like a select or a combobox. Items come from `items`,
// or from the options the popup renders while it's open: the bridge opens it to read them, and
// to see which are disabled. ui-sdk lists a disabled or read-only one as disabled. A select's
// trigger hands its text placeholder to the root part, as a combobox's input shows its own.
const listbox = (name: string, { searchable = false } = {}) =>
  definePrimitive({
    name,
    options: {
      value: 'value',
      items: 'value',
      multiple: 'boolean',
      open: 'boolean',
      disabled: 'boolean',
      readOnly: 'boolean',
      required: 'boolean',
      onValueChange: 'callback',
      onOpenChange: 'callback',
    },
    controlled: searchable ? ['value', 'open', 'query'] : ['value', 'open'],
    state: (options: ListboxOptions) => ({
      value: options.value ?? (options.multiple ? [] : null),
      items: options.items,
      multiple: !!options.multiple,
      open: options.open ?? false,
      disabled: !!options.disabled,
      readOnly: !!options.readOnly,
      required: !!options.required,
      ...(searchable ? { query: '' } : {}),
    }),
    sync: (options: ListboxOptions) => ({
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.open === undefined ? {} : { open: options.open }),
      items: options.items,
      multiple: !!options.multiple,
      disabled: !!options.disabled,
      readOnly: !!options.readOnly,
      required: !!options.required,
    }),
    api: (context) => {
      const refuseLocked = () => {
        const { disabled, readOnly } = context.options();
        if (disabled || readOnly) throw new Error(`${name} is ${disabled ? 'disabled' : 'read-only'}.`);
      };
      const change = createChange(context);
      // ui-sdk hands back the value it saw an option give, which for a null one is its key (see
      // `agentItemProps`), so the list keeps what those options were given once they render.
      const given = new Map<string, unknown>();
      const known = (): Array<{ key: string; value: unknown }> => [
        ...(context.options().items ?? []).map((item) => ({ key: item.value, value: item.raw })),
        ...[...context.parts()]
          .filter((part) => part.slot === 'item')
          .map((part) => ({ key: part.key, value: rawValueOf(part.props) })),
      ];
      const setOpen = (open: boolean) => change('open', open, { reason: 'imperative' });
      const isOpen = () => !!context.store.get().open;
      // ui-sdk names the item before the step runs, from the options it opened the popup to
      // read, once they rendered, and refuses one it didn't find. Options without `items`, like
      // search or loaded results, exist only while the popup renders them, so one may be gone
      // now: ui-sdk hands over the value that option was given. With `items`, the options are
      // known, and a value none of them has is no option a person could pick.
      const resolve = (value: unknown, items: Array<{ key: string; value: unknown }>) => {
        const key = keyOf(value);
        const item = items.find((one) => one.key === key || Object.is(one.value, value));
        if (item) return item;
        if (context.options().items) throw new Error(`No item ${JSON.stringify(value)} in ${name}.`);
        return { key, value: given.has(key) ? given.get(key) : value };
      };
      const setValue = (value: unknown) => {
        refuseLocked();
        const list = Array.isArray(value) ? value : value == null ? [] : [value];
        const multiple = context.options().multiple;
        if (!multiple && list.length > 1) throw new Error(`${name} takes one item, not ${list.length}.`);
        const items = known();
        const picked = list.map((one) => resolve(one, items));
        // An option whose value is null, like a "None", leaves the list without a value.
        const one = picked[0];
        const next = multiple ? picked.map((item) => item.key) : one && one.value !== null ? one.key : null;
        const raw = multiple ? picked.map((item) => item.value) : picked[0] ? picked[0].value : null;
        let applied = false;
        flushSync(() => {
          applied = change('value', next, { reason: 'imperative', picked: raw });
        });
        // The agent's pick is done, so the list closes, which also hands the page back to it.
        if (applied && isOpen()) flushSync(() => setOpen(false));
        return applied;
      };
      // Typing searches, and the results show in the popup, as when a person types.
      const setQuery = (query: string) => {
        if (typeof query !== 'string') throw new Error(`${name} takes text to search, not ${JSON.stringify(query)}.`);
        refuseLocked();
        const input = context.element('root') as TextControl | undefined;
        if (!input) throw new Error(`${name} isn't on the page.`);
        typeInto(input, query);
        if (!isOpen()) flushSync(() => setOpen(true));
      };
      return {
        setValue,
        clear: () => setValue(null),
        setOpen,
        ...(searchable ? { setQuery } : {}),
        internal: { keyOf, given },
      };
    },
    slots: (slot) => ({
      root: searchable
        ? slot(watchTyping('query'))
        : slot<{ placeholder?: string }>({
            props: { placeholder: 'string' },
            state: (_state, { props }) => ({ placeholder: props.placeholder }),
          }),
      item: slot(rememberGiven),
    }),
    agent: {
      actions: searchable ? ['setValue', 'clear', 'setOpen', 'setQuery'] : ['setValue', 'clear', 'setOpen'],
      closed: true,
    },
  });

const agentSelect = listbox('select');
const agentCombobox = listbox('combobox', { searchable: true });

type RangeOptions = {
  min?: number;
  max?: number;
  step?: number;
};

const decimal = /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i;
const quoted = (value: unknown) =>
  typeof value === 'number' ? String(value) : (JSON.stringify(value) ?? String(value));

// What a person can type into a number field: a decimal number the field can hold. Anything
// else, like `true`, a list, blank text, "0x10" or "1e400", is refused in ui-sdk's own words.
function numberOf(value: unknown, what: string) {
  const number =
    typeof value === 'number' ? value : typeof value === 'string' && decimal.test(value) ? Number(value) : NaN;
  if (!Number.isFinite(number)) throw new Error(`${what} takes a number, not ${quoted(value)}.`);
  return number;
}

const clamp = (value: number, { min = -Infinity, max = Infinity }: RangeOptions) =>
  Math.min(max, Math.max(min, Number(value.toFixed(10))));

// Steps count from `min`, as base-ui's do: with min 1 and step 2, the values are 1, 3, 5.
const snap = (value: number, { min = 0, step }: RangeOptions) =>
  step ? min + Math.round((value - min) / step) * step : value;

type CommitOptions = {
  onValueCommit?: (value: unknown, details: ChangeDetails) => void;
};

type NumberOptions = RangeOptions &
  CommitOptions & {
    value?: number | null;
    required?: boolean;
    onValueChange?: (value: number | null, details: ChangeDetails) => void;
  };

const agentNumberInput = definePrimitive({
  name: 'number-input',
  options: {
    value: 'value',
    min: 'value',
    max: 'value',
    step: 'value',
    required: 'boolean',
    onValueChange: 'callback',
    onValueCommit: 'callback',
  },
  controlled: ['value'],
  // A person's typing ends when they leave the field; the agent's ends with its step.
  commits: ['value'],
  state: (options: NumberOptions) => ({
    value: options.value ?? null,
    min: options.min,
    max: options.max,
    step: options.step,
    required: !!options.required,
  }),
  sync: (options: NumberOptions) => ({
    ...(options.value === undefined ? {} : { value: options.value }),
    min: options.min,
    max: options.max,
    step: options.step,
    required: !!options.required,
  }),
  // A read-only or disabled input refuses the agent, as ui-sdk checks `internal.control` for that.
  api: (context) => {
    const change = createChange(context);
    const setValue = (value: number | string | null) => {
      const number = value === null ? null : numberOf(value, 'number-input');
      return change('value', number === null ? null : clamp(number, context.options()), { reason: 'imperative' });
    };
    // ui-sdk checks what a `set` took, but not a step, so the step says. A person's step button
    // is disabled at the bound and past it, so the agent's is too.
    const by = (direction: 1 | -1) => () => {
      const { step = 1, min = -Infinity, max = Infinity } = context.options();
      const before = context.store.get().value as number | null;
      const bound = direction > 0 ? max : min;
      if (before !== null && direction * (before - bound) >= 0) {
        throw new Error(`number-input is at its ${direction > 0 ? 'max' : 'min'}, ${before}.`);
      }
      const asked = clamp((before ?? 0) + direction * step, context.options());
      flushSync(() => setValue(asked));
      return outcome('number-input', context.store.get().value, asked, before);
    };
    return {
      setValue,
      increment: by(1),
      decrement: by(-1),
      internal: { control: () => context.element('root') },
    };
  },
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['setValue', 'increment', 'decrement'] },
});

type SliderOptions = RangeOptions &
  CommitOptions & {
    value?: number | number[];
    minStepsBetweenValues?: number;
    disabled?: boolean;
    onValueChange?: (value: number | number[], details: ChangeDetails) => void;
  };

const agentSlider = definePrimitive({
  name: 'slider',
  options: {
    value: 'value',
    min: 'value',
    max: 'value',
    step: 'value',
    minStepsBetweenValues: 'value',
    disabled: 'boolean',
    onValueChange: 'callback',
    onValueCommit: 'callback',
  },
  controlled: ['value'],
  commits: ['value'],
  state: (options: SliderOptions) => ({
    value: options.value ?? 0,
    min: options.min ?? 0,
    max: options.max ?? 100,
    step: options.step ?? 1,
    disabled: !!options.disabled,
  }),
  sync: (options: SliderOptions) => ({
    ...(options.value === undefined ? {} : { value: options.value }),
    min: options.min ?? 0,
    max: options.max ?? 100,
    step: options.step ?? 1,
    disabled: !!options.disabled,
  }),
  api: (context) => {
    const change = createChange(context);
    return {
      setValue: (value: number | string | Array<number | string>) => {
        const { min = 0, max = 100, step = 1, minStepsBetweenValues = 0 } = context.options();
        const one = (part: number | string) => clamp(snap(numberOf(part, 'slider'), { min, step }), { min, max });
        const list = [value].flat().map(one);
        // A person drags the thumbs the slider has, and each stops short of the next.
        const current = context.store.get().value;
        const thumbs = [current].flat().length;
        if (list.length !== thumbs) throw new Error(`slider has ${thumbs} thumb(s), so it takes ${thumbs} number(s).`);
        list.sort((a, b) => a - b);
        const gap = minStepsBetweenValues * step;
        if (list.some((at, index) => index > 0 && at - list[index - 1] < gap - 1e-9)) {
          throw new Error(`slider keeps its thumbs at least ${gap} apart, so it can't take ${JSON.stringify(list)}.`);
        }
        return change('value', Array.isArray(current) ? list : list[0], { reason: 'imperative' });
      },
    };
  },
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['setValue'] },
});

type DateOptions = {
  value?: string | [string, string] | null;
  range?: boolean;
  min?: string;
  max?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  isDateUnavailable?: (day: string) => boolean;
  allowsNonContiguousRanges?: boolean;
  onValueChange?: (value: string | [string, string] | null, details: ChangeDetails) => void;
  // The month the calendar shows, like "2030-03", and the ways a person turns it. Each returns
  // the month shown after, or nothing while no calendar shows; `turn` returns `false` at the
  // first or last month the calendar can show.
  month?: string;
  turnTo?: (month: string) => string | undefined;
  turn?: (direction: 1 | -1) => string | false | undefined;
  open?: boolean;
  onOpenChange?: (open: boolean, details: ChangeDetails) => void;
};

// What a date component has besides its value: a calendar's month, and a picker's popup.
type DateParts = { months?: boolean; opens?: boolean };

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const isoMonth = /^\d{4}-(0[1-9]|1[0-2])$/;
const dayMs = 24 * 60 * 60 * 1000;
const isoOfTime = (time: number) => new Date(time).toISOString().slice(0, 10);
const timeOfIso = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
// Rules out days that don't exist, like "2030-02-30".
const isDay = (iso: unknown): iso is string =>
  typeof iso === 'string' && isoDate.test(iso) && isoOfTime(timeOfIso(iso)) === iso;

function daysFrom(start: string, end: string) {
  const days: string[] = [];
  for (let time = timeOfIso(start); time <= timeOfIso(end); time += dayMs) days.push(isoOfTime(time));
  return days;
}

// A date as an ISO string, like "2030-03-12", or a range as [start, end]. A picker's month is
// null while it's closed, as no calendar shows one.
const date = (name: string, { months = false, opens = false }: DateParts = {}) =>
  definePrimitive({
    name,
    options: {
      value: 'value',
      range: 'boolean',
      min: 'string',
      max: 'string',
      disabled: 'boolean',
      readOnly: 'boolean',
      required: 'boolean',
      isDateUnavailable: 'action',
      allowsNonContiguousRanges: 'boolean',
      onValueChange: 'callback',
      month: 'string',
      turnTo: 'action',
      turn: 'action',
      open: 'boolean',
      onOpenChange: 'callback',
    },
    controlled: ['value', ...(months ? (['month'] as const) : []), ...(opens ? (['open'] as const) : [])],
    state: (options: DateOptions) => ({
      value: options.value ?? null,
      mode: options.range ? 'range' : 'single',
      min: options.min,
      max: options.max,
      disabled: !!options.disabled,
      readOnly: !!options.readOnly,
      required: !!options.required,
      ...(months ? { month: options.month ?? null } : {}),
      ...(opens ? { open: !!options.open } : {}),
    }),
    sync: (options: DateOptions) => ({
      ...(options.value === undefined ? {} : { value: options.value }),
      mode: options.range ? 'range' : 'single',
      min: options.min,
      max: options.max,
      disabled: !!options.disabled,
      readOnly: !!options.readOnly,
      required: !!options.required,
      ...(months ? { month: options.month ?? null } : {}),
      ...(opens ? { open: !!options.open } : {}),
    }),
    api: (context) => {
      const change = createChange(context);
      const check = (value: string) => {
        const { min, max } = context.options();
        if (!isDay(value)) {
          throw new Error(`${name} takes a date like "2030-03-12", not ${JSON.stringify(value)}.`);
        }
        if ((min && value < min) || (max && value > max)) {
          throw new Error(`${value} is outside ${name}'s dates, ${min ?? 'any'} to ${max ?? 'any'}.`);
        }
        return value;
      };
      // As in react-aria's calendar: a person can't pick an unavailable day, nor, unless the
      // app allows non-contiguous ranges, a range across one.
      const refuseUnavailable = (days: string[]) => {
        const unavailable = days.find((day) => context.options().isDateUnavailable?.(day));
        if (unavailable) throw new Error(`${unavailable} isn't available in ${name}.`);
      };
      const setValue = (value: string | [string, string] | null) => {
        const { disabled, readOnly, range: isRange, allowsNonContiguousRanges } = context.options();
        if (disabled || readOnly) throw new Error(`${name} is ${disabled ? 'disabled' : 'read-only'}.`);
        if (value === null) return change('value', null, { reason: 'imperative' });
        if (!isRange) {
          if (Array.isArray(value)) throw new Error(`${name} takes one date, not a range.`);
          refuseUnavailable([check(value)]);
          return change('value', value, { reason: 'imperative' });
        }
        if (!Array.isArray(value) || value.length !== 2) {
          throw new Error(`${name} takes a range as [start, end], not ${JSON.stringify(value)}.`);
        }
        const range: [string, string] = [check(value[0]), check(value[1])];
        if (range[0] > range[1]) throw new Error(`${name}'s range starts after it ends.`);
        refuseUnavailable(allowsNonContiguousRanges ? range : daysFrom(...range));
        return change('value', range, { reason: 'imperative' });
      };
      // As in react-aria: a disabled calendar's month buttons are disabled, and a person turns a
      // picker's calendar once it's open.
      const turning = <T>(turn: () => T | undefined) => {
        if (context.options().disabled) throw new Error(`${name} is disabled.`);
        const after = turn();
        if (after === undefined) throw new Error(`${name} is closed, so it shows no month to turn: open it first.`);
        return after;
      };
      const setMonth = (month: string) => {
        const { min, max, month: before } = context.options();
        if (typeof month !== 'string' || !isoMonth.test(month)) {
          throw new Error(`${name} takes a month like "2030-03", not ${JSON.stringify(month)}.`);
        }
        if ((min && month < min.slice(0, 7)) || (max && month > max.slice(0, 7))) {
          throw new Error(`${month} is outside ${name}'s dates, ${min ?? 'any'} to ${max ?? 'any'}.`);
        }
        return outcome(
          name,
          turning(() => context.options().turnTo?.(month)),
          month,
          before,
        );
      };
      const step = (direction: 1 | -1) => {
        const before = context.options().month;
        const after = turning(() => context.options().turn?.(direction));
        if (after === false) throw new Error(`${name} shows no month ${direction < 0 ? 'before' : 'after'} ${before}.`);
        return after !== before;
      };
      const setOpen = (open: boolean) => {
        const { disabled, readOnly } = context.options();
        if (open && (disabled || readOnly)) throw new Error(`${name} is ${disabled ? 'disabled' : 'read-only'}.`);
        return change('open', open, { reason: 'imperative' });
      };
      return {
        setValue,
        clear: () => setValue(null),
        ...(months
          ? {
              setMonth,
              previous: () => step(-1),
              next: () => step(1),
            }
          : {}),
        ...(opens ? { setOpen } : {}),
      };
    },
    slots: (slot) => ({ root: slot({}) }),
    agent: {
      actions: [
        ...(opens ? ['setOpen'] : []),
        'setValue',
        'clear',
        ...(months ? ['setMonth', 'previous', 'next'] : []),
      ],
      items: () => [],
    },
  });

const agentCalendar = date('calendar', { months: true });
const agentDatePicker = date('date-picker', { months: true, opens: true });
const agentDateInput = date('date-input');

type ButtonOptions = { pending?: boolean };

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLButtonElement;

const fieldNameOf = (control: FormControl) =>
  control.getAttribute('aria-label') ||
  control.labels?.[0]?.textContent?.replace(/\s+/g, ' ').trim() ||
  control.name ||
  control.id ||
  control.type;

// A press on a submit button the browser blocks, because a field of its form isn't valid, as
// when it's required and empty or base-ui's Field says it's wrong. The browser tells each such
// field with an `invalid` event as the press ends, and the press's error names them, as ui-sdk's
// own button reports an action that failed.
const watchSubmit = {
  bind: (el: HTMLElement, part: Part<{ error?: unknown }>) => {
    const onClick = () => {
      const button = el as HTMLButtonElement;
      const { form } = button;
      if (part.store.get().error !== undefined) part.store.set({ error: undefined });
      if (button.type !== 'submit' || !form) return;
      const invalid: string[] = [];
      const onInvalid = (event: Event) => {
        const control = event.target as FormControl;
        if (control.form !== form) return;
        invalid.push(`${fieldNameOf(control)}: ${control.validationMessage}`);
        part.store.set({ error: new Error(`The form wasn't sent. ${invalid.join(' ')}`) });
      };
      const { ownerDocument } = el;
      ownerDocument.addEventListener('invalid', onInvalid, true);
      // The browser checks the form after the click's listeners, in the same task.
      setTimeout(() => ownerDocument.removeEventListener('invalid', onInvalid, true));
    };
    el.addEventListener('click', onClick, true);
    return () => el.removeEventListener('click', onClick, true);
  },
};

// The bridge waits while a button's action is pending, and refuses to press it again.
const agentButton = definePrimitive({
  name: 'button',
  options: { pending: 'boolean' },
  state: (options: ButtonOptions) => ({ pending: !!options.pending, error: undefined as unknown }),
  sync: (options: ButtonOptions) => ({ pending: !!options.pending }),
  api: () => ({}),
  slots: (slot) => ({ root: slot(watchSubmit) }),
  agent: { actions: [] },
});

const isCurrent = (el: HTMLElement | undefined) => !!el?.matches('[aria-current]:not([aria-current="false"])');

// A link the agent presses to follow, like a nav's, which ui-sdk lists as a button. `current`
// says which one the page is on.
const agentLink = definePrimitive({
  name: 'button',
  controlled: ['current'],
  state: () => ({ current: false }),
  api: (context) => ({ internal: { read: () => ({ current: isCurrent(context.element('root')) }) } }),
  slots: (slot) => ({ root: slot(watchRoot) }),
  agent: { actions: [] },
});

// A field's error messages, as base-ui shows them, which the agent reads to fix what it typed.
// One that is animating out is already gone.
const agentField = definePrimitive({
  name: 'field',
  state: () => ({ errors: [] as string[] }),
  api: (context) => ({
    internal: {
      read: () => ({
        errors: [...context.parts()]
          .filter((part) => part.slot === 'error' && part.el?.isConnected && !part.el.matches('[data-ending-style]'))
          .map((part) => part.el?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
          .filter(Boolean),
      }),
    },
  }),
  slots: (slot) => ({ root: slot(watchRoot), error: slot(watchItem) }),
  agent: { actions: [], shown: (state) => state.errors.length > 0 },
});

type OpenOptions = {
  open?: boolean;
  onOpenChange?: (open: boolean, details: ChangeDetails) => void;
};

const openable = (name: string) =>
  definePrimitive({
    name,
    options: { open: 'boolean', onOpenChange: 'callback' },
    controlled: ['open'],
    state: (options: OpenOptions) => ({ open: options.open ?? false }),
    sync: (options: OpenOptions) => (options.open === undefined ? {} : { open: options.open }),
    api: (context) => {
      const change = createChange(context);
      const setOpen = (open: boolean) => change('open', open, { reason: 'imperative' });
      return {
        setOpen,
        // Not listed: ui-sdk takes these for `setOpen`, as for its own popups.
        open: () => setOpen(true),
        close: () => setOpen(false),
        toggle: () => setOpen(!context.store.get().open),
      };
    },
    slots: (slot) => ({ trigger: slot({}), content: slot({}), title: slot({}), description: slot({}) }),
    agent: { actions: ['setOpen'] },
  });

// The agent opens popups on purpose, as ui-sdk's own: none opens by itself to reach a field.
const agentPopover = openable('popover');
const agentDialog = openable('dialog');
const agentDrawer = openable('drawer');
const agentAlertDialog = openable('alert-dialog');
const agentMenu = openable('menu');
const agentContextMenu = openable('context-menu');

export {
  agentAccordion,
  agentAlertDialog,
  agentButton,
  agentCheckbox,
  agentCombobox,
  agentContextMenu,
  agentCalendar,
  agentDateInput,
  agentDatePicker,
  agentDialog,
  agentDrawer,
  agentField,
  agentInput,
  agentLink,
  agentMenu,
  agentNumberInput,
  agentPopover,
  agentRadio,
  agentSegmentedControl,
  agentSegmentedRadio,
  agentSelect,
  agentSlider,
  agentSwitch,
  agentTabs,
  agentTextarea,
  agentToggle,
  agentToggleGroup,
};
export type { PickDetails };
