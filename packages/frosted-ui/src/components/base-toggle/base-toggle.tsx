'use client';

import { Toggle } from '@base-ui/react/toggle';
import * as React from 'react';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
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

  return <Toggle data-accent-color={accentColor} {...toggleProps} className={toggleClassName} />;
};
BaseToggle.displayName = 'BaseToggle';

export { BaseToggle };
export type { BaseToggleProps };
