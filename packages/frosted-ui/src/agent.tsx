'use client';

import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import * as React from 'react';

import { AgentAdapterContext, type AgentAdapter, type AgentHandle } from './helpers/agent/agent-shadow';
import type { AgentKind } from './helpers/agent/kinds';
import * as primitives from './helpers/agent/primitives';

type AnyPrimitive = Parameters<typeof usePrimitive>[0];

const byKind: Record<AgentKind, AnyPrimitive> = {
  accordion: primitives.agentAccordion,
  'alert-dialog': primitives.agentAlertDialog,
  button: primitives.agentButton,
  checkbox: primitives.agentCheckbox,
  combobox: primitives.agentCombobox,
  'context-menu': primitives.agentContextMenu,
  dialog: primitives.agentDialog,
  drawer: primitives.agentDrawer,
  input: primitives.agentInput,
  menu: primitives.agentMenu,
  'number-input': primitives.agentNumberInput,
  popover: primitives.agentPopover,
  radio: primitives.agentRadio,
  'segmented-control': primitives.agentSegmentedControl,
  select: primitives.agentSelect,
  slider: primitives.agentSlider,
  switch: primitives.agentSwitch,
  tabs: primitives.agentTabs,
  textarea: primitives.agentTextarea,
  toggle: primitives.agentToggle,
  'toggle-group': primitives.agentToggleGroup,
};

const adapter: AgentAdapter = {
  useHandle: (kind, options) => usePrimitive(byKind[kind], options as never) as unknown as AgentHandle,
  usePart: (handle, slot, render) =>
    usePart(
      handle as never,
      slot as never,
      {} as never,
      {
        render: (props: { ref?: React.Ref<HTMLElement> }) => render(props.ref),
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
