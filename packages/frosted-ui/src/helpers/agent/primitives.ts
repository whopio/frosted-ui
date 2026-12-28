import { createChange, definePrimitive, type ChangeDetails } from '@ui-sdk/core';

type CheckedOptions = {
  checked?: boolean;
  onCheckedChange?: (checked: boolean, details: ChangeDetails) => void;
};

const checkable = (name: string) =>
  definePrimitive({
    name,
    options: { checked: 'boolean', onCheckedChange: 'callback' },
    controlled: ['checked'],
    state: (options: CheckedOptions) => ({ checked: options.checked ?? false }),
    sync: (options) => (options.checked === undefined ? {} : { checked: options.checked }),
    api: (context) => {
      const change = createChange(context);
      return {
        setChecked: (checked: boolean) => change('checked', checked, { reason: 'imperative' }),
      };
    },
    slots: (slot) => ({ root: slot({}) }),
    agent: { actions: ['setChecked'] },
  });

const agentCheckbox = checkable('checkbox');
const agentSwitch = checkable('switch');

type PressedOptions = {
  pressed?: boolean;
  onPressedChange?: (pressed: boolean, details: ChangeDetails) => void;
};

const agentToggle = definePrimitive({
  name: 'toggle',
  options: { pressed: 'boolean', onPressedChange: 'callback' },
  controlled: ['pressed'],
  state: (options: PressedOptions) => ({ pressed: options.pressed ?? false }),
  sync: (options) => (options.pressed === undefined ? {} : { pressed: options.pressed }),
  api: (context) => {
    const change = createChange(context);
    return {
      setPressed: (pressed: boolean) => change('pressed', pressed, { reason: 'imperative' }),
    };
  },
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['setPressed'] },
});

