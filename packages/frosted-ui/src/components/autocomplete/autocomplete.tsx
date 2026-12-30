'use client';

import { Autocomplete as AutocompletePrimitive } from '@base-ui/react/autocomplete';
import classNames from 'classnames';
import * as React from 'react';
import { type GetPropDefTypes } from '../../helpers';
import { AgentShadow, HiddenFromAgent, mergeRefs, useAgentEnabled } from '../../helpers/agent/agent-shadow';
import { toAgentItems, type AgentDataItem } from '../../helpers/agent/items';
import { agentInput } from '../../helpers/agent/kinds';
import { Theme, useThemeContext } from '../../theme';
import { autocompleteContentPropDefs, autocompleteItemPropDefs } from './autocomplete.props';

// Re-export useFilter hook from Base UI
const { useFilter } = AutocompletePrimitive;
export { useFilter };

// ============================================================================
// Types
// ============================================================================

type AutocompleteContentOwnProps = GetPropDefTypes<typeof autocompleteContentPropDefs>;
type AutocompleteItemOwnProps = GetPropDefTypes<typeof autocompleteItemPropDefs>;

// Re-export Base UI types for consumers
type AutocompleteRootHighlightEventDetails = AutocompletePrimitive.Root.HighlightEventDetails;
type AutocompleteRootActions = AutocompletePrimitive.Root.Actions;

// ============================================================================
// Context
// ============================================================================

type AutocompleteContentContextValue = AutocompleteContentOwnProps;
const AutocompleteContentContext = React.createContext<AutocompleteContentContextValue>({});

// ============================================================================
// Root
// ============================================================================

interface AutocompleteRootProps extends React.ComponentProps<typeof AutocompletePrimitive.Root> {}

// The agent may type any text; the items are suggestions it can see.
const AutocompleteAgentContext = React.createContext<{ items?: AgentDataItem[] }>({});

function AutocompleteRoot(props: AutocompleteRootProps) {
  const { items, itemToStringValue } = props;
  const enabled = useAgentEnabled();
  const agentOptions = React.useMemo(
    () => ({
      items: enabled
        ? toAgentItems(items, {
            itemIsValue: true,
            itemToStringLabel: itemToStringValue as ((value: unknown) => string) | undefined,
          })
        : undefined,
    }),
    [enabled, items, itemToStringValue],
  );
  return (
    <AutocompleteAgentContext.Provider value={agentOptions}>
      <AutocompletePrimitive.Root {...props} />
    </AutocompleteAgentContext.Provider>
  );
}
AutocompleteRoot.displayName = 'AutocompleteRoot';

// ============================================================================
// Input
// ============================================================================

interface AutocompleteInputProps extends React.ComponentProps<typeof AutocompletePrimitive.Input> {}

const AutocompleteInput = React.forwardRef<HTMLInputElement, AutocompleteInputProps>((props, forwardedRef) => {
  const agentOptions = React.useContext(AutocompleteAgentContext);
  return (
    <AgentShadow primitive={agentInput} options={agentOptions}>
      {(agentRef) => (
        <HiddenFromAgent>
          <AutocompletePrimitive.Input {...props} ref={mergeRefs(agentRef, forwardedRef)} />
        </HiddenFromAgent>
      )}
    </AgentShadow>
  );
});
AutocompleteInput.displayName = 'AutocompleteInput';

// ============================================================================
// Trigger
// ============================================================================

interface AutocompleteTriggerProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.Trigger>,
  'render' | 'className'
> {
  className?: string;
}

function AutocompleteTrigger({ children, ...props }: AutocompleteTriggerProps) {
  return <AutocompletePrimitive.Trigger {...props} render={children as React.ReactElement} />;
}
AutocompleteTrigger.displayName = 'AutocompleteTrigger';

// ============================================================================
// Icon
// ============================================================================

interface AutocompleteIconProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.Icon>,
  'className' | 'render'
> {
  className?: string;
}

const AutocompleteIcon = React.forwardRef<HTMLDivElement, AutocompleteIconProps>((props, forwardedRef) => {
  const { className, ...iconProps } = props;
  return (
    <AutocompletePrimitive.Icon
      {...iconProps}
      ref={forwardedRef}
      className={classNames('fui-AutocompleteIcon', className)}
    />
  );
});
AutocompleteIcon.displayName = 'AutocompleteIcon';

// ============================================================================
// Clear
// ============================================================================

interface AutocompleteClearProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.Clear>,
  'render' | 'className'
