'use client';

import { Toggle } from '@base-ui/react/toggle';
import * as React from 'react';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import {
  AgentPart,
  mergeRefs,
  useAgentPressed,
  useRegisterAgentItem,
  type RegisterItem,
} from '../../helpers/agent/agent-shadow';
import { agentToggle } from '../../helpers/agent/kinds';
import { baseButtonPropDefs, useBaseButtonStyles } from '../base-button';

// A toggle in a group is one of the group's items, not a component of its own.
const ToggleGroupAgentContext = React.createContext<RegisterItem | undefined>(undefined);

type BaseToggleOwnProps = GetPropDefTypes<typeof baseButtonPropDefs>;
type BaseToggleProps = Omit<PropsWithoutColor<typeof Toggle>, 'className' | 'type' | 'form'> &
  BaseToggleOwnProps & {
    className?: string;
  };
type PressedChangeDetails = Parameters<NonNullable<BaseToggleProps['onPressedChange']>>[1];

const BaseToggle = (props: BaseToggleProps) => {
  const {
    className,
    size,
    variant,
    shape,
    color,
    highContrast,
    pressed: pressedProp,
    defaultPressed,
    onPressedChange,
    ...toggleProps
  } = props;
  const { accentColor, className: toggleClassName } = useBaseButtonStyles({
    className,
    size,
    variant,
    shape,
    color,
    highContrast,
  });
  const registerInGroup = React.useContext(ToggleGroupAgentContext);
  const itemRef = useRegisterAgentItem(registerInGroup, toggleProps.value, toggleProps.children);
  const agent = useAgentPressed<PressedChangeDetails>(agentToggle, {
    pressed: pressedProp,
    defaultPressed,
    onPressedChange,
  });

  if (registerInGroup) {
    return (
      <Toggle
        data-accent-color={accentColor}
        {...toggleProps}
        pressed={pressedProp}
        defaultPressed={defaultPressed}
        onPressedChange={onPressedChange}
        ref={mergeRefs(itemRef as React.Ref<HTMLButtonElement>, toggleProps.ref)}
        className={toggleClassName}
      />
    );
  }

  return (
    <AgentPart handle={agent.handle} slot="root">
      {(agentRef) => (
        <Toggle
          data-accent-color={accentColor}
          {...toggleProps}
          pressed={agent.pressed}
          defaultPressed={agent.defaultPressed}
          onPressedChange={agent.onPressedChange}
          ref={mergeRefs(agentRef as React.Ref<HTMLButtonElement>, toggleProps.ref)}
          className={toggleClassName}
        />
      )}
    </AgentPart>
  );
};
BaseToggle.displayName = 'BaseToggle';

export { BaseToggle, ToggleGroupAgentContext };
export type { BaseToggleProps };
