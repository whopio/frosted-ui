'use client';

import { Toggle } from '@base-ui/react/toggle';
import * as React from 'react';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { baseButtonPropDefs, useBaseButtonStyles } from '../base-button';

type BaseToggleOwnProps = GetPropDefTypes<typeof baseButtonPropDefs>;
type BaseToggleProps = Omit<PropsWithoutColor<typeof Toggle>, 'className' | 'value'> &
  BaseToggleOwnProps & {
    className?: string;
  };

const BaseToggle = (props: BaseToggleProps) => {
  const { className, size, variant, color, highContrast, disabled, ...toggleProps } = props;
  const { accentColor, className: toggleClassName } = useBaseButtonStyles({
    className,
    size,
    variant,
    color,
    highContrast,
  });

  return (
    <Toggle
      data-accent-color={accentColor}
      {...toggleProps}
      className={toggleClassName}
      data-disabled={disabled || undefined}
      disabled={disabled}
    />
  );
};
BaseToggle.displayName = 'BaseToggle';

export { BaseToggle };
export type { BaseToggleProps };