> {
  className?: string;
}

function AutocompleteClear({ children, ...props }: AutocompleteClearProps) {
  return <AutocompletePrimitive.Clear {...props} render={children as React.ReactElement} />;
}
AutocompleteClear.displayName = 'AutocompleteClear';

// ============================================================================
// Content
// ============================================================================

interface AutocompleteContentProps
  extends
    Omit<React.ComponentProps<typeof AutocompletePrimitive.Popup>, 'className' | 'render' | 'style'>,
    AutocompleteContentOwnProps {
  className?: string;
  style?: React.CSSProperties;
  container?: React.ComponentProps<typeof AutocompletePrimitive.Portal>['container'];
  keepMounted?: React.ComponentProps<typeof AutocompletePrimitive.Portal>['keepMounted'];
  // Positioner props
  anchor?: React.ComponentProps<typeof AutocompletePrimitive.Positioner>['anchor'];
  side?: React.ComponentProps<typeof AutocompletePrimitive.Positioner>['side'];
  sideOffset?: React.ComponentProps<typeof AutocompletePrimitive.Positioner>['sideOffset'];
  align?: React.ComponentProps<typeof AutocompletePrimitive.Positioner>['align'];
  alignOffset?: React.ComponentProps<typeof AutocompletePrimitive.Positioner>['alignOffset'];
  collisionPadding?: React.ComponentProps<typeof AutocompletePrimitive.Positioner>['collisionPadding'];
}

const AutocompleteContent = (props: AutocompleteContentProps) => {
  const themeContext = useThemeContext();
  const {
    className,
    children,
    size = autocompleteContentPropDefs.size.default,
    color,
    variant = autocompleteContentPropDefs.variant.default,
    container,
    keepMounted,
    // Positioner props
    anchor,
    side = 'bottom',
    sideOffset = 4,
    align = 'start',
    alignOffset,
    collisionPadding = 10,
    ...contentProps
  } = props;
  const resolvedColor = color ?? themeContext.accentColor;

  return (
    <AutocompletePrimitive.Portal container={container} keepMounted={keepMounted}>
      <AutocompletePrimitive.Positioner
        className="fui-AutocompletePositioner"
        anchor={anchor}
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        collisionPadding={collisionPadding}
      >
        <Theme
          render={<AutocompletePrimitive.Popup />}
          data-accent-color={resolvedColor}
          {...contentProps}
          className={classNames(
            'fui-AutocompleteContent',
            'fui-BaseMenuContent',
            `fui-variant-${variant}`,
            className,
            `fui-r-size-${size}`,
          )}
        >
          <AutocompleteContentContext.Provider
            value={React.useMemo(() => ({ size, color: resolvedColor, variant }), [size, resolvedColor, variant])}
          >
            {children}
          </AutocompleteContentContext.Provider>
        </Theme>
      </AutocompletePrimitive.Positioner>
    </AutocompletePrimitive.Portal>
  );
};
AutocompleteContent.displayName = 'AutocompleteContent';

// ============================================================================
// List
// ============================================================================

interface AutocompleteListProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.List>,
  'className' | 'render'
> {
  className?: string;
}

const AutocompleteList = (props: AutocompleteListProps) => {
  const { className, ...listProps } = props;
  return <AutocompletePrimitive.List {...listProps} className={classNames('fui-AutocompleteList', className)} />;
};
AutocompleteList.displayName = 'AutocompleteList';

// ============================================================================
// Item
// ============================================================================

interface AutocompleteItemProps
  extends
    Omit<React.ComponentProps<typeof AutocompletePrimitive.Item>, 'className' | 'render'>,
    AutocompleteItemOwnProps {
  className?: string;
}

const AutocompleteItem = React.forwardRef<HTMLDivElement, AutocompleteItemProps>((props, forwardedRef) => {
  const { className, color, ...itemProps } = props;
  return (
    <AutocompletePrimitive.Item
      data-accent-color={color}
      {...itemProps}
      ref={forwardedRef}
      className={classNames('fui-AutocompleteItem', 'fui-BaseMenuItem', className)}
    />
  );
});
AutocompleteItem.displayName = 'AutocompleteItem';

// ============================================================================
// Group
// ============================================================================

interface AutocompleteGroupProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.Group>,
  'className' | 'render'
> {
  className?: string;
}

