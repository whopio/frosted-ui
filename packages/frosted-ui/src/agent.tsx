'use client';

import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import * as React from 'react';

import { AgentAdapterContext, type AgentAdapter, type AgentHandle, type AgentRef } from './helpers/agent/agent-shadow';
import type { AgentKind } from './helpers/agent/kinds';
import * as primitives from './helpers/agent/primitives';

type AnyPrimitive = Parameters<typeof usePrimitive>[0];

const byKind: Record<AgentKind, AnyPrimitive> = {
  accordion: primitives.agentAccordion,
  'alert-dialog': primitives.agentAlertDialog,
  button: primitives.agentButton,
  calendar: primitives.agentCalendar,
  checkbox: primitives.agentCheckbox,
  combobox: primitives.agentCombobox,
  'context-menu': primitives.agentContextMenu,
  'date-input': primitives.agentDateInput,
  'date-picker': primitives.agentDatePicker,
  dialog: primitives.agentDialog,
  drawer: primitives.agentDrawer,
  field: primitives.agentField,
  input: primitives.agentInput,
  link: primitives.agentLink,
  menu: primitives.agentMenu,
  'number-input': primitives.agentNumberInput,
  popover: primitives.agentPopover,
  radio: primitives.agentRadio,
  'segmented-control': primitives.agentSegmentedControl,
  'segmented-radio': primitives.agentSegmentedRadio,
  select: primitives.agentSelect,
  slider: primitives.agentSlider,
  switch: primitives.agentSwitch,
  tabs: primitives.agentTabs,
  textarea: primitives.agentTextarea,
  toggle: primitives.agentToggle,
  'toggle-group': primitives.agentToggleGroup,
};

const objectRefs = new WeakMap<object, AgentRef>();

// Components take the agent's ref as a callback, which fits any element's ref.
function asCallback(ref: React.Ref<HTMLElement> | undefined): AgentRef | undefined {
  if (!ref || typeof ref === 'function') return ref ?? undefined;
  let callback = objectRefs.get(ref);
  if (!callback) {
    callback = (el) => {
      ref.current = el;
    };
    objectRefs.set(ref, callback);
  }
  return callback;
}

const adapter: AgentAdapter = {
  useHandle: (kind, options) => usePrimitive(byKind[kind], options as never) as unknown as AgentHandle,
  usePart: (handle, slot, props, render) =>
    usePart(
      handle as never,
      slot as never,
      props as never,
      {
        render: (partProps: { ref?: React.Ref<HTMLElement> }) => render(asCallback(partProps.ref)),
      } as never,
    ),
};

/**
 * Lets AI agents read and use the frosted-ui components inside it, through ui-sdk's agent
 * bridge (`createAgent` and `registerTools` from `@ui-sdk/react/agent`). Mount it once, above
 * everything an agent may use, and keep it mounted. Without it, components carry no agent code.
 */
function AgentProvider({ children }: { children: React.ReactNode }) {
  return <AgentAdapterContext.Provider value={adapter}>{children}</AgentAdapterContext.Provider>;
}
AgentProvider.displayName = 'AgentProvider';

export { AgentProvider };
