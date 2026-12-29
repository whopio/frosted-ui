import { createChange, definePrimitive, type ChangeDetails, type Part } from '@ui-sdk/core';
import { flushSync } from 'react-dom';

import type { AgentDataItem } from './items';

// The agent names values with strings, so other values travel as JSON. Matches `agentKey` in
// agent-shadow, which this file can't import without pulling React into ui-sdk's side.
const keyOf = (value: unknown): string =>
  value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value);

const isDisabled = (el: Element) => el.matches(':disabled, [aria-disabled="true"], [data-disabled]');

// What base-ui says about a control, read from the attributes it renders.
const flagsOf = (el: Element | undefined) => ({
  disabled: !!el && isDisabled(el),
  readOnly: !!el?.matches('[readonly], [aria-readonly="true"], [data-readonly]'),
  required: el?.matches('[required], [aria-required="true"], [data-required]') || undefined,
});

type Flags = ReturnType<typeof flagsOf>;
const noFlags: Flags = { disabled: false, readOnly: false, required: undefined };

type Reads = { internal: { read: () => object } };

// Base-ui owns the state of what a person clicks, and the agent reads it back from the page:
// whatever base-ui, a parent's controlled value or a canceled change decides is what the agent
// sees.
const readPage = (part: Part<object, Reads>) => part.store.set(part.api.internal.read());

const watchRoot = {
  bind: (el: HTMLElement, part: Part<object, Reads>) => {
    readPage(part);
    const observer = new MutationObserver(() => readPage(part));
    observer.observe(el, { attributes: true, childList: true, subtree: true });
    return () => observer.disconnect();
  },
};

const watchItem = {
  bind: (_el: HTMLElement, part: Part<object, Reads>) => {
    readPage(part);
    return () => queueMicrotask(() => readPage(part));
  },
};

// The agent acts on these controls the way a person does, so base-ui runs its own checks. Each
// click renders before the next, or base-ui would build the next change on the old value.
function press(el: HTMLElement | undefined, name: string) {
  if (!el) throw new Error(`${name} isn't on the page.`);
  if (isDisabled(el)) throw new Error(`${name} is disabled.`);
  flushSync(() => el.click());
}

type ItemContext = { parts(): Iterable<Part>; element(slot: string, key?: string): HTMLElement | undefined };

type PageItem = { key: string; value: unknown; control: HTMLElement };