const AutocompleteGroup = (props: AutocompleteGroupProps) => {
  const { className, ...groupProps } = props;
  return (
    <AutocompletePrimitive.Group
      {...groupProps}
      className={classNames('fui-AutocompleteGroup', 'fui-BaseMenuGroup', className)}
    />
  );
};
AutocompleteGroup.displayName = 'AutocompleteGroup';

// ============================================================================
// GroupLabel
// ============================================================================

interface AutocompleteGroupLabelProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.GroupLabel>,
  'className' | 'render'
> {
  className?: string;
}

const AutocompleteGroupLabel = (props: AutocompleteGroupLabelProps) => {
  const { className, ...groupLabelProps } = props;
  return (
    <AutocompletePrimitive.GroupLabel
      {...groupLabelProps}
      className={classNames('fui-AutocompleteGroupLabel', 'fui-BaseMenuGroupLabel', className)}
    />
  );
};
AutocompleteGroupLabel.displayName = 'AutocompleteGroupLabel';

// ============================================================================
// Separator
// ============================================================================

interface AutocompleteSeparatorProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.Separator>,
  'className' | 'render'
> {
  className?: string;
}

const AutocompleteSeparator = (props: AutocompleteSeparatorProps) => {
  const { className, ...separatorProps } = props;
  return (
    <AutocompletePrimitive.Separator
      {...separatorProps}
      className={classNames('fui-AutocompleteSeparator', 'fui-BaseMenuSeparator', className)}
    />
  );
};
AutocompleteSeparator.displayName = 'AutocompleteSeparator';

// ============================================================================
// Row (for grid layouts)
// ============================================================================

interface AutocompleteRowProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.Row>,
  'className' | 'render'
> {
  className?: string;
}

const AutocompleteRow = React.forwardRef<HTMLDivElement, AutocompleteRowProps>((props, forwardedRef) => {
  const { className, ...rowProps } = props;
  return (
    <AutocompletePrimitive.Row
      {...rowProps}
      ref={forwardedRef}
      className={classNames('fui-AutocompleteRow', className)}
    />
  );
});
AutocompleteRow.displayName = 'AutocompleteRow';

// ============================================================================
// Empty
// ============================================================================

interface AutocompleteEmptyProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.Empty>,
  'className' | 'render'
> {
  className?: string;
}

const AutocompleteEmpty = (props: AutocompleteEmptyProps) => {
  const { className, ...emptyProps } = props;
  return <AutocompletePrimitive.Empty {...emptyProps} className={classNames('fui-AutocompleteEmpty', className)} />;
};
AutocompleteEmpty.displayName = 'AutocompleteEmpty';

// ============================================================================
// Status
// ============================================================================

interface AutocompleteStatusProps extends Omit<
  React.ComponentProps<typeof AutocompletePrimitive.Status>,
  'className' | 'render'
> {
  className?: string;
}

const AutocompleteStatus = (props: AutocompleteStatusProps) => {
  const { className, ...statusProps } = props;
  return <AutocompletePrimitive.Status {...statusProps} className={classNames('fui-AutocompleteStatus', className)} />;
};
AutocompleteStatus.displayName = 'AutocompleteStatus';

// ============================================================================
// Exports
// ============================================================================

export {
  AutocompleteClear as Clear,
  AutocompleteContent as Content,
  AutocompleteEmpty as Empty,
  AutocompleteGroup as Group,
  AutocompleteGroupLabel as GroupLabel,
  AutocompleteIcon as Icon,
  AutocompleteInput as Input,
  AutocompleteItem as Item,
  AutocompleteList as List,
  AutocompleteRoot as Root,
  AutocompleteRow as Row,
  AutocompleteSeparator as Separator,
  AutocompleteStatus as Status,
  AutocompleteTrigger as Trigger,
};

export type {
  AutocompleteRootActions as Actions,
  AutocompleteClearProps as ClearProps,
  AutocompleteContentProps as ContentProps,
  AutocompleteEmptyProps as EmptyProps,
  AutocompleteGroupLabelProps as GroupLabelProps,
  AutocompleteGroupProps as GroupProps,
  AutocompleteIconProps as IconProps,
  AutocompleteInputProps as InputProps,
  AutocompleteItemProps as ItemProps,
  AutocompleteListProps as ListProps,
  AutocompleteRootHighlightEventDetails as RootHighlightEventDetails,
  AutocompleteRootProps as RootProps,
  AutocompleteRowProps as RowProps,
  AutocompleteSeparatorProps as SeparatorProps,
  AutocompleteStatusProps as StatusProps,
  AutocompleteTriggerProps as TriggerProps,
};
