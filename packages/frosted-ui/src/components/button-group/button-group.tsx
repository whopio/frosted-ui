'use client';

import classNames from 'classnames';
import * as React from 'react';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { ButtonGroupContext, useButtonGroupContext } from './button-group-context';
import { buttonGroupRootPropDefs } from './button-group.props';

type ButtonGroupRootOwnProps = GetPropDefTypes<typeof buttonGroupRootPropDefs>;

/**
 * Renders with `role="group"`. Give it an accessible name with `aria-label`, or with `aria-labelledby`
 * pointing at a visible label, so screen readers announce what the group is for.
 */
interface ButtonGroupRootProps extends PropsWithoutColor<'div'>, ButtonGroupRootOwnProps {}

const ButtonGroupRoot = (props: ButtonGroupRootProps) => {
  const parentContext = useButtonGroupContext();
  const {
    className,
    orientation = buttonGroupRootPropDefs.orientation.default,
    size = parentContext?.size,
    variant = parentContext?.variant,
    color = parentContext?.color,
    highContrast = parentContext?.highContrast,
    ...rootProps
  } = props;

  const contextValue = React.useMemo(
    () => ({ size, variant, color, highContrast }),
    [size, variant, color, highContrast],
  );

  return (
    <ButtonGroupContext.Provider value={contextValue}>
      <div
        role="group"
        aria-orientation={orientation}
        data-orientation={orientation}
        {...rootProps}
        className={classNames('fui-ButtonGroupRoot', className)}
      />
    </ButtonGroupContext.Provider>
  );
};
ButtonGroupRoot.displayName = 'ButtonGroupRoot';

export { ButtonGroupRoot as Root };
export type { ButtonGroupRootProps as RootProps };