// `control` finds the element that takes the click inside an item, like the radio inside its label.
function pageItems(context: ItemContext, control: (el: HTMLElement) => HTMLElement | null): PageItem[] {
  const items: PageItem[] = [];
  for (const part of context.parts()) {
    const el = part.slot === 'item' ? part.el : undefined;
    const target = el?.isConnected ? control(el) : null;
    if (target) items.push({ key: part.key, value: (part.props as { value?: unknown })?.value, control: target });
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
    }),
    api: (context) => {
      const control = () => context.element('root');
      const read = () => ({ checked: readChecked(control()), ...flagsOf(control()) });
      return {
        setChecked: (checked: boolean) => {
          if (readChecked(control()) !== checked) press(control(), name);
          context.store.set(read());
        },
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
  state: (options: { pressed?: boolean }) => ({ pressed: !!options.pressed, ...noFlags }),
  api: (context) => {
    const control = () => context.element('root');
    const pressed = () => control()?.getAttribute('aria-pressed') === 'true';
    const read = () => ({ pressed: pressed(), ...flagsOf(control()) });
    return {
      setPressed: (next: boolean) => {
        if (pressed() !== next) press(control(), 'toggle');
        context.store.set(read());
      },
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
};

// One value out of the items a group renders, like radios or tabs.
const choice = (name: string, { control = self, selected, reveals = false }: ChoiceConfig) =>
  definePrimitive({
    name,
    options: { value: 'value' },
    controlled: ['value'],
    state: (options: { value?: unknown }) => ({
      value: options.value == null ? null : keyOf(options.value),
      ...noFlags,
    }),
    api: (context) => {
      const items = () => pageItems(context, control);
      const read = () => ({
        value: items().find((item) => selected(item.control))?.key ?? null,
        ...flagsOf(context.element('root')),
      });
      return {
        setValue: (value: unknown) => {
          const item = itemOf(items(), value);
          if (!selected(item.control)) press(item.control, name);
          context.store.set(read());
        },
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
const agentTabs = choice('tabs', { selected: byAttribute('aria-selected'), reveals: true });
const agentSegmentedControl = choice('segmented-control', { selected: byAttribute('aria-selected') });
const agentSegmentedRadio = choice('segmented-control', { control: radioControl, selected: ariaChecked });

type ManyOptions = { value?: unknown; multiple?: boolean };

// Any number of values out of the items a group renders, like accordion sections.
const many = (name: string, actions: string[], selected: (control: HTMLElement) => boolean, reveals: boolean) =>
  definePrimitive({
    name,
    options: { value: 'value', multiple: 'boolean' },
    controlled: ['value'],
    state: (options: ManyOptions) => ({ value: [] as string[], multiple: !!options.multiple, ...noFlags }),
    sync: (options: ManyOptions) => ({ multiple: !!options.multiple }),
    api: (context) => {
      const items = () => pageItems(context, self);
      const read = () => ({
        value: items()
          .filter((item) => selected(item.control))
          .map((item) => item.key),
        ...flagsOf(context.element('root')),
      });
      // Each action reports what it did before the page's observer would.
      const acting =
        <A extends unknown[]>(fn: (...args: A) => void) =>
        (...args: A) => {
          fn(...args);
          context.store.set(read());
        };
      const set = (item: PageItem, on: boolean) => {
        if (selected(item.control) !== on) press(item.control, name);
      };
      const setValue = (value: unknown) => {
        const all = items();
        const list = Array.isArray(value) ? value : value == null ? [] : [value];
        const wanted = new Set(list.map((one) => itemOf(all, one).key));
        // A single-value group lets go of the old item when the new one opens.
        const single = !context.options().multiple && wanted.size > 0;
        all.forEach((item) => (wanted.has(item.key) || !single) && set(item, wanted.has(item.key)));
      };
      return {
        setValue: acting(setValue),
        open: acting((value: unknown) => set(itemOf(items(), value), true)),
        close: acting((value: unknown) => set(itemOf(items(), value), false)),
        toggle: acting((value: unknown) => {
          const item = itemOf(items(), value);
          set(item, !selected(item.control));
        }),
        openAll: acting(() => setValue(items().map((item) => item.key))),
        closeAll: acting(() => setValue([])),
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
const agentToggleGroup = many('toggle-group', ['setValue', 'toggle'], byAttribute('aria-pressed'), false);

// Text inputs stay uncontrolled, as react-hook-form's `register` expects. The agent writes
// the DOM value and fires `input`, so React's `onChange` runs as if a person typed.
function typeInto(el: HTMLElement | undefined, value: string) {
  const input = el as HTMLInputElement | HTMLTextAreaElement | undefined;
  if (!input) return;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const watchTyping = (key: string) => ({
  bind: (el: HTMLElement, part: Part) => {
    const input = el as HTMLInputElement;
    const read = () => part.store.set({ [key]: input.value });
    read();
    input.addEventListener('input', read);
    return () => input.removeEventListener('input', read);
  },
});

type TypeableOptions = { items?: AgentDataItem[] };

// `items` are suggestions, like an autocomplete's: the agent may type any text.
const typeable = (name: string) =>
  definePrimitive({
    name,
    options: { items: 'value' },
    state: (options: TypeableOptions) => ({ value: '', items: options.items }),
    sync: (options: TypeableOptions) => ({ items: options.items }),
    api: (context) => {
      const setValue = (value: string) => typeInto(context.element('root'), value);
      return { setValue, clear: () => setValue('') };
    },
    slots: (slot) => ({ root: slot(watchTyping('value')) }),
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
  onValueChange?: (value: string | string[] | null, details: PickDetails) => void;
  onOpenChange?: (open: boolean, details: ChangeDetails) => void;
};

// A value picked from a list in a popup, like a select or a combobox. Items come from `items`,
// or from the options the popup renders while it's open: the bridge opens it to read them, and
// to see which are disabled.
const listbox = (name: string, { searchable = false } = {}) =>
  definePrimitive({
    name,
    options: {
      value: 'value',
      items: 'value',
      multiple: 'boolean',
      open: 'boolean',
      onValueChange: 'callback',
      onOpenChange: 'callback',
    },
    controlled: ['value', 'open'],
    state: (options: ListboxOptions) => ({
      value: options.value ?? (options.multiple ? [] : null),
      items: options.items,
      multiple: !!options.multiple,
      open: options.open ?? false,
      ...(searchable ? { query: '' } : {}),
    }),
    sync: (options: ListboxOptions) => ({
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.open === undefined ? {} : { open: options.open }),
      items: options.items,
      multiple: !!options.multiple,
    }),
    api: (context) => {
      const change = createChange(context);
      const known = (): Array<{ key: string; value: unknown }> => [
        ...(context.options().items ?? []).map((item) => ({ key: item.value, value: item.raw })),
        ...[...context.parts()]
          .filter((part) => part.slot === 'item')
          .map((part) => ({ key: part.key, value: (part.props as { value?: unknown })?.value })),
      ];
      const setOpen = (open: boolean) => change('open', open, { reason: 'imperative' });
      const isOpen = () => !!context.store.get().open;
      // Options without `items`, like search results, exist only while the popup renders them.
      const withOptions = <T>(read: () => T) => {
        if (isOpen()) return read();
        flushSync(() => setOpen(true));
        try {
          return read();
        } finally {
          flushSync(() => setOpen(false));
        }
      };
      const resolve = (value: unknown, items: Array<{ key: string; value: unknown }>) => {
        const item = items.find((one) => one.key === keyOf(value) || Object.is(one.value, value));
        if (!item) throw new Error(`No item ${JSON.stringify(value)} in ${name}.`);
        return item;
      };
      const setValue = (value: unknown) => {
        const list = Array.isArray(value) ? value : value == null ? [] : [value];
        let items = known();
        const missing = list.some(
          (one) => !items.some((item) => item.key === keyOf(one) || Object.is(item.value, one)),
        );
        if (missing) items = withOptions(known);
        const picked = list.map((one) => resolve(one, items));
        const multiple = context.options().multiple;
        const next = multiple ? picked.map((item) => item.key) : (picked[0]?.key ?? null);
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
        typeInto(context.element('root'), query);
        if (!isOpen()) flushSync(() => setOpen(true));
      };
      return {
        setValue,
        clear: () => setValue(null),
        setOpen,
        ...(searchable ? { setQuery } : {}),
        internal: { keyOf },
      };
    },
    slots: (slot) => ({
      root: slot(searchable ? watchTyping('query') : {}),
      item: slot({}),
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

const toNumber = (value: unknown) => (value === null || value === '' ? null : Number(value));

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
    onValueChange?: (value: number | null, details: ChangeDetails) => void;
  };

const agentNumberInput = definePrimitive({
  name: 'number-input',
  options: {
    value: 'value',
    min: 'value',
    max: 'value',
    step: 'value',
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
  }),
  sync: (options: NumberOptions) => ({
    ...(options.value === undefined ? {} : { value: options.value }),
    min: options.min,
    max: options.max,
    step: options.step,
  }),
  api: (context) => {
    const change = createChange(context);
    const setValue = (value: number | string | null) => {
      const number = toNumber(value);
      if (number !== null && Number.isNaN(number)) return;
      change('value', number === null ? null : clamp(number, context.options()), { reason: 'imperative' });
    };
    const by = (direction: 1 | -1) => () => {
      const { step = 1 } = context.options();
      setValue(((context.store.get().value as number | null) ?? 0) + direction * step);
    };
    return { setValue, increment: by(1), decrement: by(-1) };
  },
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['setValue', 'increment', 'decrement'] },
});

type SliderOptions = RangeOptions &
  CommitOptions & {
    value?: number | number[];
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
        const { min = 0, max = 100, step = 1 } = context.options();
        const one = (part: number | string) => clamp(snap(Number(part), { min, step }), { min, max });
        const next = Array.isArray(value) ? value.map(one).sort((a, b) => a - b) : one(value);
        if ([next].flat().some(Number.isNaN)) return;
        change('value', next, { reason: 'imperative' });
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
  onValueChange?: (value: string | [string, string] | null, details: ChangeDetails) => void;
};

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

// A date as an ISO string, like "2030-03-12", or a range as [start, end].
const date = (name: string) =>
  definePrimitive({
    name,
    options: {
      value: 'value',
      range: 'boolean',
      min: 'string',
      max: 'string',
      disabled: 'boolean',
      readOnly: 'boolean',
      onValueChange: 'callback',
    },
    controlled: ['value'],
    state: (options: DateOptions) => ({
      value: options.value ?? null,
      mode: options.range ? 'range' : 'single',
      min: options.min,
      max: options.max,
      disabled: !!options.disabled,
      readOnly: !!options.readOnly,
    }),
    sync: (options: DateOptions) => ({
      ...(options.value === undefined ? {} : { value: options.value }),
      mode: options.range ? 'range' : 'single',
      min: options.min,
      max: options.max,
      disabled: !!options.disabled,
      readOnly: !!options.readOnly,
    }),
    api: (context) => {
      const change = createChange(context);
      const check = (value: string) => {
        const { min, max } = context.options();
        if (typeof value !== 'string' || !isoDate.test(value)) {
          throw new Error(`${name} takes a date like "2030-03-12", not ${JSON.stringify(value)}.`);
        }
        if ((min && value < min) || (max && value > max)) {
          throw new Error(`${value} is outside ${name}'s dates, ${min ?? 'any'} to ${max ?? 'any'}.`);
        }
        return value;
      };
      const setValue = (value: string | [string, string] | null) => {
        const { disabled, readOnly } = context.options();
        if (disabled || readOnly) throw new Error(`${name} is ${disabled ? 'disabled' : 'read-only'}.`);
        if (value === null) return change('value', null, { reason: 'imperative' });
        if (!context.options().range) {
          if (Array.isArray(value)) throw new Error(`${name} takes one date, not a range.`);
          return change('value', check(value), { reason: 'imperative' });
        }
        if (!Array.isArray(value) || value.length !== 2) {
          throw new Error(`${name} takes a range as [start, end], not ${JSON.stringify(value)}.`);
        }
        const range: [string, string] = [check(value[0]), check(value[1])];
        if (range[0] > range[1]) throw new Error(`${name}'s range starts after it ends.`);
        return change('value', range, { reason: 'imperative' });
      };
      return { setValue, clear: () => setValue(null) };
    },
    slots: (slot) => ({ root: slot({}) }),
    agent: { actions: ['setValue', 'clear'], items: () => [] },
  });

const agentDatePicker = date('date-picker');
const agentDateInput = date('date-input');

type ButtonOptions = { pending?: boolean };

// The bridge waits while a button's action is pending, and refuses to press it again.
const agentButton = definePrimitive({
  name: 'button',
  options: { pending: 'boolean' },
  state: (options: ButtonOptions) => ({ pending: !!options.pending }),
  sync: (options: ButtonOptions) => ({ pending: !!options.pending }),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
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

// `reveals` lets the agent open the popup by itself to reach a field inside.
const openable = (name: string, reveals = false) =>
  definePrimitive({
    name,
    options: { open: 'boolean', onOpenChange: 'callback' },
    controlled: ['open'],
    state: (options: OpenOptions) => ({ open: options.open ?? false }),
    sync: (options: OpenOptions) => (options.open === undefined ? {} : { open: options.open }),
    api: (context) => {
      const change = createChange(context);
      return {
        setOpen: (open: boolean) => change('open', open, { reason: 'imperative' }),
      };
    },
    slots: (slot) => ({ trigger: slot({}), content: slot({}), title: slot({}), description: slot({}) }),
    agent: { actions: ['setOpen'], reveals },
  });

// Filters often sit in a popover, so the agent may open one to find a field inside. Dialogs
// and drawers it opens on purpose, as ui-sdk's do: opening one starts a task.
const agentPopover = openable('popover', true);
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
  agentDateInput,
  agentDatePicker,
  agentDialog,
  agentDrawer,
  agentField,
  agentInput,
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