// Text inputs stay uncontrolled, as react-hook-form's `register` expects. The agent writes
// the DOM value and fires `input`, so React's `onChange` runs as if a person typed.
const typeable = (name: string) =>
  definePrimitive({
    name,
    state: () => ({ value: '' }),
    api: (context) => {
      const change = createChange(context);
      const setValue = (value: string) => {
        const el = context.element('root') as HTMLInputElement | HTMLTextAreaElement | undefined;
        if (!el) return;
        change('value', value, { reason: 'imperative' });
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
        setter?.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      return { setValue, clear: () => setValue('') };
    },
    slots: (slot) => ({
      root: slot({
        bind: (el, part) => {
          const input = el as HTMLInputElement;
          const read = () => part.store.set({ value: input.value });
          read();
          input.addEventListener('input', read);
          return () => input.removeEventListener('input', read);
        },
      }),
    }),
    agent: { actions: ['setValue', 'clear'] },
  });

const agentInput = typeable('input');
const agentTextarea = typeable('textarea');

type AgentItem = { value: string; label: string };
type ChoiceOptions = {
  value?: string | null;
  items?: AgentItem[];
  onValueChange?: (value: string | null, details: ChangeDetails) => void;
};

// One value out of a known list. `reveals` lets the agent open each closed tab by itself to
// find what's inside.
const choice = (name: string, { reveals = false, clearable = false } = {}) =>
  definePrimitive({
    name,
    options: { value: 'value', items: 'value', onValueChange: 'callback' },
    controlled: ['value'],
    state: (options: ChoiceOptions) => ({ value: options.value ?? null }),
    sync: (options) => (options.value === undefined ? {} : { value: options.value }),
    api: (context) => {
      const change = createChange(context);
      const setValue = (value: string | null) => change('value', value, { reason: 'imperative' });
      return {
        setValue,
        clear: () => setValue(null),
        items: () => context.options().items ?? [],
      };
    },
    slots: (slot) => ({ root: slot({}) }),
    agent: {
      actions: clearable ? ['setValue', 'clear'] : ['setValue'],
      closed: true,
      reveals,
      items: (api) => api.items(),
    },
  });

const agentSelect = choice('select', { clearable: true });
const agentCombobox = choice('combobox', { clearable: true });
const agentTabs = choice('tabs', { reveals: true });
const agentRadio = choice('radio');
const agentSegmentedControl = choice('segmented-control');

type ManyOptions = {
  value?: string[];
  multiple?: boolean;
  items?: AgentItem[];
  onValueChange?: (value: string[], details: ChangeDetails) => void;
};

const many = <A extends string>(name: string, actions: A[], reveals: boolean) =>
  definePrimitive({
    name,
    options: { value: 'value', multiple: 'boolean', items: 'value', onValueChange: 'callback' },
    controlled: ['value'],
    state: (options: ManyOptions) => ({ value: options.value ?? [], multiple: options.multiple ?? false }),
    sync: (options) => ({
      ...(options.value === undefined ? {} : { value: options.value }),
      multiple: options.multiple ?? false,
    }),
    api: (context) => {
      const change = createChange(context);
      const multiple = () => !!context.options().multiple;
      const current = () => (context.store.get().value as string[]) ?? [];
      const setValue = (value: string[]) =>
        change('value', multiple() ? value : value.slice(0, 1), { reason: 'imperative' });
      const open = (key: string) => setValue(multiple() ? [...current().filter((one) => one !== key), key] : [key]);
      const close = (key: string) => setValue(current().filter((one) => one !== key));
      return {
        setValue,
        open,
        close,
        toggle: (key: string) => (current().includes(key) ? close(key) : open(key)),
        items: () => context.options().items ?? [],
      };
    },
    slots: (slot) => ({ root: slot({}) }),
    agent: { actions: actions as string[], closed: true, reveals, items: (api) => api.items() },
  });

const agentAccordion = many('accordion', ['setValue', 'open', 'close'], true);
const agentToggleGroup = many('toggle-group', ['setValue', 'toggle'], false);

type RangeOptions = {
  min?: number;
  max?: number;
  step?: number;
};

const toNumber = (value: unknown) => (value === null || value === '' ? null : Number(value));

const fit = (value: number, { min = -Infinity, max = Infinity, step }: RangeOptions) => {
  const stepped = step ? Math.round(value / step) * step : value;
  return Math.min(max, Math.max(min, Number(stepped.toFixed(10))));
};

type NumberOptions = RangeOptions & {
  value?: number | null;
  onValueChange?: (value: number | null, details: ChangeDetails) => void;
};

const agentNumberInput = definePrimitive({
  name: 'number-input',
  options: { value: 'value', min: 'value', max: 'value', step: 'value', onValueChange: 'callback' },
  controlled: ['value'],
  state: (options: NumberOptions) => ({
    value: options.value ?? null,
    min: options.min,
    max: options.max,
    step: options.step,
  }),
  sync: (options) => ({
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
      change('value', number === null ? null : fit(number, { ...context.options(), step: undefined }), {
        reason: 'imperative',
      });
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

type SliderOptions = RangeOptions & {
  value?: number | number[];
  onValueChange?: (value: number | number[], details: ChangeDetails) => void;
};

const agentSlider = definePrimitive({
  name: 'slider',
  options: { value: 'value', min: 'value', max: 'value', step: 'value', onValueChange: 'callback' },
  controlled: ['value'],
  state: (options: SliderOptions) => ({
    value: options.value ?? 0,
    min: options.min ?? 0,
    max: options.max ?? 100,
    step: options.step ?? 1,
  }),
  sync: (options) => ({
    ...(options.value === undefined ? {} : { value: options.value }),
    min: options.min ?? 0,
    max: options.max ?? 100,
    step: options.step ?? 1,
  }),
  api: (context) => {
    const change = createChange(context);
    return {
      setValue: (value: number | string | Array<number | string>) => {
        const { min = 0, max = 100, step = 1 } = context.options();
        const one = (part: number | string) => fit(Number(part), { min, max, step });
        const next = Array.isArray(value) ? value.map(one).sort((a, b) => a - b) : one(value);
        if ([next].flat().some(Number.isNaN)) return;
        change('value', next, { reason: 'imperative' });
      },
    };
  },
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['setValue'] },
});

const agentButton = definePrimitive({
  name: 'button',
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: [] },
});

type OpenOptions = {
  open?: boolean;
  onOpenChange?: (open: boolean, details: ChangeDetails) => void;
};

const openable = (name: string, reveals = false) =>
  definePrimitive({
    name,
    options: { open: 'boolean', onOpenChange: 'callback' },
    controlled: ['open'],
    state: (options: OpenOptions) => ({ open: options.open ?? false }),
    sync: (options) => (options.open === undefined ? {} : { open: options.open }),
    api: (context) => {
      const change = createChange(context);
      return {
        setOpen: (open: boolean) => change('open', open, { reason: 'imperative' }),
      };
    },
    slots: (slot) => ({ trigger: slot({}), content: slot({}) }),
    agent: { actions: ['setOpen'], reveals },
  });

const agentDialog = openable('dialog');
const agentAlertDialog = openable('alert-dialog');
const agentDrawer = openable('drawer');
const agentMenu = openable('menu');
const agentContextMenu = openable('context-menu');
// Filters often sit in a popover, so the agent may open one to find a field inside.
const agentPopover = openable('popover', true);

export {
  agentAccordion,
  agentAlertDialog,
  agentButton,
  agentCheckbox,
  agentCombobox,
  agentContextMenu,
  agentDialog,
  agentDrawer,
  agentInput,
  agentMenu,
  agentNumberInput,
  agentPopover,
  agentRadio,
  agentSegmentedControl,
  agentSelect,
  agentSlider,
  agentSwitch,
  agentTabs,
  agentTextarea,
  agentToggle,
  agentToggleGroup,
};
export type { AgentItem };
