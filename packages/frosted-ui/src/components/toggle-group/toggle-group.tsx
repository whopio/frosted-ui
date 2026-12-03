'use client';

import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import classNames from 'classnames';
import * as React from 'react';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { ButtonGroupContext, useButtonGroupContextValue } from '../button-group/button-group-context';
import { buttonGroupPropDefs } from '../button-group/button-group.props';

type ToggleGroupOwnProps = GetPropDefTypes<typeof buttonGroupPropDefs>;

/**
 * A `ButtonGroup` whose `Toggle` and `IconToggle` children share one `value`, with arrow-key navigation between them.
 * Each toggle needs a `value`. Give the group an accessible name with `aria-label` or `aria-labelledby`.
 */
type ToggleGroupProps = Omit<PropsWithoutColor<typeof BaseToggleGroup>, 'className' | 'orientation'> &
  ToggleGroupOwnProps & {
    className?: string;
  };

const ToggleGroup = (props: ToggleGroupProps) => {
  const {
    className,
    orientation = buttonGroupPropDefs.orientation.default,
    size,
    variant,
    color,
    highContrast,
    ...groupProps
  } = props;
  const contextValue = useButtonGroupContextValue({ size, variant, color, highContrast });

  return (
    <ButtonGroupContext.Provider value={contextValue}>
      <BaseToggleGroup
        aria-orientation={orientation}
        orientation={orientation}
        {...groupProps}
        className={classNames('fui-ButtonGroup', 'fui-ToggleGroup', className)}
      />
    </ButtonGroupContext.Provider>
  );
};
ToggleGroup.displayName = 'ToggleGroup';

export { ToggleGroup };
export type { ToggleGroupProps };
