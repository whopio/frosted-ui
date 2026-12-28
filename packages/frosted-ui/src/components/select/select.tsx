'use client';

import { ScrollArea as ScrollAreaPrimitive } from '@base-ui/react/scroll-area';
import { Select as SelectPrimitive } from '@base-ui/react/select';
import classNames from 'classnames';
import * as React from 'react';

import { ThickCheckIcon } from '../../icons';
import { Theme } from '../../theme';
import { useButtonGroupContext } from '../button-group/button-group-context';
import { selectContentPropDefs, selectRootPropDefs, selectTriggerPropDefs } from './select.props';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { AgentPart, mergeRefs, useAgentHandle } from '../../helpers/agent/agent-shadow';
import { agentSelect, type AgentItem } from '../../helpers/agent/primitives';

type SelectRootOwnProps = GetPropDefTypes<typeof selectRootPropDefs>;

// Internal context for passing values from Root to children
interface SelectContextValue extends SelectRootOwnProps {
  // Store items for label lookup in trigger. Mirrors Base UI's broadened `items` type
  // (record, array of `{ value, label }`, or array of grouped items).
  itemsForLabelLookup?: SelectPrimitive.Root.Props<unknown>['items'];
  // Store itemToStringLabel for label lookup when items is not provided
  valueLabelFormatter?: (value: unknown) => string;
  agentHandle?: ReturnType<typeof useAgentHandle>;
}
const SelectContext = React.createContext<SelectContextValue>({});

type AgentSelectItem = AgentItem & { raw: unknown };

function toAgentItems(
  items: SelectPrimitive.Root.Props<unknown>['items'],
  itemToStringLabel?: (value: unknown) => string,
): AgentSelectItem[] {
  if (!items) return [];
  const entries: Array<{ value: unknown; label?: React.ReactNode }> = Array.isArray(items)
    ? (items as Array<{ value: unknown; label?: React.ReactNode; items?: unknown }>).flatMap((item) =>
        Array.isArray(item.items) ? (item.items as Array<{ value: unknown; label: React.ReactNode }>) : [item],
      )
    : Object.entries(items as Record<string, React.ReactNode>).map(([value, label]) => ({ value, label }));
  return entries
    .filter((entry) => entry.value != null)
    .map((entry) => ({
      value: typeof entry.value === 'string' ? entry.value : JSON.stringify(entry.value),
      label:
        typeof entry.label === 'string' ? entry.label : (itemToStringLabel?.(entry.value) ?? String(entry.value)),
      raw: entry.value,
    }));
}

function agentKeyOf(value: unknown, items: AgentSelectItem[]) {
  if (value == null) return null;
  return items.find((item) => Object.is(item.raw, value))?.value ?? (typeof value === 'string' ? value : null);
}

// Re-export Base UI types for consumers
type SelectRootChangeEventDetails = SelectPrimitive.Root.ChangeEventDetails;
type SelectRootChangeEventReason = SelectPrimitive.Root.ChangeEventReason;

// Conditional value type based on multiple prop
type SelectValue<Value, Multiple extends boolean | undefined> = Multiple extends true ? Value[] : Value;

interface SelectRootPropsBase<Value, Multiple extends boolean | undefined = false>
  extends Omit<SelectPrimitive.Root.Props<Value, Multiple>, 'className' | 'render'>, SelectContextValue {}

// Overloaded types for better inference
type SelectRootProps<Value = unknown, Multiple extends boolean | undefined = false> = SelectRootPropsBase<
  Value,
  Multiple
>;

function SelectRoot<Value = unknown, Multiple extends boolean | undefined = false>(
  props: SelectRootProps<Value, Multiple>,
) {
  const group = useButtonGroupContext();
  const {
    children,
    size = group?.size ?? selectRootPropDefs.size.default,
    items,
    itemToStringLabel,
    value: valueProp,
    defaultValue,
    onValueChange,
    ...rootProps
  } = props;

  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue ?? null);
  const value = valueProp !== undefined ? valueProp : uncontrolledValue;
  const handleValueChange = (next: unknown, details: SelectRootChangeEventDetails) => {
    (onValueChange as ((value: unknown, details: SelectRootChangeEventDetails) => void) | undefined)?.(next, details);
    if (valueProp === undefined) setUncontrolledValue(next as typeof uncontrolledValue);
  };

  const agentItems = React.useMemo(
    () => toAgentItems(items, itemToStringLabel as ((value: unknown) => string) | undefined),
    [items, itemToStringLabel],
  );
  const agentHandle = useAgentHandle(agentSelect, {
    value: props.multiple ? null : agentKeyOf(value, agentItems),
    items: agentItems.map(({ value, label }) => ({ value, label })),
    onValueChange: (key: string | null, details: unknown) => {
      const item = agentItems.find((entry) => entry.value === key);
      handleValueChange(item ? item.raw : null, details as SelectRootChangeEventDetails);
    },
  });

  return (
    <SelectPrimitive.Root
      items={items}
      itemToStringLabel={itemToStringLabel}
      {...(rootProps as SelectPrimitive.Root.Props<Value, Multiple>)}
      value={value as SelectPrimitive.Root.Props<Value, Multiple>['value']}
      onValueChange={handleValueChange as SelectPrimitive.Root.Props<Value, Multiple>['onValueChange']}
    >
      <SelectContext.Provider
        value={React.useMemo(
          () => ({
            size,
            itemsForLabelLookup: items,
            valueLabelFormatter: itemToStringLabel as ((value: unknown) => string) | undefined,
            agentHandle: props.multiple ? undefined : agentHandle,
          }),
          [size, items, itemToStringLabel, agentHandle, props.multiple],
        )}
      >
        {children}
      </SelectContext.Provider>
    </SelectPrimitive.Root>
  );
}
SelectRoot.displayName = 'SelectRoot';

