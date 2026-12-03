'use client';

import { Separator as SeparatorPrimitive } from '@base-ui/react/separator';
import classNames from 'classnames';
import * as React from 'react';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { ButtonGroupContext, useButtonGroupContext } from './button-group-context';
import { buttonGroupRootPropDefs, buttonGroupTextPropDefs } from './button-group.props';

type ButtonGroupRootOwnProps = GetPropDefTypes<typeof buttonGroupRootPropDefs>;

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
    () => ({ orientation, size, variant, color, highContrast }),
    [orientation, size, variant, color, highContrast],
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

interface ButtonGroupSeparatorProps
  extends Omit<PropsWithoutColor<typeof SeparatorPrimitive>, 'orientation'>, Pick<ButtonGroupRootOwnProps, 'color'> {}

const ButtonGroupSeparator = (props: ButtonGroupSeparatorProps) => {
  const { className, color, ...separatorProps } = props;
  const context = useButtonGroupContext();
  const groupOrientation = context?.orientation ?? buttonGroupRootPropDefs.orientation.default;

  return (
    <SeparatorPrimitive
      data-accent-color={color}
      {...separatorProps}
      orientation={groupOrientation === 'horizontal' ? 'vertical' : 'horizontal'}
      className={classNames('fui-ButtonGroupSeparator', className)}
    />
  );
};
ButtonGroupSeparator.displayName = 'ButtonGroupSeparator';

type ButtonGroupTextOwnProps = GetPropDefTypes<typeof buttonGroupTextPropDefs>;

interface ButtonGroupTextProps extends PropsWithoutColor<'div'>, ButtonGroupTextOwnProps {}

const ButtonGroupText = (props: ButtonGroupTextProps) => {
  const context = useButtonGroupContext();
  const { className, size = context?.size ?? buttonGroupTextPropDefs.size.default, ...textProps } = props;

  return <div {...textProps} className={classNames('fui-ButtonGroupText', className, `fui-r-size-${size}`)} />;
};
ButtonGroupText.displayName = 'ButtonGroupText';

export { ButtonGroupRoot as Root, ButtonGroupSeparator as Separator, ButtonGroupText as Text };
export type {
  ButtonGroupRootProps as RootProps,
  ButtonGroupSeparatorProps as SeparatorProps,
  ButtonGroupTextProps as TextProps,
};
