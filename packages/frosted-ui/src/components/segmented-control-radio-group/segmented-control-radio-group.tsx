'use client';

import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import classNames from 'classnames';
import * as React from 'react';
import type { GetPropDefTypes } from '../../helpers';
import { AgentItem, AgentShadow, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentSegmentedRadio } from '../../helpers/agent/kinds';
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

function SegmentedControlRadioGroupRoot<Value = unknown>(props: SegmentedControlRadioGroupRootProps<Value>) {
  const { className, children, shape = segmentedControlRadioGroupRootPropDefs.shape.default, ...rootProps } = props;
  return (
    <AgentShadow primitive={agentSegmentedRadio}>
      {(agentRef) => (
        <RadioGroup
          {...(rootProps as RadioGroup.Props<Value>)}
          ref={mergeRefs(agentRef, rootProps.ref)}
          className={classNames('fui-SegmentedControlRadioGroupRoot', className)}
        >
          <div className={classNames('fui-BaseSegmentedControlList', `fui-shape-${shape}`)}>{children}</div>
        </RadioGroup>
      )}
    </AgentShadow>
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

  return (
    <AgentItem group={agentSegmentedRadio} value={itemProps.value} disabled={itemProps.disabled}>
      {(agentRef) => (
        <Radio.Root
          {...itemProps}
          ref={mergeRefs(agentRef, itemProps.ref)}
          className={classNames('fui-reset', 'fui-BaseSegmentedControlTrigger', className)}
          style={style}
        >
          <span className="fui-BaseSegmentedControlTriggerInner">{children}</span>
        </Radio.Root>
      )}
    </AgentItem>
  );
}
SegmentedControlRadioGroupItem.displayName = 'SegmentedControlRadioGroupItem';

export { SegmentedControlRadioGroupItem as Item, SegmentedControlRadioGroupRoot as Root };
export type { SegmentedControlRadioGroupItemProps as ItemProps, SegmentedControlRadioGroupRootProps as RootProps };
