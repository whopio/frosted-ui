'use client';

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import classNames from 'classnames';
import * as React from 'react';
import type { GetPropDefTypes } from '../../helpers';
import { AgentGroup, AgentItem, AgentRoot, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentSegmentedControl } from '../../helpers/agent/kinds';
import { segmentedControlListPropDefs } from './segmented-control.props';

type SegmentedControlRootProps = Omit<
  React.ComponentProps<typeof TabsPrimitive.Root>,
  'className' | 'render' | 'orientation'
> &
  React.ComponentProps<'div'>;

const SegmentedControlRoot = (props: SegmentedControlRootProps) => {
  const { className, ...rootProps } = props;
  return (
    <AgentGroup kind={agentSegmentedControl}>
      <TabsPrimitive.Root {...rootProps} className={classNames('fui-BaseSegmentedControlRoot', className)} />
    </AgentGroup>
  );
};
SegmentedControlRoot.displayName = 'SegmentedControlRoot';

type SegmentedControlListOwnProps = GetPropDefTypes<typeof segmentedControlListPropDefs>;
type SegmentedControlListProps = Omit<React.ComponentProps<typeof TabsPrimitive.List>, 'className' | 'render'> &
  React.ComponentProps<'div'> &
  SegmentedControlListOwnProps;

const SegmentedControlList = (props: SegmentedControlListProps) => {
  const { className, shape = segmentedControlListPropDefs.shape.default, ...listProps } = props;
  return (
    <AgentRoot kind={agentSegmentedControl}>
      {(agentRef) => (
        <TabsPrimitive.List
          {...listProps}
          ref={mergeRefs(agentRef, listProps.ref)}
          className={classNames('fui-BaseSegmentedControlList', `fui-shape-${shape}`, className)}
        />
      )}
    </AgentRoot>
  );
};
SegmentedControlList.displayName = 'SegmentedControlList';

type SegmentedControlTriggerProps = Omit<React.ComponentProps<typeof TabsPrimitive.Tab>, 'className' | 'render'> &
  React.ComponentProps<'button'>;

const SegmentedControlTrigger = (props: SegmentedControlTriggerProps) => {
  const { className, children, ...triggerProps } = props;
  return (
    <AgentItem group={agentSegmentedControl} value={triggerProps.value} disabled={triggerProps.disabled}>
      {(agentRef) => (
        <TabsPrimitive.Tab
          {...triggerProps}
          ref={mergeRefs(agentRef, triggerProps.ref)}
          className={classNames('fui-reset', 'fui-BaseSegmentedControlTrigger', className)}
        >
          <span className="fui-BaseSegmentedControlTriggerInner">{children}</span>
        </TabsPrimitive.Tab>
      )}
    </AgentItem>
  );
};
SegmentedControlTrigger.displayName = 'SegmentedControlTrigger';

type SegmentedControlContentProps = Omit<React.ComponentProps<typeof TabsPrimitive.Panel>, 'className' | 'render'> &
  React.ComponentProps<'div'>;

const SegmentedControlContent = (props: SegmentedControlContentProps) => (
  <TabsPrimitive.Panel {...props} className={classNames('fui-SegmentedControlContent', props.className)} />
);
SegmentedControlContent.displayName = 'SegmentedControlContent';

export {
  SegmentedControlContent as Content,
  SegmentedControlList as List,
  SegmentedControlRoot as Root,
  SegmentedControlTrigger as Trigger,
};
export type {
  SegmentedControlContentProps as ContentProps,
  SegmentedControlListProps as ListProps,
  SegmentedControlRootProps as RootProps,
  SegmentedControlTriggerProps as TriggerProps,
};
