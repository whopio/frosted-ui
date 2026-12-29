'use client';

import { ContextMenu as ContextMenuPrimitive } from '@base-ui/react/context-menu';
import classNames from 'classnames';
import * as React from 'react';
import { ThickCheckIcon, ThickChevronRightIcon } from '../../icons';
import { Theme, useThemeContext } from '../../theme';
import { ScrollArea } from '../scroll-area';
import {
  contextMenuCheckboxItemPropDefs,
  contextMenuContentPropDefs,
  contextMenuItemPropDefs,
} from './context-menu.props';

import type { GetPropDefTypes } from '../../helpers';
import {
  AgentPopupScope,
  AgentSlot,
  AgentTrigger,
  mergeRefs,
  useAgentFocus,
  useAgentOpen,
} from '../../helpers/agent/agent-shadow';
import { agentContextMenu, agentMenu } from '../../helpers/agent/kinds';

// Types from Base UI
type RootProps = React.ComponentProps<typeof ContextMenuPrimitive.Root>;

// Root
interface ContextMenuRootProps extends Omit<RootProps, 'className' | 'render'> {}

function ContextMenuRoot(props: ContextMenuRootProps) {
  const { open, defaultOpen, onOpenChange, actionsRef, ...rootProps } = props;
  const agent = useAgentOpen(agentContextMenu, { open, defaultOpen, onOpenChange, actionsRef });
  return (
    <AgentPopupScope kind={agentContextMenu} popup={agent}>
      <ContextMenuPrimitive.Root
        {...rootProps}
        open={agent.open}
        defaultOpen={agent.defaultOpen}
        onOpenChange={agent.onOpenChange}
        actionsRef={agent.actionsRef}
      />
    </AgentPopupScope>
  );
}
ContextMenuRoot.displayName = 'ContextMenuRoot';

// Trigger
interface ContextMenuTriggerProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.Trigger>,
  'render' | 'className'
> {
  className?: string;
}
function ContextMenuTrigger({ children, ...props }: ContextMenuTriggerProps) {
  return (
    <AgentTrigger kind={agentContextMenu} area>
      {(agentRef) => (
        <ContextMenuPrimitive.Trigger
          {...props}
          ref={mergeRefs(agentRef, props.ref)}
          render={children as React.ReactElement}
        />
      )}
    </AgentTrigger>
  );
}
ContextMenuTrigger.displayName = 'ContextMenuTrigger';

// Content
type ContextMenuContentOwnProps = GetPropDefTypes<typeof contextMenuContentPropDefs>;
type ContextMenuContentContextValue = ContextMenuContentOwnProps;
const ContextMenuContentContext = React.createContext<ContextMenuContentContextValue>({});

interface ContextMenuContentProps
  extends
    Omit<React.ComponentProps<typeof ContextMenuPrimitive.Popup>, 'className' | 'render' | 'style'>,
    ContextMenuContentContextValue {
  className?: string;
  style?: React.CSSProperties;
  container?: React.ComponentProps<typeof ContextMenuPrimitive.Portal>['container'];
  keepMounted?: React.ComponentProps<typeof ContextMenuPrimitive.Portal>['keepMounted'];
  // Positioner props
  side?: React.ComponentProps<typeof ContextMenuPrimitive.Positioner>['side'];
  sideOffset?: React.ComponentProps<typeof ContextMenuPrimitive.Positioner>['sideOffset'];
  align?: React.ComponentProps<typeof ContextMenuPrimitive.Positioner>['align'];
  alignOffset?: React.ComponentProps<typeof ContextMenuPrimitive.Positioner>['alignOffset'];
  collisionPadding?: React.ComponentProps<typeof ContextMenuPrimitive.Positioner>['collisionPadding'];
}