type SelectTriggerOwnProps = GetPropDefTypes<typeof selectTriggerPropDefs>;
interface SelectTriggerProps
  extends
    Omit<PropsWithoutColor<typeof SelectPrimitive.Trigger>, 'render' | 'className' | 'children'>,
    SelectTriggerOwnProps {
  className?: string;
  placeholder?: React.ReactNode;
  /** Custom render function for the selected value. Useful for multiple selection. */
  renderValue?: React.ComponentProps<typeof SelectPrimitive.Value>['children'];
}

const SelectTrigger = (props: SelectTriggerProps) => {
  const group = useButtonGroupContext();
  const groupVariant = selectTriggerPropDefs.variant.values.find((value) => value === group?.variant);
  const {
    className,
    variant = groupVariant ?? selectTriggerPropDefs.variant.default,
    shape = group?.shape ?? selectTriggerPropDefs.shape.default,
    color = group?.color ?? selectTriggerPropDefs.color.default,
    placeholder,
    renderValue,
    ...triggerProps
  } = props;
  const { size, itemsForLabelLookup, valueLabelFormatter, agentHandle } = React.useContext(SelectContext);

  // Handle placeholder and renderValue: Base UI's Select.Value uses children as a render function
  // Per Base UI docs: placeholder is overridden by children if specified
  const valueChildren = React.useMemo(() => {
    // renderValue takes full control (matches Base UI: "placeholder is overridden by children if specified")
    if (renderValue) return renderValue;

    // If placeholder is provided, create a render function that handles label lookup
    if (placeholder) {
      return (value: unknown) => {
        // Use items for label lookup if available (checked BEFORE placeholder fallback)
        // This matches Base UI behavior where a null item's label overrides placeholder
        if (itemsForLabelLookup) {
          // items can be an array of { value, label } or a Record<string, label>
          if (Array.isArray(itemsForLabelLookup)) {
            const item = itemsForLabelLookup.find((i) => i.value === value);
            if (item?.label != null) return item.label;
          } else if (value != null) {
            // Record format: keys are values, values are labels (only for non-null keys)
            const label = (itemsForLabelLookup as Record<string, React.ReactNode>)[value as string];
            if (label != null) return label;
          }
        }

        // Fallback to placeholder if no value or no matching item found
        if (value == null) return placeholder;

        // Use itemToStringLabel if provided (for custom value-to-label conversion)
        if (valueLabelFormatter) return valueLabelFormatter(value);

        return String(value);
      };
    }

    return undefined;
  }, [renderValue, placeholder, itemsForLabelLookup, valueLabelFormatter]);

  return (
    <AgentPart handle={agentHandle} slot="root">
      {(agentRef) => (
        <SelectPrimitive.Trigger
          data-accent-color={color || (variant === 'surface' ? 'gray' : color)}
          {...triggerProps}
          ref={mergeRefs(agentRef, triggerProps.ref)}
          className={classNames(
            'fui-reset',
            'fui-SelectTrigger',
            className,
            `fui-r-size-${size}`,
            `fui-variant-${variant}`,
            `fui-shape-${shape}`,
          )}
        >
          <SelectPrimitive.Value className="fui-SelectTriggerValue">{valueChildren}</SelectPrimitive.Value>

          <SelectPrimitive.Icon>
            <svg className="fui-SelectIcon" xmlns="http://www.w3.org/2000/svg" viewBox="3.25 5.25 9.5 5.5" fill="none">
              <path
                d="M4 6L8 10L12 6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
      )}
    </AgentPart>
  );
};
SelectTrigger.displayName = 'SelectTrigger';

type SelectContentOwnProps = GetPropDefTypes<typeof selectContentPropDefs>;
interface SelectContentProps
  extends
    Omit<React.ComponentProps<typeof SelectPrimitive.Popup>, 'className' | 'render' | 'style'>,
    SelectContentOwnProps {
  className?: string;
  style?: React.CSSProperties;
  container?: React.ComponentProps<typeof SelectPrimitive.Portal>['container'];
  /** @deprecated Use alignItemWithTrigger={false} instead */
  position?: 'item-aligned' | 'popper';
  /** Whether to align the selected item with the trigger (native select-like behavior). Default: true */
  alignItemWithTrigger?: boolean;
  side?: React.ComponentProps<typeof SelectPrimitive.Positioner>['side'];
  sideOffset?: React.ComponentProps<typeof SelectPrimitive.Positioner>['sideOffset'];
  align?: React.ComponentProps<typeof SelectPrimitive.Positioner>['align'];
  alignOffset?: React.ComponentProps<typeof SelectPrimitive.Positioner>['alignOffset'];
  collisionPadding?: React.ComponentProps<typeof SelectPrimitive.Positioner>['collisionPadding'];
}

