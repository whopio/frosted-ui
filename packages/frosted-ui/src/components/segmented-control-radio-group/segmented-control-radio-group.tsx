'use client';

import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import classNames from 'classnames';
import * as React from 'react';
import type { GetPropDefTypes } from '../../helpers';
import {
  AgentPart,
  mergeRefs,
  useAgentChoice,
  useRegisterAgentItem,
  type RegisterItem,
} from '../../helpers/agent/agent-shadow';
import { agentRadio } from '../../helpers/agent/kinds';
import { segmentedControlRadioGroupRootPropDefs } from './segmented-control-radio-group.props';

type SegmentedControlRadioGroupRootOwnProps = GetPropDefTypes<typeof segmentedControlRadioGroupRootPropDefs>;
type SegmentedControlRadioGroupRootProps<Value = unknown> = Omit<
  RadioGroup.Props<Value>,
  'className' | 'render' | 'value' | 'defaultValue' | 'onValueChange'
> &
  React.ComponentProps<'div'> & {
    /** The controlled value of the selected radio item */
    value?: Value;
    /** The default value of the selected radio item (uncontrolled) */
    defaultValue?: Value;
    /** Callback fired when the value changes */
    onValueChange?: (value: Value, eventDetails: RadioGroup.ChangeEventDetails) => void;
  } & SegmentedControlRadioGroupRootOwnProps;

const SegmentedControlRadioGroupAgentContext = React.createContext<RegisterItem | undefined>(undefined);

function SegmentedControlRadioGroupRoot<Value = unknown>(props: SegmentedControlRadioGroupRootProps<Value>) {
  const {
    className,
    children,
    shape = segmentedControlRadioGroupRootPropDefs.shape.default,
    value: valueProp,
    defaultValue,
    onValueChange,
    ...rootProps
  } = props;
  const agent = useAgentChoice<Value | null, RadioGroup.ChangeEventDetails>(
    agentRadio,
    {
      value: valueProp,
      defaultValue,
      onValueChange: onValueChange as (value: Value | null, details: RadioGroup.ChangeEventDetails) => void,
    },
    null,
  );
  return (
    <AgentPart handle={agent.handle} slot="root">
      {(agentRef) => (
        <RadioGroup
          {...(rootProps as RadioGroup.Props<Value>)}
          ref={mergeRefs(agentRef as React.Ref<HTMLDivElement>, rootProps.ref)}
          value={agent.value as Value}
          defaultValue={agent.defaultValue as Value}
          onValueChange={agent.onValueChange as RadioGroup.Props<Value>['onValueChange']}
          className={classNames('fui-SegmentedControlRadioGroupRoot', className)}
        >
          <SegmentedControlRadioGroupAgentContext.Provider value={agent.register}>
            <div className={classNames('fui-BaseSegmentedControlList', `fui-shape-${shape}`)}>{children}</div>
          </SegmentedControlRadioGroupAgentContext.Provider>
        </RadioGroup>
      )}
    </AgentPart>
  );
}
SegmentedControlRadioGroupRoot.displayName = 'SegmentedControlRadioGroupRoot';

type SegmentedControlRadioGroupItemProps<Value = unknown> = Omit<
  React.ComponentProps<typeof Radio.Root>,
  'className' | 'render' | 'nativeButton' | 'value'
> &
  React.ComponentProps<'span'> & {
    /** The unique value of this radio item */
    value: Value;
  };

function SegmentedControlRadioGroupItem<Value = unknown>(props: SegmentedControlRadioGroupItemProps<Value>) {
  const { children, className, style, ...itemProps } = props;
  const register = React.useContext(SegmentedControlRadioGroupAgentContext);
  const itemRef = useRegisterAgentItem(register, itemProps.value, children);

  return (
    <Radio.Root
      {...itemProps}
      ref={mergeRefs(itemRef as React.Ref<HTMLSpanElement>, itemProps.ref)}
      className={classNames('fui-reset', 'fui-BaseSegmentedControlTrigger', className)}
      style={style}
    >
      <span className="fui-BaseSegmentedControlTriggerInner">{children}</span>
    </Radio.Root>
  );
}
SegmentedControlRadioGroupItem.displayName = 'SegmentedControlRadioGroupItem';

export { SegmentedControlRadioGroupItem as Item, SegmentedControlRadioGroupRoot as Root };
export type { SegmentedControlRadioGroupItemProps as ItemProps, SegmentedControlRadioGroupRootProps as RootProps };