const ContextMenuContent = (props: ContextMenuContentProps) => {
  const themeContext = useThemeContext();
  const {
    className,
    children,
    size = contextMenuContentPropDefs.size.default,
    color = contextMenuContentPropDefs.color.default,
    variant = contextMenuContentPropDefs.variant.default,
    container,
    keepMounted,
    // Positioner props
    side,
    sideOffset,
    align,
    alignOffset,
    collisionPadding = 10,
    ...popupProps
  } = props;
  const resolvedColor = color ?? themeContext.accentColor;
  const contentContextValue = React.useMemo(
    () => ({ size, color: resolvedColor, variant }),
    [size, resolvedColor, variant],
  );
  const focus = useAgentFocus(agentContextMenu, popupProps.finalFocus);
  return (
    <ContextMenuPrimitive.Portal container={container} keepMounted={keepMounted}>
      <AgentSlot kind={agentContextMenu} slot="content">
        {(agentRef) => (
          <ContextMenuPrimitive.Positioner
            ref={mergeRefs<HTMLDivElement>(agentRef, focus.ref)}
            className="fui-ContextMenuPositioner"
            side={side}
            sideOffset={sideOffset}
            align={align}
            alignOffset={alignOffset}
            collisionPadding={collisionPadding}
          >
            <Theme
              render={<ContextMenuPrimitive.Popup />}
              data-accent-color={resolvedColor}
              {...popupProps}
              {...focus.props}
              className={classNames(
                'fui-BaseMenuContent',
                'fui-ContextMenuContent',
                `fui-variant-${variant}`,
                className,
                `fui-r-size-${size}`,
              )}
            >
              <ScrollArea type="auto">
                <div className={classNames('fui-BaseMenuViewport', 'fui-ContextMenuViewport')}>
                  <ContextMenuContentContext.Provider value={contentContextValue}>
                    {children}
                  </ContextMenuContentContext.Provider>
                </div>
              </ScrollArea>
            </Theme>
          </ContextMenuPrimitive.Positioner>
        )}
      </AgentSlot>
    </ContextMenuPrimitive.Portal>
  );
};
ContextMenuContent.displayName = 'ContextMenuContent';

// Label (must be inside Group in Base UI)
interface ContextMenuGroupLabelProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.GroupLabel>,
  'className' | 'render'
> {
  className?: string;
}
const ContextMenuGroupLabel = (props: ContextMenuGroupLabelProps) => (
  <ContextMenuPrimitive.GroupLabel
    {...props}
    className={classNames('fui-BaseMenuGroupLabel', 'fui-ContextMenuGroupLabel', props.className)}
  />
);
ContextMenuGroupLabel.displayName = 'ContextMenuGroupLabel';

// Item
type ContextMenuItemOwnProps = GetPropDefTypes<typeof contextMenuItemPropDefs>;
interface ContextMenuItemProps
  extends Omit<React.ComponentProps<typeof ContextMenuPrimitive.Item>, 'className' | 'color'>, ContextMenuItemOwnProps {
  className?: string;
}
const ContextMenuItem = (props: ContextMenuItemProps) => {
  const { className, children, color = contextMenuItemPropDefs.color.default, shortcut, ...itemProps } = props;
  return (
    <ContextMenuPrimitive.Item
      data-accent-color={color}
      {...itemProps}
      className={classNames('fui-reset', 'fui-BaseMenuItem', 'fui-ContextMenuItem', className)}
    >
      {children}
      {shortcut && <div className="fui-BaseMenuShortcut fui-ContextMenuShortcut">{shortcut}</div>}
    </ContextMenuPrimitive.Item>
  );
};
ContextMenuItem.displayName = 'ContextMenuItem';

// Group
interface ContextMenuGroupProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.Group>,
  'className' | 'render'
> {
  className?: string;
}
const ContextMenuGroup = (props: ContextMenuGroupProps) => (
  <ContextMenuPrimitive.Group
    {...props}
    className={classNames('fui-BaseMenuGroup', 'fui-ContextMenuGroup', props.className)}
  />
);
ContextMenuGroup.displayName = 'ContextMenuGroup';

// RadioGroup
interface ContextMenuRadioGroupProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.RadioGroup>,
  'className' | 'render'
> {
  className?: string;
}
const ContextMenuRadioGroup = (props: ContextMenuRadioGroupProps) => (
  <ContextMenuPrimitive.RadioGroup
    {...props}
    className={classNames('fui-BaseMenuRadioGroup', 'fui-ContextMenuRadioGroup', props.className)}
  />
);
ContextMenuRadioGroup.displayName = 'ContextMenuRadioGroup';

// RadioItem
interface ContextMenuRadioItemProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.RadioItem>,
  'className' | 'render'
