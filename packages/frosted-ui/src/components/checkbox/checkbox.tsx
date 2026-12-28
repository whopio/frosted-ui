'use client';

import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import classNames from 'classnames';
import * as React from 'react';

import { AgentShadow, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentCheckbox } from '../../helpers/agent/primitives';
import { checkboxPropDefs } from './checkbox.props';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';

interface IconProps extends React.ComponentProps<'svg'> {
  children?: never;
  color?: string;
  size: CheckboxOwnProps['size'];
}

const CheckboxCheckmarkIcon = ({ color = 'currentColor', size, ...props }: IconProps) => {
  switch (size) {
    case '1':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" {...props}>
          <path d="M4 8.5L6.5 11L12 5.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case '2':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" {...props}>
          <path d="M5 11L8 14L15 7" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case '3':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" {...props}>
          <path d="M7 13L10 16L17 9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      throw Error('Invalid size');
  }
};
CheckboxCheckmarkIcon.displayName = 'CheckboxCheckmarkIcon';

const CheckboxIndeterminateIcon = ({ color = 'currentColor', size, ...props }: IconProps) => {
  switch (size) {
    case '1':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" {...props}>
          <path d="M5 8H11" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case '2':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" {...props}>
          <path d="M6 10H14" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case '3':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" {...props}>
          <path d="M7 12H17" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      throw Error('Invalid size');
  }
};
CheckboxIndeterminateIcon.displayName = 'CheckboxIndeterminateIcon';

type CheckboxOwnProps = GetPropDefTypes<typeof checkboxPropDefs>;
type CheckboxProps = Omit<PropsWithoutColor<typeof CheckboxPrimitive.Root>, 'className' | 'render' | 'nativeButton'> &
  Omit<React.HTMLAttributes<HTMLSpanElement>, 'color'> &
  CheckboxOwnProps;

const Checkbox = (props: CheckboxProps) => {
  const {
    children,
    className,
    style,
    size = checkboxPropDefs.size.default,
    color = checkboxPropDefs.color.default,
    highContrast = checkboxPropDefs.highContrast.default,
    indeterminate,
    checked: checkedProp,
    defaultChecked,
    onCheckedChange,
    ...checkboxProps
  } = props;

  const [uncontrolledChecked, setUncontrolledChecked] = React.useState(defaultChecked ?? false);
  const checked = checkedProp ?? uncontrolledChecked;
  const handleCheckedChange = (
    next: boolean,
    details: Parameters<NonNullable<CheckboxProps['onCheckedChange']>>[1],
  ) => {
    onCheckedChange?.(next, details);
    if (checkedProp === undefined) setUncontrolledChecked(next);
  };

  const Comp = children ? 'label' : 'span';

  return (
    <Comp className={classNames('fui-CheckboxRoot', className, `fui-r-size-${size}`)} style={style}>
      <AgentShadow
        primitive={agentCheckbox}
        options={{ checked, onCheckedChange: (next: boolean, details: unknown) => handleCheckedChange(next, details as never) }}
      >
        {(ref) => (
          <CheckboxPrimitive.Root
            data-accent-color={color}
            data-indeterminate={indeterminate || undefined}
            indeterminate={indeterminate}
            {...checkboxProps}
            ref={mergeRefs(ref, checkboxProps.ref)}
            checked={checked}
            onCheckedChange={handleCheckedChange}
            className={classNames('fui-reset', 'fui-CheckboxButton', {
              'fui-high-contrast': highContrast,
            })}
          >
            <CheckboxPrimitive.Indicator className="fui-CheckboxIndicator">
              {indeterminate ? (
                <CheckboxIndeterminateIcon size={size} className="fui-CheckboxIndicatorIcon" />
              ) : (
                <CheckboxCheckmarkIcon size={size} className="fui-CheckboxIndicatorIcon" />
              )}
            </CheckboxPrimitive.Indicator>
          </CheckboxPrimitive.Root>
        )}
      </AgentShadow>

      {children}
    </Comp>
  );
};
Checkbox.displayName = 'Checkbox';

export { Checkbox };
export type { CheckboxProps };