const SelectContent = (props: SelectContentProps) => {
  const {
    className,
    children,
    highContrast = selectContentPropDefs.highContrast.default,
    container,
    position,
    alignItemWithTrigger: alignItemWithTriggerProp,
    side = 'bottom',
    sideOffset = 4,
    align = 'start',
    alignOffset,
    collisionPadding = 10,
    ...popupProps
  } = props;
  const { size } = React.useContext(SelectContext);

  // Handle deprecated position prop
  const alignItemWithTrigger = alignItemWithTriggerProp ?? (position === 'popper' ? false : true);

  return (
    <SelectPrimitive.Portal container={container}>
      <SelectPrimitive.Positioner
        className="fui-SelectPositioner"
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        collisionPadding={collisionPadding}
        alignItemWithTrigger={alignItemWithTrigger}
      >
        <Theme
          render={<SelectPrimitive.Popup />}
          {...popupProps}
          className={classNames(
            { 'fui-PopperContent': !alignItemWithTrigger },
            'fui-SelectContent',
            className,
            `fui-r-size-${size}`,
            { 'fui-high-contrast': highContrast },
          )}
        >
          <ScrollAreaPrimitive.Root className="fui-ScrollAreaRoot">
            <SelectPrimitive.List
              render={<ScrollAreaPrimitive.Viewport className="fui-ScrollAreaViewport" tabIndex={undefined} />}
            >
              <ScrollAreaPrimitive.Content>
                <div className="fui-SelectViewport">{children}</div>
              </ScrollAreaPrimitive.Content>
            </SelectPrimitive.List>
            <ScrollAreaPrimitive.Scrollbar
              orientation="vertical"
              className="fui-ScrollAreaScrollbar fui-r-size-1"
              data-type="auto"
            >
              <ScrollAreaPrimitive.Thumb className="fui-ScrollAreaThumb" />
            </ScrollAreaPrimitive.Scrollbar>
          </ScrollAreaPrimitive.Root>
        </Theme>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
};
SelectContent.displayName = 'SelectContent';

interface SelectItemProps extends Omit<React.ComponentProps<typeof SelectPrimitive.Item>, 'className' | 'render'> {
  className?: string;
}

const SelectItem = (props: SelectItemProps) => {
  const { className, children, ...itemProps } = props;
  return (
    <SelectPrimitive.Item {...itemProps} className={classNames('fui-SelectItem', className)}>
      <SelectPrimitive.ItemIndicator className="fui-SelectItemIndicator">
        <ThickCheckIcon className="fui-SelectItemIndicatorIcon" />
      </SelectPrimitive.ItemIndicator>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
};
SelectItem.displayName = 'SelectItem';

interface SelectGroupProps extends Omit<React.ComponentProps<typeof SelectPrimitive.Group>, 'className' | 'render'> {
  className?: string;
}

const SelectGroup = (props: SelectGroupProps) => (
  <SelectPrimitive.Group {...props} className={classNames('fui-SelectGroup', props.className)} />
);
SelectGroup.displayName = 'SelectGroup';

interface SelectGroupLabelProps extends Omit<
  React.ComponentProps<typeof SelectPrimitive.GroupLabel>,
  'className' | 'render'
> {
  className?: string;
}

const SelectGroupLabel = (props: SelectGroupLabelProps) => (
  <SelectPrimitive.GroupLabel {...props} className={classNames('fui-SelectLabel', props.className)} />
);
SelectGroupLabel.displayName = 'SelectGroupLabel';

interface SelectSeparatorProps extends Omit<
  React.ComponentProps<typeof SelectPrimitive.Separator>,
  'className' | 'render'
> {
  className?: string;
}

const SelectSeparator = (props: SelectSeparatorProps) => (
  <SelectPrimitive.Separator {...props} className={classNames('fui-SelectSeparator', props.className)} />
);
SelectSeparator.displayName = 'SelectSeparator';

export {
  SelectContent as Content,
  SelectGroup as Group,
  SelectGroupLabel as GroupLabel,
  SelectItem as Item,
  SelectRoot as Root,
  SelectSeparator as Separator,
  SelectTrigger as Trigger,
};

export type {
  SelectContentProps as ContentProps,
  SelectGroupLabelProps as GroupLabelProps,
  SelectGroupProps as GroupProps,
  SelectItemProps as ItemProps,
  SelectRootChangeEventDetails as RootChangeEventDetails,
  SelectRootChangeEventReason as RootChangeEventReason,
  SelectRootProps as RootProps,
  SelectValue,
  SelectSeparatorProps as SeparatorProps,
  SelectTriggerProps as TriggerProps,
};
