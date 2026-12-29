'use client';

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import classNames from 'classnames';
import * as React from 'react';

import { tabsListPropDefs } from './tabs.props';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { AgentGroup, AgentItem, AgentRoot, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentTabs } from '../../helpers/agent/kinds';

type TabsRootProps = Omit<PropsWithoutColor<typeof TabsPrimitive.Root>, 'className' | 'render' | 'orientation'> &
  Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue'>;

const TabsRoot = (props: TabsRootProps) => {
  const { className, ...rootProps } = props;
  return (
    <AgentGroup kind={agentTabs}>
      <TabsPrimitive.Root {...rootProps} className={classNames('fui-TabsRoot', className)} />
    </AgentGroup>
  );
};
TabsRoot.displayName = 'TabsRoot';

type TabsListOwnProps = GetPropDefTypes<typeof tabsListPropDefs>;
type TabsListProps = Omit<PropsWithoutColor<typeof TabsPrimitive.List>, 'className' | 'render'> &
  React.HTMLAttributes<HTMLDivElement> &
  TabsListOwnProps;

const TabsList = (props: TabsListProps) => {
  const {
    className,
    size = tabsListPropDefs.size.default,
    color = tabsListPropDefs.color.default,
    highContrast = tabsListPropDefs.highContrast.default,
    ...listProps
  } = props;
  return (
    <AgentRoot kind={agentTabs}>
      {(agentRef) => (
        <TabsPrimitive.List
          {...listProps}
          ref={mergeRefs(agentRef, listProps.ref)}
          data-accent-color={color}
          className={classNames('fui-BaseTabsList', 'fui-TabsList', className, `fui-r-size-${size}`, {
            'fui-high-contrast': highContrast,
          })}
        />
      )}
    </AgentRoot>
  );
};
TabsList.displayName = 'TabsList';

type TabsTriggerProps = Omit<PropsWithoutColor<typeof TabsPrimitive.Tab>, 'className' | 'render'> &
  React.HTMLAttributes<HTMLButtonElement>;

const TabsTrigger = (props: TabsTriggerProps) => {
  const { className, children, ...triggerProps } = props;
  return (
    <AgentItem group={agentTabs} value={triggerProps.value} disabled={triggerProps.disabled}>
      {(agentRef) => (
        <TabsPrimitive.Tab
          {...triggerProps}
          ref={mergeRefs(agentRef, triggerProps.ref)}
          className={classNames('fui-reset', 'fui-BaseTabsTrigger', 'fui-TabsTrigger', className)}
        >
          <span className="fui-BaseTabsTriggerInner fui-TabsTriggerInner">{children}</span>
        </TabsPrimitive.Tab>
      )}
    </AgentItem>
  );
};
TabsTrigger.displayName = 'TabsTrigger';

type TabsContentProps = Omit<PropsWithoutColor<typeof TabsPrimitive.Panel>, 'className' | 'render'> &
  React.HTMLAttributes<HTMLDivElement>;

const TabsContent = (props: TabsContentProps) => (
  <TabsPrimitive.Panel {...props} className={classNames('fui-TabsContent', props.className)} />
);
TabsContent.displayName = 'TabsContent';

export { TabsContent as Content, TabsList as List, TabsRoot as Root, TabsTrigger as Trigger };
export type {
  TabsContentProps as ContentProps,
  TabsListProps as ListProps,
  TabsRootProps as RootProps,
  TabsTriggerProps as TriggerProps,
};
