'use client';

import { Radio as RadioPrimitive } from '@base-ui/react/radio';
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group';
import classNames from 'classnames';
import * as React from 'react';

import { radioGroupPropDefs } from './radio-group.props';

import type { GetPropDefTypes } from '../../helpers';
import {
  AgentPart,
  mergeRefs,
  useAgentChoice,
  useRegisterAgentItem,
  type RegisterItem,
} from '../../helpers/agent/agent-shadow';
import { agentRadio } from '../../helpers/agent/kinds';

type RadioGroupOwnProps = GetPropDefTypes<typeof radioGroupPropDefs>;

interface RadioGroupRootProps<Value = unknown>
  extends Omit<RadioGroupPrimitive.Props<Value>, 'className' | 'style' | 'render'>, RadioGroupOwnProps {
  className?: string;
  style?: React.CSSProperties;
}

const RadioGroupAgentContext = React.createContext<RegisterItem | undefined>(undefined);

function RadioGroupRoot<Value = unknown>(props: RadioGroupRootProps<Value>) {
  const {
    className,
    size = radioGroupPropDefs.size.default,
    color = radioGroupPropDefs.color.default,
    highContrast = radioGroupPropDefs.highContrast.default,
    value: valueProp,
    defaultValue,
    onValueChange,
    ...rootProps
  } = props;
  const agent = useAgentChoice<Value | null, RadioGroupPrimitive.ChangeEventDetails>(
    agentRadio,
    {
      value: valueProp,
      defaultValue,
      onValueChange: onValueChange as (value: Value | null, details: RadioGroupPrimitive.ChangeEventDetails) => void,
    },
    null,
  );
  return (
    <RadioGroupAgentContext.Provider value={agent.register}>
      <AgentPart handle={agent.handle} slot="root">
        {(agentRef) => (
          <RadioGroupPrimitive
            data-accent-color={color}
            {...(rootProps as RadioGroupPrimitive.Props<Value>)}
            ref={mergeRefs(agentRef as React.Ref<HTMLDivElement>, rootProps.ref)}
            value={agent.value as Value}
            defaultValue={agent.defaultValue as Value}
            onValueChange={agent.onValueChange as RadioGroupPrimitive.Props<Value>['onValueChange']}
            className={classNames('fui-RadioGroupRoot', className, `fui-r-size-${size}`, {
              'fui-high-contrast': highContrast,
            })}
          />
        )}
      </AgentPart>
    </RadioGroupAgentContext.Provider>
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
  const register = React.useContext(RadioGroupAgentContext);
  const itemRef = useRegisterAgentItem(register, itemProps.value, children);

  const Comp = children ? 'label' : 'span';

  return (
    <Comp
      ref={itemRef as React.Ref<HTMLLabelElement & HTMLSpanElement>}
      className={classNames('fui-RadioGroupItem', className)}
      style={style}
    >
      <RadioPrimitive.Root {...itemProps} className={classNames('fui-reset', 'fui-RadioGroupButton')}>
        <RadioPrimitive.Indicator className="fui-RadioGroupIndicator" />
      </RadioPrimitive.Root>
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
