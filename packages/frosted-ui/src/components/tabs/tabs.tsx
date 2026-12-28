'use client';

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import classNames from 'classnames';
import * as React from 'react';

import {
  agentKey,
  AgentPart,
  mergeRefs,
  useAgentHandle,
  useAgentItems,
  useRegisterAgentItem,
  type RegisterItem,
} from '../../helpers/agent/agent-shadow';
import { agentTabs } from '../../helpers/agent/primitives';
import { tabsListPropDefs } from './tabs.props';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';

type TabsRootProps = Omit<PropsWithoutColor<typeof TabsPrimitive.Root>, 'className' | 'render' | 'orientation'> &
  Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue'>;
type TabsValueChange = NonNullable<React.ComponentProps<typeof TabsPrimitive.Root>['onValueChange']>;

const TabsAgentContext = React.createContext<
  { handle: ReturnType<typeof useAgentHandle>; register: RegisterItem } | undefined
>(undefined);

const TabsRoot = (props: TabsRootProps) => {
  const { className, value: valueProp, defaultValue, onValueChange, ...rootProps } = props;
  const [uncontrolledValue, setUncontrolledValue] = React.useState<unknown>(defaultValue ?? 0);
  const value = valueProp !== undefined ? valueProp : uncontrolledValue;
  const handleValueChange: TabsValueChange = (next, details) => {
    onValueChange?.(next, details);
    if (valueProp === undefined) setUncontrolledValue(next);
  };
  const items = useAgentItems();
  const handle = useAgentHandle(agentTabs, {
    value: value === null ? null : agentKey(value),
    items: items.items,
    onValueChange: (key: string | null, details: unknown) =>
      handleValueChange(key === null ? null : items.rawOf(key), details as Parameters<TabsValueChange>[1]),
  });
  const agent = React.useMemo(() => ({ handle, register: items.register }), [handle, items.register]);
  return (
    <TabsAgentContext.Provider value={agent}>
      <TabsPrimitive.Root
        {...rootProps}
        value={value}
        onValueChange={handleValueChange}
        className={classNames('fui-TabsRoot', className)}
      />
    </TabsAgentContext.Provider>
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
  const agent = React.useContext(TabsAgentContext);
  return (
    <AgentPart handle={agent?.handle} slot="root">
      {(agentRef) => (
        <TabsPrimitive.List
          {...listProps}
          ref={mergeRefs(agentRef as React.Ref<HTMLDivElement>, listProps.ref)}
          data-accent-color={color}
          className={classNames('fui-BaseTabsList', 'fui-TabsList', className, `fui-r-size-${size}`, {
            'fui-high-contrast': highContrast,
          })}
        />
      )}
    </AgentPart>
  );
};
TabsList.displayName = 'TabsList';

type TabsTriggerProps = Omit<PropsWithoutColor<typeof TabsPrimitive.Tab>, 'className' | 'render'> &
  React.HTMLAttributes<HTMLButtonElement>;

const TabsTrigger = (props: TabsTriggerProps) => {
  const { className, children, ...triggerProps } = props;
  const agent = React.useContext(TabsAgentContext);
  const itemRef = useRegisterAgentItem(agent?.register, triggerProps.value, children);
  return (
    <TabsPrimitive.Tab
      {...triggerProps}
      ref={mergeRefs(itemRef as React.Ref<HTMLButtonElement>, triggerProps.ref)}
      className={classNames('fui-reset', 'fui-BaseTabsTrigger', 'fui-TabsTrigger', className)}
    >
      <span className="fui-BaseTabsTriggerInner fui-TabsTriggerInner">{children}</span>
    </TabsPrimitive.Tab>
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
