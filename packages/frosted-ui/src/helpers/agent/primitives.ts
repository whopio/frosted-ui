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

// Text inputs stay uncontrolled, as react-hook-form's `register` expects. The agent writes
// the DOM value and fires `input`, so React's `onChange` runs as if a person typed.
const agentInput = definePrimitive({
  name: 'input',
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

type AgentItem = { value: string; label: string };
type SelectOptions = {
  value?: string | null;
  items?: AgentItem[];
  onValueChange?: (value: string | null, details: ChangeDetails) => void;
};

const agentSelect = definePrimitive({
  name: 'select',
  options: { value: 'value', items: 'value', onValueChange: 'callback' },
  controlled: ['value'],
  state: (options: SelectOptions) => ({ value: options.value ?? null }),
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
  agent: { actions: ['setValue', 'clear'], closed: true, items: (api) => api.items() },
});

type TabsOptions = {
  value?: string | null;
  items?: AgentItem[];
  onValueChange?: (value: string | null, details: ChangeDetails) => void;
};

// `reveals` lets the agent open each closed tab or section by itself to find what's inside.
const agentTabs = definePrimitive({
  name: 'tabs',
  options: { value: 'value', items: 'value', onValueChange: 'callback' },
  controlled: ['value'],
  state: (options: TabsOptions) => ({ value: options.value ?? null }),
  sync: (options) => (options.value === undefined ? {} : { value: options.value }),
  api: (context) => {
    const change = createChange(context);
    return {
      setValue: (value: string | null) => change('value', value, { reason: 'imperative' }),
      items: () => context.options().items ?? [],
    };
  },
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['setValue'], closed: true, reveals: true, items: (api) => api.items() },
});

type AccordionOptions = {
  value?: string[];
  multiple?: boolean;
  items?: AgentItem[];
  onValueChange?: (value: string[], details: ChangeDetails) => void;
};

const agentAccordion = definePrimitive({
  name: 'accordion',
  options: { value: 'value', multiple: 'boolean', items: 'value', onValueChange: 'callback' },
  controlled: ['value'],
  state: (options: AccordionOptions) => ({ value: options.value ?? [] }),
  sync: (options) => (options.value === undefined ? {} : { value: options.value }),
  api: (context) => {
    const change = createChange(context);
    const setValue = (value: string[]) => change('value', value, { reason: 'imperative' });
    const current = () => (context.store.get().value as string[]) ?? [];
    return {
      setValue,
      open: (key: string) =>
        setValue(context.options().multiple ? [...current().filter((open) => open !== key), key] : [key]),
      close: (key: string) => setValue(current().filter((open) => open !== key)),
      items: () => context.options().items ?? [],
    };
  },
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['setValue', 'open', 'close'], closed: true, reveals: true, items: (api) => api.items() },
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
const agentMenu = openable('menu');
// Filters often sit in a popover, so the agent may open one to find a field inside.
const agentPopover = openable('popover', true);

export {
  agentAccordion,
  agentAlertDialog,
  agentButton,
  agentCheckbox,
  agentDialog,
  agentInput,
  agentMenu,
  agentPopover,
  agentSelect,
  agentSwitch,
  agentTabs,
};
export type { AgentItem };
