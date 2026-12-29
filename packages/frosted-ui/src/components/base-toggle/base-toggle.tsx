'use client';

import { Toggle } from '@base-ui/react/toggle';
import * as React from 'react';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { AgentItem, AgentShadow, mergeRefs, useAgentScope, type AgentRef } from '../../helpers/agent/agent-shadow';
import { agentToggle, agentToggleGroup } from '../../helpers/agent/kinds';
import { baseButtonPropDefs, useBaseButtonStyles } from '../base-button';

type BaseToggleOwnProps = GetPropDefTypes<typeof baseButtonPropDefs>;
type BaseToggleProps = Omit<PropsWithoutColor<typeof Toggle>, 'className' | 'type' | 'form'> &
  BaseToggleOwnProps & {
    className?: string;
  };

const BaseToggle = (props: BaseToggleProps) => {
  const { className, size, variant, shape, color, highContrast, ...toggleProps } = props;
  const { accentColor, className: toggleClassName } = useBaseButtonStyles({
    className,
    size,
    variant,
    shape,
    color,
    highContrast,
  });

  const render = (agentRef: AgentRef | undefined) => (
    <Toggle
      data-accent-color={accentColor}
      {...toggleProps}
      ref={mergeRefs(agentRef, toggleProps.ref)}
      className={toggleClassName}
    />
  );

  // A toggle in a group is one of the group's items, not a component of its own.
  return useAgentScope(agentToggleGroup) ? (
    <ToggleGroupAgentItem value={toggleProps.value} disabled={toggleProps.disabled}>
      {render}
    </ToggleGroupAgentItem>
  ) : (
    <AgentShadow primitive={agentToggle}>{render}</AgentShadow>
  );
};
BaseToggle.displayName = 'BaseToggle';

// base-ui gives a toggle without a `value` an id of its own, which it keeps to itself. The agent
// needs a key too, and reads whether it's pressed from the page, so any id that is unique works.
function ToggleGroupAgentItem({
  value,
  disabled,
  children,
}: {
  value: string | undefined;
  disabled: boolean | undefined;
  children: (agentRef: AgentRef | undefined) => React.ReactElement;
}) {
  const fallbackValue = React.useId();
  return (
    <AgentItem group={agentToggleGroup} value={value || fallbackValue} disabled={disabled}>
      {children}
    </AgentItem>
  );
}

export { BaseToggle };
export type { BaseToggleProps };
