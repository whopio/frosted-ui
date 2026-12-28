'use client';

import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import classNames from 'classnames';
import * as React from 'react';

import type { GetPropDefTypes } from '../../helpers';
import { AgentPart, mergeRefs, useAgentMany } from '../../helpers/agent/agent-shadow';
import { agentToggleGroup } from '../../helpers/agent/kinds';
import { ToggleGroupAgentContext } from '../base-toggle/base-toggle';
import { ButtonGroupContext, useButtonGroupContextValue } from '../button-group/button-group-context';
import { buttonGroupPropDefs } from '../button-group/button-group.props';

type ToggleGroupOwnProps = GetPropDefTypes<typeof buttonGroupPropDefs>;

/**
 * A `ButtonGroup` whose `Toggle` and `IconToggle` children share one `value`, with arrow-key navigation between them.
 * Each toggle needs a `value`. Give the group an accessible name with `aria-label` or `aria-labelledby`.
 */
type ToggleGroupProps<Value extends string = string> = Omit<
  BaseToggleGroup.Props<Value>,
  'className' | 'orientation' | 'color'
> &
  React.RefAttributes<HTMLDivElement> &
  ToggleGroupOwnProps & {
    className?: string;
  };

function ToggleGroup<Value extends string = string>(props: ToggleGroupProps<Value>) {
  const {
    className,
    orientation = buttonGroupPropDefs.orientation.default,
    size,
    variant,
    shape,
    color,
    highContrast,
    value: valueProp,
    defaultValue,
    onValueChange,
    ...groupProps
  } = props;
  const contextValue = useButtonGroupContextValue({ size, variant, shape, color, highContrast });
  const agent = useAgentMany<Value, BaseToggleGroup.ChangeEventDetails>(
    agentToggleGroup,
    { value: valueProp as Value[] | undefined, defaultValue: defaultValue as Value[] | undefined, onValueChange },
    !!groupProps.multiple,
  );

  return (
    <ButtonGroupContext.Provider value={contextValue}>
      <ToggleGroupAgentContext.Provider value={agent.register}>
        <AgentPart handle={agent.handle} slot="root">
          {(agentRef) => (
            <BaseToggleGroup
              orientation={orientation}
              {...groupProps}
              ref={mergeRefs(agentRef as React.Ref<HTMLDivElement>, groupProps.ref)}
              value={agent.value}
              defaultValue={agent.defaultValue}
              onValueChange={agent.onValueChange}
              className={classNames('fui-ButtonGroup', 'fui-ToggleGroup', className)}
            />
          )}
        </AgentPart>
      </ToggleGroupAgentContext.Provider>
    </ButtonGroupContext.Provider>
  );
}
ToggleGroup.displayName = 'ToggleGroup';

export { ToggleGroup };
export type { ToggleGroupProps };
