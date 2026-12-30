'use client';

import { dispatch, type ChangeSource } from '@ui-sdk/core';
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

type PrimitiveHandle = ReturnType<typeof usePrimitive>;

const stableHandles = new WeakMap<object, AgentHandle>();

// ui-sdk hands back a new handle object whenever the options change what it would show, for its
// own parts to render that before the change lands. The instance behind it stays the same, and
// so does what it does. The parts here only bind elements, so one handle per instance serves
// them, and what keys on it, like a popup's triggers, doesn't churn as a popup opens and closes.
function stableHandle({ primitive, instance }: PrimitiveHandle): AgentHandle {
  let stable = stableHandles.get(instance);
  if (!stable) {
    const made = {
      primitive,
      instance,
      get api() {
        return instance.api;
      },
      get state() {
        return instance.get();
      },
    };
    stable = made as unknown as AgentHandle;
    stableHandles.set(instance, stable);
  }
  return stable;
}

let source: ChangeSource | undefined;
// Reports the source ui-sdk gives a change made now, as its own components read it.
const probe = {
  options: () => ({ onProbe: (_: unknown, details: { source: ChangeSource }) => (source = details.source) }),
};

const adapter: AgentAdapter = {
  byAgent: () => {
    dispatch(probe, 'onProbe', undefined, { reason: 'probe' });
    return source === 'agent';
  },
  useHandle: (kind, options) => stableHandle(usePrimitive(byKind[kind], options as never)),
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
