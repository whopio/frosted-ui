'use client';

import { Radio as RadioPrimitive } from '@base-ui/react/radio';
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group';
import classNames from 'classnames';
import * as React from 'react';

import { radioGroupPropDefs } from './radio-group.props';

import type { GetPropDefTypes } from '../../helpers';
import { AgentItem, AgentShadow, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentRadio } from '../../helpers/agent/kinds';

type RadioGroupOwnProps = GetPropDefTypes<typeof radioGroupPropDefs>;

interface RadioGroupRootProps<Value = unknown>
  extends Omit<RadioGroupPrimitive.Props<Value>, 'className' | 'style' | 'render'>, RadioGroupOwnProps {
  className?: string;
  style?: React.CSSProperties;
}

function RadioGroupRoot<Value = unknown>(props: RadioGroupRootProps<Value>) {
  const {
    className,
    size = radioGroupPropDefs.size.default,
    color = radioGroupPropDefs.color.default,
    highContrast = radioGroupPropDefs.highContrast.default,
    ...rootProps
  } = props;
  return (
    <AgentShadow primitive={agentRadio}>
      {(agentRef) => (
        <RadioGroupPrimitive
          data-accent-color={color}
          {...(rootProps as RadioGroupPrimitive.Props<Value>)}
          ref={mergeRefs(agentRef, rootProps.ref)}
          className={classNames('fui-RadioGroupRoot', className, `fui-r-size-${size}`, {
            'fui-high-contrast': highContrast,
          })}
        />
      )}
    </AgentShadow>
  );
}
RadioGroupRoot.displayName = 'RadioGroupRoot';

interface RadioGroupItemProps extends Omit<
  React.ComponentProps<typeof RadioPrimitive.Root>,
  'children' | 'className' | 'style' | 'render'
> {
  /** Optional label content to display next to the radio button */
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const RadioGroupItem = (props: RadioGroupItemProps) => {
  const { children, className, style, ...itemProps } = props;

  const Comp = children ? 'label' : 'span';

  // The item binds to the radio, so the agent names it as a person would: by its wrapping label,
  // `aria-label` or a `<label htmlFor>`.
  return (
    <Comp className={classNames('fui-RadioGroupItem', className)} style={style}>
      <AgentItem group={agentRadio} value={itemProps.value} disabled={itemProps.disabled}>
        {(agentRef) => (
          <RadioPrimitive.Root
            {...itemProps}
            ref={mergeRefs(agentRef, itemProps.ref)}
            className={classNames('fui-reset', 'fui-RadioGroupButton')}
          >
            <RadioPrimitive.Indicator className="fui-RadioGroupIndicator" />
          </RadioPrimitive.Root>
        )}
      </AgentItem>
      {children}
    </Comp>
  );
};
RadioGroupItem.displayName = 'RadioGroupItem';

/** Re-export types from Base UI for typing onValueChange handlers */
type ChangeEventDetails = RadioGroupPrimitive.ChangeEventDetails;
type ChangeEventReason = RadioGroupPrimitive.ChangeEventReason;

export { RadioGroupItem as Item, RadioGroupRoot as Root };
export type {
  ChangeEventDetails,
  ChangeEventReason,
  RadioGroupItemProps as ItemProps,
  RadioGroupRootProps as RootProps,
};
