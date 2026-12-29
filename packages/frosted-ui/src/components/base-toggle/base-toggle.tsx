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
    <AgentItem group={agentToggleGroup} value={toggleProps.value} disabled={toggleProps.disabled}>
      {render}
    </AgentItem>
  ) : (
    <AgentShadow primitive={agentToggle}>{render}</AgentShadow>
  );
};
BaseToggle.displayName = 'BaseToggle';

export { BaseToggle };
export type { BaseToggleProps };