> {
  className?: string;
}
const ContextMenuRadioItem = (props: ContextMenuRadioItemProps) => {
  const { children, className, ...itemProps } = props;
  return (
    <ContextMenuPrimitive.RadioItem
      {...itemProps}
      className={classNames(
        'fui-BaseMenuItem',
        'fui-BaseMenuRadioItem',
        'fui-ContextMenuItem',
        'fui-ContextMenuRadioItem',
        className,
      )}
    >
      {children}
      <ContextMenuPrimitive.RadioItemIndicator className="fui-BaseMenuItemIndicator fui-ContextMenuItemIndicator">
        <ThickCheckIcon className="fui-BaseMenuItemIndicatorIcon fui-ContextMenuItemIndicatorIcon" />
      </ContextMenuPrimitive.RadioItemIndicator>
    </ContextMenuPrimitive.RadioItem>
  );
};
ContextMenuRadioItem.displayName = 'ContextMenuRadioItem';

// CheckboxItem
type ContextMenuCheckboxItemOwnProps = GetPropDefTypes<typeof contextMenuCheckboxItemPropDefs>;
interface ContextMenuCheckboxItemProps
  extends
    Omit<React.ComponentProps<typeof ContextMenuPrimitive.CheckboxItem>, 'className' | 'render'>,
    ContextMenuCheckboxItemOwnProps {
  className?: string;
}
const ContextMenuCheckboxItem = (props: ContextMenuCheckboxItemProps) => {
  const { children, className, shortcut, ...itemProps } = props;
  return (
    <ContextMenuPrimitive.CheckboxItem
      {...itemProps}
      className={classNames(
        'fui-BaseMenuItem',
        'fui-BaseMenuCheckboxItem',
        'fui-ContextMenuItem',
        'fui-ContextMenuCheckboxItem',
        className,
      )}
    >
      {children}
      <ContextMenuPrimitive.CheckboxItemIndicator className="fui-BaseMenuItemIndicator fui-ContextMenuItemIndicator">
        <ThickCheckIcon className="fui-BaseMenuItemIndicatorIcon fui-ContextMenuItemIndicatorIcon" />
      </ContextMenuPrimitive.CheckboxItemIndicator>
      {shortcut && <div className="fui-BaseMenuShortcut fui-ContextMenuShortcut">{shortcut}</div>}
    </ContextMenuPrimitive.CheckboxItem>
  );
};
ContextMenuCheckboxItem.displayName = 'ContextMenuCheckboxItem';

// Sub (SubmenuRoot in Base UI)
interface ContextMenuSubProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.SubmenuRoot>,
  'className'
> {}
// A submenu is a menu of its own, which the agent opens from its parent's content.
const ContextMenuSub: React.FC<ContextMenuSubProps> = ({ open, defaultOpen, onOpenChange, actionsRef, ...props }) => {
  const agent = useAgentOpen(agentMenu, { open, defaultOpen, onOpenChange, actionsRef });
  return (
    <AgentPopupScope kind={agentMenu} popup={agent}>
      <ContextMenuPrimitive.SubmenuRoot
        {...props}
        open={agent.open}
        defaultOpen={agent.defaultOpen}
        onOpenChange={agent.onOpenChange}
        actionsRef={agent.actionsRef}
      />
    </AgentPopupScope>
  );
};
ContextMenuSub.displayName = 'ContextMenuSub';

// SubTrigger (SubmenuTrigger in Base UI)
interface ContextMenuSubTriggerProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.SubmenuTrigger>,
  'className' | 'render'
> {
  className?: string;
}
const ContextMenuSubTrigger = (props: ContextMenuSubTriggerProps) => {
  const { className, children, ...subTriggerProps } = props;
  return (
    <AgentTrigger kind={agentMenu}>
      {(agentRef) => (
        <ContextMenuPrimitive.SubmenuTrigger
          {...subTriggerProps}
          ref={mergeRefs(agentRef, subTriggerProps.ref)}
          className={classNames(
            'fui-BaseMenuItem',
            'fui-BaseMenuSubTrigger',
            'fui-ContextMenuItem',
            'fui-ContextMenuSubTrigger',
            className,
          )}
        >
          {children}
          <div className="fui-BaseMenuShortcut fui-ContextMenuShortcut">
            <ThickChevronRightIcon className="fui-BaseMenuSubTriggerIcon fui-ContextMenuSubTriggerIcon" />
          </div>
        </ContextMenuPrimitive.SubmenuTrigger>
      )}
    </AgentTrigger>
  );
};
ContextMenuSubTrigger.displayName = 'ContextMenuSubTrigger';

