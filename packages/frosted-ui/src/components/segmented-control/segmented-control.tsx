'use client';

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import classNames from 'classnames';
import * as React from 'react';
import type { GetPropDefTypes } from '../../helpers';
import {
  AgentPart,
  mergeRefs,
  useAgentChoice,
  useRegisterAgentItem,
  type AgentHandle,
  type RegisterItem,
} from '../../helpers/agent/agent-shadow';
import { agentSegmentedControl } from '../../helpers/agent/kinds';
import { segmentedControlListPropDefs } from './segmented-control.props';

type SegmentedControlRootProps = Omit<
  React.ComponentProps<typeof TabsPrimitive.Root>,
  'className' | 'render' | 'orientation'
> &
  React.ComponentProps<'div'>;
type SegmentedControlValueChange = NonNullable<React.ComponentProps<typeof TabsPrimitive.Root>['onValueChange']>;

const SegmentedControlAgentContext = React.createContext<
  { handle: AgentHandle | undefined; register: RegisterItem | undefined } | undefined
>(undefined);

const SegmentedControlRoot = (props: SegmentedControlRootProps) => {
  const { className, value: valueProp, defaultValue, onValueChange, ...rootProps } = props;
  const agent = useAgentChoice<unknown, Parameters<SegmentedControlValueChange>[1]>(
    agentSegmentedControl,
    { value: valueProp, defaultValue, onValueChange },
    0,
  );
  const context = React.useMemo(
    () => ({ handle: agent.handle, register: agent.register }),
    [agent.handle, agent.register],
  );
  return (
    <SegmentedControlAgentContext.Provider value={context}>
      <TabsPrimitive.Root
        {...rootProps}
        value={agent.value}
        defaultValue={agent.defaultValue}
        onValueChange={agent.onValueChange}
        className={classNames('fui-BaseSegmentedControlRoot', className)}
      />
    </SegmentedControlAgentContext.Provider>
  );
};
SegmentedControlRoot.displayName = 'SegmentedControlRoot';

type SegmentedControlListOwnProps = GetPropDefTypes<typeof segmentedControlListPropDefs>;
type SegmentedControlListProps = Omit<React.ComponentProps<typeof TabsPrimitive.List>, 'className' | 'render'> &
  React.ComponentProps<'div'> &
  SegmentedControlListOwnProps;

const SegmentedControlList = (props: SegmentedControlListProps) => {
  const { className, shape = segmentedControlListPropDefs.shape.default, ...listProps } = props;
  const agent = React.useContext(SegmentedControlAgentContext);
  return (
    <AgentPart handle={agent?.handle} slot="root">
      {(agentRef) => (
        <TabsPrimitive.List
          {...listProps}
          ref={mergeRefs(agentRef as React.Ref<HTMLDivElement>, listProps.ref)}
          className={classNames('fui-BaseSegmentedControlList', `fui-shape-${shape}`, className)}
        />
      )}
    </AgentPart>
  );
};
SegmentedControlList.displayName = 'SegmentedControlList';

type SegmentedControlTriggerProps = Omit<React.ComponentProps<typeof TabsPrimitive.Tab>, 'className' | 'render'> &
  React.ComponentProps<'button'>;

const SegmentedControlTrigger = (props: SegmentedControlTriggerProps) => {
  const { className, children, ...triggerProps } = props;
  const agent = React.useContext(SegmentedControlAgentContext);
  const itemRef = useRegisterAgentItem(agent?.register, triggerProps.value, children);
  return (
    <TabsPrimitive.Tab
      {...triggerProps}
      ref={mergeRefs(itemRef as React.Ref<HTMLButtonElement>, triggerProps.ref)}
      className={classNames('fui-reset', 'fui-BaseSegmentedControlTrigger', className)}
    >
      <span className="fui-BaseSegmentedControlTriggerInner">{children}</span>
    </TabsPrimitive.Tab>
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
