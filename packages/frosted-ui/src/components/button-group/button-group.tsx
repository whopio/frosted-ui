'use client';

import classNames from 'classnames';
import * as React from 'react';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { ButtonGroupContext, useButtonGroupContextValue } from './button-group-context';
import { buttonGroupPropDefs } from './button-group.props';

type ButtonGroupOwnProps = GetPropDefTypes<typeof buttonGroupPropDefs>;

/**
 * Renders with `role="group"`. Give it an accessible name with `aria-label`, or with `aria-labelledby`
 * pointing at a visible label, so screen readers announce what the group is for.
 */
interface ButtonGroupProps extends PropsWithoutColor<'div'>, ButtonGroupOwnProps {}

const ButtonGroup = (props: ButtonGroupProps) => {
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
      <div
        role="group"
        aria-orientation={orientation}
        data-orientation={orientation}
        {...groupProps}
        className={classNames('fui-ButtonGroup', className)}
      />
    </ButtonGroupContext.Provider>
  );
};
ButtonGroup.displayName = 'ButtonGroup';

export { ButtonGroup };
export type { ButtonGroupProps };
