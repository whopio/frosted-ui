'use client';

import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import classNames from 'classnames';
import * as React from 'react';

import type { GetPropDefTypes } from '../../helpers';
import { AgentShadow, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentToggleGroup } from '../../helpers/agent/kinds';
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
    ...groupProps
  } = props;
  const contextValue = useButtonGroupContextValue({ size, variant, shape, color, highContrast });
  const multiple = !!groupProps.multiple;
  const agentOptions = React.useMemo(() => ({ multiple }), [multiple]);

  return (
    <ButtonGroupContext.Provider value={contextValue}>
      <AgentShadow primitive={agentToggleGroup} options={agentOptions}>
        {(agentRef) => (
          <BaseToggleGroup
            orientation={orientation}
            {...groupProps}
            ref={mergeRefs(agentRef, groupProps.ref)}
            className={classNames('fui-ButtonGroup', 'fui-ToggleGroup', className)}
          />
        )}
      </AgentShadow>
    </ButtonGroupContext.Provider>
  );
}
ToggleGroup.displayName = 'ToggleGroup';

export { ToggleGroup };
export type { ToggleGroupProps };
