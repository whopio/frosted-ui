'use client';

import * as React from 'react';

import type { GetPropDefTypes } from '../../helpers';
import type { buttonGroupPropDefs } from './button-group.props';

type ButtonGroupContextValue = Omit<GetPropDefTypes<typeof buttonGroupPropDefs>, 'orientation'>;

/**
 * Defaults that `ButtonGroup` passes down to the buttons inside it.
 * `Theme` resets it, so buttons inside portaled popups don't inherit the group's styling.
 */
const ButtonGroupContext = React.createContext<ButtonGroupContextValue | undefined>(undefined);

const useButtonGroupContext = () => React.useContext(ButtonGroupContext);

/**
 * Merges a group's own defaults with the ones inherited from a parent group, for groups that provide the context.
 */
const useButtonGroupContextValue = ({
  size,
  variant,
  shape,
  color,
  highContrast,
}: ButtonGroupContextValue): ButtonGroupContextValue => {
  const parentContext = useButtonGroupContext();
  const resolvedSize = size ?? parentContext?.size;
  const resolvedVariant = variant ?? parentContext?.variant;
  const resolvedShape = shape ?? parentContext?.shape;
  const resolvedColor = color ?? parentContext?.color;
  const resolvedHighContrast = highContrast ?? parentContext?.highContrast;

  return React.useMemo(
    () => ({
      size: resolvedSize,
      variant: resolvedVariant,
      shape: resolvedShape,
      color: resolvedColor,
      highContrast: resolvedHighContrast,
    }),
    [resolvedSize, resolvedVariant, resolvedShape, resolvedColor, resolvedHighContrast],
  );
};

export { ButtonGroupContext, useButtonGroupContext, useButtonGroupContextValue };
export type { ButtonGroupContextValue };
