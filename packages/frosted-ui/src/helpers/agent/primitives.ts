import { createChange, definePrimitive, type ChangeDetails, type Part } from '@ui-sdk/core';
import { flushSync } from 'react-dom';

import { agentKey as keyOf, type AgentDataItem } from './items';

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

// Base-ui owns the state of what a person clicks, and the agent reads it back from the page:
// whatever base-ui, a parent's controlled value or a canceled change decides is what the agent
// sees.
const readPage = (part: Part<object, Reads>) => part.store.set(part.api.internal.read());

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

// The agent acts on these controls the way a person does, so base-ui runs its own checks. Each
// click renders before the next, or base-ui would build the next change on the old value.
// `what` names what is pressed, for the agent, like `checkbox` or `"Returns" in accordion`.
function press(el: HTMLElement | undefined, what: string) {
  const target = pressable(el, what);
  flushSync(() => target.click());
}

type ItemContext = { parts(): Iterable<Part>; element(slot: string, key?: string): HTMLElement | undefined };

type PageItem = { key: string; value: unknown; el: HTMLElement; control: HTMLElement };

// `control` finds the element that takes the click inside an item, like the radio inside its label.
function pageItems(context: ItemContext, control: (el: HTMLElement) => HTMLElement | null): PageItem[] {
  const items: PageItem[] = [];
  for (const part of context.parts()) {
    const el = part.slot === 'item' ? part.el : undefined;
    const target = el?.isConnected ? control(el) : null;
    if (el && target)
      items.push({ key: part.key, value: (part.props as { value?: unknown })?.value, el, control: target });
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
// `false` when nothing moved, which ui-sdk reports as a change that didn't take. Anything else
// moved somewhere the agent didn't ask for, and it has to hear where.
function outcome<T>(name: string, now: T, asked: T, before: T, same: (a: T, b: T) => boolean = Object.is) {
  if (same(now, asked)) return true;
  if (same(now, before)) return false;
  throw new Error(`${name} is ${JSON.stringify(now)} now, not ${JSON.stringify(asked)}.`);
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
        // A mixed box, like a "select all", can take two presses, as for a person: the first
        // checks everything, the second clears it. Pressing stops once a state comes round again.
        setChecked: (checked: boolean) => {
          const before = readChecked(control());
          const seen = new Set([before]);
          let now = before;
          while (now !== checked) {
            press(control(), name);
            now = readChecked(control());
            if (seen.has(now)) break;
            seen.add(now);
          }
          context.store.set(read());
          return outcome(name, now, checked, before);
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
        const before = pressed();
        if (before !== next) press(control(), 'toggle');
        context.store.set(read());
        return outcome('toggle', pressed(), next, before);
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
          const before = read().value;
          if (!selected(item.control)) press(item.control, itemName(item, name));
          const now = read();
          context.store.set(now);
          return outcome(name, now.value, item.key, before);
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
      const single = () => !context.options().multiple;
      const keyFor = (value: unknown) => itemOf(items(), value).key;
      const current = () => read().value;
      // Each action names the items that should end up selected, and presses the ones that
      // differ, as a person would. Nothing is pressed unless every press is allowed. A
      // single-value group lets go of the old item when the new one opens.
      const reach = (wanted: string[]) => {
        if (single() && wanted.length > 1) {
          throw new Error(`${name} takes one item at a time, not ${wanted.length}.`);
        }
        const before = current();
        const lets = single() && wanted.length > 0;
        const presses = items().filter((item) => {
          const wants = wanted.includes(item.key);
          return selected(item.control) !== wants && (wants || !lets);
        });
        presses.forEach((item) => pressable(item.control, itemName(item, name)));
        presses.forEach((item) => press(item.control, itemName(item, name)));
        // Reported before the page's observer would.
        const now = read();
        context.store.set(now);
        return outcome(name, now.value, wanted, before, sameKeys);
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
const agentToggleGroup = many('toggle-group', ['setValue', 'toggle'], byAttribute('aria-pressed'), false);

type TextControl = HTMLInputElement | HTMLTextAreaElement;

// Text inputs stay uncontrolled, as react-hook-form's `register` expects. The agent writes
// the DOM value and fires `input`, so React's `onChange` runs as if a person typed. React
// handles the event before this returns, and puts back a controlled value the app didn't take.
function typeInto(input: TextControl, value: string) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

// Calls `read` whenever the value an input shows may have changed. React writes a controlled
// value through the `value` property without an event: when the app sets it, and when it puts
// it back after an `input` the app didn't take. A form reset writes it with neither.
function watchValue(input: TextControl, read: () => void) {
  let watching = true;
  const notify = () => watching && read();
  const onReset = (event: Event) => event.target === input.form && queueMicrotask(notify);
  input.addEventListener('input', notify);
  input.ownerDocument.addEventListener('reset', onReset, true);
  // React keeps its own `value` property on the input to track it, so this one wraps that.
  const own = Object.getOwnPropertyDescriptor(input, 'value');
  const base = own ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value');
  const wrapper: PropertyDescriptor = {
    configurable: true,
    enumerable: base?.enumerable,
    get: () => base?.get?.call(input),
    set: (value: string) => {
      base?.set?.call(input, value);
      notify();
    },
  };
  if (base?.get && base.set) Object.defineProperty(input, 'value', wrapper);
  return () => {
    watching = false;
    input.removeEventListener('input', notify);
    input.ownerDocument.removeEventListener('reset', onReset, true);
    // A wrapper someone added since still calls this one, which then only passes through.
    if (Object.getOwnPropertyDescriptor(input, 'value')?.set !== wrapper.set) return;
    if (own) Object.defineProperty(input, 'value', own);
    else Reflect.deleteProperty(input, 'value');
  };
}

const watchTyping = (key: string) => ({
  bind: (el: HTMLElement, part: Part) => {
    const input = el as TextControl;
    const read = () => part.store.set({ [key]: input.value });
    read();
    return watchValue(input, read);
  },
});

type TypeableOptions = { items?: AgentDataItem[] };

// `items` are suggestions, like an autocomplete's: the agent may type any text. A read-only or
// disabled input refuses the agent, as ui-sdk checks `internal.control` for that.
const typeable = (name: string) =>
  definePrimitive({
    name,
    options: { items: 'value' },
    state: (options: TypeableOptions) => ({ value: '', items: options.items }),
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
        typeInto(input, value);
        // Checked here, as ui-sdk doesn't check secret fields, like a one-time code. Text the
        // page reshaped, like a code it uppercased, took, and the agent hears what it became.
        if (input.value === value) return undefined;
        if (input.value === before) throw new Error(`${name} didn't take the text: it still shows what it did.`);
        return `${name} shows ${JSON.stringify(input.value)}.`;
      };
      return { setValue, clear: () => setValue(''), internal: { control } };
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
  disabled?: boolean;
  readOnly?: boolean;
  onValueChange?: (value: string | string[] | null, details: PickDetails) => void;
  onOpenChange?: (open: boolean, details: ChangeDetails) => void;
};

// A value picked from a list in a popup, like a select or a combobox. Items come from `items`,
// or from the options the popup renders while it's open: the bridge opens it to read them, and
// to see which are disabled. ui-sdk lists a disabled or read-only one as disabled.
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
      onValueChange: 'callback',
      onOpenChange: 'callback',
    },
    controlled: ['value', 'open'],
    state: (options: ListboxOptions) => ({
      value: options.value ?? (options.multiple ? [] : null),
      items: options.items,
      multiple: !!options.multiple,
      open: options.open ?? false,
      disabled: !!options.disabled,
      readOnly: !!options.readOnly,
      ...(searchable ? { query: '' } : {}),
    }),
    sync: (options: ListboxOptions) => ({
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.open === undefined ? {} : { open: options.open }),
      items: options.items,
      multiple: !!options.multiple,
      disabled: !!options.disabled,
      readOnly: !!options.readOnly,
    }),
    api: (context) => {
      const refuseLocked = () => {
        const { disabled, readOnly } = context.options();
        if (disabled || readOnly) throw new Error(`${name} is ${disabled ? 'disabled' : 'read-only'}.`);
      };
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
        refuseLocked();
        const list = Array.isArray(value) ? value : value == null ? [] : [value];
        const multiple = context.options().multiple;
        if (!multiple && list.length > 1) throw new Error(`${name} takes one item, not ${list.length}.`);
        let items = known();
        const missing = list.some(
          (one) => !items.some((item) => item.key === keyOf(one) || Object.is(item.value, one)),
        );
        if (missing) items = withOptions(known);
        const picked = list.map((one) => resolve(one, items));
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
  // A read-only or disabled input refuses the agent, as ui-sdk checks `internal.control` for that.
  api: (context) => {
    const change = createChange(context);
    const setValue = (value: number | string | null) => {
      const number = toNumber(value);
      if (number !== null && Number.isNaN(number)) {
        throw new Error(`number-input takes a number, not ${JSON.stringify(value)}.`);
      }
      return change('value', number === null ? null : clamp(number, context.options()), { reason: 'imperative' });
    };
    // ui-sdk checks what a `set` took, but not a step, so the step says. A person's step button
    // stops at the bound, so the agent's does too.
    const by = (direction: 1 | -1) => () => {
      const { step = 1 } = context.options();
      const before = context.store.get().value as number | null;
      const asked = clamp((before ?? 0) + direction * step, context.options());
      if (asked === before) throw new Error(`number-input is at its ${direction > 0 ? 'max' : 'min'}, ${before}.`);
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
        const one = (part: number | string) => clamp(snap(Number(part), { min, step }), { min, max });
        const list = [value].flat().map(one);
        if (list.some(Number.isNaN)) {
          throw new Error(`slider takes a number for each thumb, not ${JSON.stringify(value)}.`);
        }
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
  isDateUnavailable?: (day: string) => boolean;
  allowsNonContiguousRanges?: boolean;
  onValueChange?: (value: string | [string, string] | null, details: ChangeDetails) => void;
};

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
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
      isDateUnavailable: 'action',
      allowsNonContiguousRanges: 'boolean',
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