// SubContent
interface ContextMenuSubContentProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.Popup>,
  'className' | 'render' | 'style'
> {
  className?: string;
  style?: React.CSSProperties;
  container?: React.ComponentProps<typeof ContextMenuPrimitive.Portal>['container'];
  keepMounted?: React.ComponentProps<typeof ContextMenuPrimitive.Portal>['keepMounted'];
  // Positioner props
  sideOffset?: React.ComponentProps<typeof ContextMenuPrimitive.Positioner>['sideOffset'];
  alignOffset?: React.ComponentProps<typeof ContextMenuPrimitive.Positioner>['alignOffset'];
  collisionPadding?: React.ComponentProps<typeof ContextMenuPrimitive.Positioner>['collisionPadding'];
}
const ContextMenuSubContent = (props: ContextMenuSubContentProps) => {
  const {
    className,
    children,
    container,
    keepMounted,
    sideOffset = 2,
    alignOffset = -4,
    collisionPadding = 10,
    ...popupProps
  } = props;
  const { size, color, variant } = React.useContext(ContextMenuContentContext);
  const focus = useAgentFocus(agentMenu, popupProps.finalFocus);
  return (
    <ContextMenuPrimitive.Portal container={container} keepMounted={keepMounted}>
      <AgentSlot kind={agentMenu} slot="content">
        {(agentRef) => (
          <ContextMenuPrimitive.Positioner
            ref={mergeRefs<HTMLDivElement>(agentRef, focus.ref)}
            className="fui-ContextMenuPositioner"
            sideOffset={sideOffset}
            alignOffset={alignOffset}
            collisionPadding={collisionPadding}
          >
            <Theme
              render={<ContextMenuPrimitive.Popup />}
              data-accent-color={color}
              {...popupProps}
              {...focus.props}
              className={classNames(
                'fui-BaseMenuContent',
                'fui-BaseMenuSubContent',
                'fui-ContextMenuContent',
                'fui-ContextMenuSubContent',
                `fui-variant-${variant}`,
                className,
                `fui-r-size-${size}`,
              )}
            >
              <ScrollArea type="auto">
                <div className={classNames('fui-BaseMenuViewport', 'fui-ContextMenuViewport')}>{children}</div>
              </ScrollArea>
            </Theme>
          </ContextMenuPrimitive.Positioner>
        )}
      </AgentSlot>
    </ContextMenuPrimitive.Portal>
  );
};
ContextMenuSubContent.displayName = 'ContextMenuSubContent';

// Separator
interface ContextMenuSeparatorProps extends Omit<
  React.ComponentProps<typeof ContextMenuPrimitive.Separator>,
  'className' | 'render'
> {
  className?: string;
}
const ContextMenuSeparator = (props: ContextMenuSeparatorProps) => (
  <ContextMenuPrimitive.Separator
    {...props}
    className={classNames('fui-BaseMenuSeparator', 'fui-ContextMenuSeparator', props.className)}
  />
);
ContextMenuSeparator.displayName = 'ContextMenuSeparator';

export {
  ContextMenuCheckboxItem as CheckboxItem,
  ContextMenuContent as Content,
  ContextMenuGroup as Group,
  ContextMenuGroupLabel as GroupLabel,
  ContextMenuItem as Item,
  ContextMenuRadioGroup as RadioGroup,
  ContextMenuRadioItem as RadioItem,
  ContextMenuRoot as Root,
  ContextMenuSeparator as Separator,
  ContextMenuSub as Sub,
  ContextMenuSubContent as SubContent,
  ContextMenuSubTrigger as SubTrigger,
  ContextMenuTrigger as Trigger,
};

export type {
  ContextMenuCheckboxItemProps as CheckboxItemProps,
  ContextMenuContentProps as ContentProps,
  ContextMenuGroupLabelProps as GroupLabelProps,
  ContextMenuGroupProps as GroupProps,
  ContextMenuItemProps as ItemProps,
  ContextMenuRadioGroupProps as RadioGroupProps,
  ContextMenuRadioItemProps as RadioItemProps,
  ContextMenuRootProps as RootProps,
  ContextMenuSeparatorProps as SeparatorProps,
  ContextMenuSubContentProps as SubContentProps,
  ContextMenuSubProps as SubProps,
  ContextMenuSubTriggerProps as SubTriggerProps,
  ContextMenuTriggerProps as TriggerProps,
};
