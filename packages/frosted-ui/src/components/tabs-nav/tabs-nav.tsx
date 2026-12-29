'use client';

import { NavigationMenu } from '@base-ui/react/navigation-menu';
import classNames from 'classnames';
import * as React from 'react';
import { GetPropDefTypes } from '../../helpers';
import { AgentShadow, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentButton } from '../../helpers/agent/kinds';
import { tabsNavPropDefs } from './tabs-nav.props';

type TabsNavOwnProps = GetPropDefTypes<typeof tabsNavPropDefs>;
type TabsNavRootProps = Omit<React.ComponentProps<typeof NavigationMenu.Root>, 'className' | 'render' | 'orientation'> &
  React.ComponentProps<'nav'> &
  TabsNavOwnProps;

const TabsNavRoot = (props: TabsNavRootProps) => {
  const {
    children,
    className,
    size = tabsNavPropDefs.size.default,
    color = tabsNavPropDefs.color.default,
    highContrast = tabsNavPropDefs.highContrast.default,
    ...rootProps
  } = props;

  // Base UI requires both Root (context + <nav>) and List (<ul> + CompositeRoot). We apply tab-list
  // styling to Root and use display:contents on List so the nav is the single layout container.
  return (
    <NavigationMenu.Root
      data-accent-color={color}
      className={classNames(
        'fui-TabsNavRoot',
        'fui-reset',
        'fui-BaseTabsList',
        'fui-TabsNavList',
        className,
        `fui-r-size-${size}`,
        { 'fui-high-contrast': highContrast },
      )}
      {...rootProps}
    >
      <NavigationMenu.List className="fui-reset fui-TabsNavListContents">
        {children}
      </NavigationMenu.List>
    </NavigationMenu.Root>
  );
};
TabsNavRoot.displayName = 'TabsNavRoot';

interface TabsNavLinkOwnProps {
  className?: string;
}
type TabsNavLinkProps = Omit<React.ComponentProps<typeof NavigationMenu.Link>, 'className'> &
  Omit<React.ComponentProps<'a'>, 'className'> &
  TabsNavLinkOwnProps;

const TabsNavLink = (props: TabsNavLinkProps) => {
  const { render, children, className, ...linkProps } = props;

  // Each link is a button the agent presses, as ui-sdk lists links. Not tabs: the agent opens
  // tabs by itself to look for fields, which here would leave the page.
  return (
    <NavigationMenu.Item className="fui-TabsNavItem">
      <AgentShadow primitive={agentButton}>
        {(agentRef) => (
          <NavigationMenu.Link
            {...linkProps}
            ref={mergeRefs(agentRef, linkProps.ref)}
            render={render}
            className={classNames('fui-reset', 'fui-BaseTabsTrigger', 'fui-TabsNavLink', className)}
          >
            <span className="fui-BaseTabsTriggerInner fui-TabsNavLinkInner">{children}</span>
          </NavigationMenu.Link>
        )}
      </AgentShadow>
    </NavigationMenu.Item>
  );
};

TabsNavLink.displayName = 'TabsNavLink';

export { TabsNavLink as Link, TabsNavRoot as Root };
export type { TabsNavLinkProps as LinkProps, TabsNavRootProps as RootProps };
