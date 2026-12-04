'use client';

import classNames from 'classnames';

import type { GetPropDefTypes } from '../../helpers';
import { useButtonGroupContext } from '../button-group/button-group-context';
import { baseButtonPropDefs } from './base-button.props';

type BaseButtonStyleOptions = GetPropDefTypes<typeof baseButtonPropDefs> & {
  className?: string;
};

/**
 * Resolves the shared button look (size, variant, shape, color, high contrast and ButtonGroup defaults)
 * so any Base UI primitive that should look like a button can render it.
 */
const useBaseButtonStyles = (options: BaseButtonStyleOptions) => {
  const group = useButtonGroupContext();
  const size = options.size ?? group?.size ?? baseButtonPropDefs.size.default;
  const variant = options.variant ?? group?.variant ?? baseButtonPropDefs.variant.default;
  const shape = options.shape ?? group?.shape ?? baseButtonPropDefs.shape.default;
  const color = options.color ?? group?.color ?? baseButtonPropDefs.color.default;
  const highContrast = options.highContrast ?? group?.highContrast ?? baseButtonPropDefs.highContrast.default;

  return {
    size,
    accentColor: color || (variant === 'surface' ? 'gray' : color),
    className: classNames(
      'fui-reset',
      'fui-BaseButton',
      options.className,
      `fui-r-size-${size}`,
      `fui-variant-${variant}`,
      `fui-shape-${shape}`,
      { 'fui-high-contrast': highContrast },
    ),
  };
};

export { useBaseButtonStyles };
