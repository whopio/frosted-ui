'use client';

import { Radio as RadioPrimitive } from '@base-ui/react/radio';
import { RadioGroup as RadioButtonGroupPrimitive } from '@base-ui/react/radio-group';
import classNames from 'classnames';
import * as React from 'react';

import { radioButtonGroupPropDefs } from './radio-button-group.props';

import { type GetPropDefTypes } from '../../helpers';
import {
  AgentPart,
  mergeRefs,
  useAgentChoice,
  useRegisterAgentItem,
  type RegisterItem,
} from '../../helpers/agent/agent-shadow';
import { agentRadio } from '../../helpers/agent/kinds';
import { useIsomorphicLayoutEffect } from '../../helpers/use-isomorphic-layout-effect';

type RadioButtonGroupOwnProps = GetPropDefTypes<typeof radioButtonGroupPropDefs>;

type RadioButtonGroupContextValue = RadioButtonGroupOwnProps & { registerAgentItem?: RegisterItem };
const RadioButtonGroupContext = React.createContext<RadioButtonGroupContextValue>({});

interface RadioButtonGroupRootProps<Value = unknown>
  extends Omit<RadioButtonGroupPrimitive.Props<Value>, 'className' | 'style' | 'render'>, RadioButtonGroupOwnProps {
  className?: string;
  style?: React.CSSProperties;
}

function RadioButtonGroupRoot<Value = unknown>(props: RadioButtonGroupRootProps<Value>) {
  const {
    className,
    color = radioButtonGroupPropDefs.color.default,
    highContrast = radioButtonGroupPropDefs.highContrast.default,
    children,
    value: valueProp,
    defaultValue,
    onValueChange,
    ...rootProps
  } = props;
  const agent = useAgentChoice<Value | null, RadioButtonGroupPrimitive.ChangeEventDetails>(
    agentRadio,
    {
      value: valueProp,
      defaultValue,
      onValueChange: onValueChange as (
        value: Value | null,
        details: RadioButtonGroupPrimitive.ChangeEventDetails,
      ) => void,
    },
    null,
  );
  const contextValue = React.useMemo(
    () => ({ color, highContrast, registerAgentItem: agent.register }),
    [color, highContrast, agent.register],
  );
  return (
    <AgentPart handle={agent.handle} slot="root">
      {(agentRef) => (
        <RadioButtonGroupPrimitive
          data-accent-color={color}
          {...(rootProps as RadioButtonGroupPrimitive.Props<Value>)}
          ref={mergeRefs(agentRef as React.Ref<HTMLDivElement>, rootProps.ref)}
          value={agent.value as Value}
          defaultValue={agent.defaultValue as Value}
          onValueChange={agent.onValueChange as RadioButtonGroupPrimitive.Props<Value>['onValueChange']}
          className={classNames('fui-RadioButtonGroupRoot', className, { 'fui-high-contrast': highContrast })}
        >
          <RadioButtonGroupContext.Provider value={contextValue}>{children}</RadioButtonGroupContext.Provider>
        </RadioButtonGroupPrimitive>
      )}
    </AgentPart>
  );
}
RadioButtonGroupRoot.displayName = 'RadioButtonGroupRoot';

interface RadioButtonGroupItemProps extends Omit<
  React.ComponentProps<typeof RadioPrimitive.Root>,
  'className' | 'style' | 'render'
> {
  className?: string;
  style?: React.CSSProperties;
}

const RadioButtonGroupItem = (props: RadioButtonGroupItemProps) => {
  const { children, className, style, ...itemProps } = props;
  const { registerAgentItem } = React.useContext(RadioButtonGroupContext);
  const itemRef = useRegisterAgentItem(registerAgentItem, itemProps.value, children);

  const updatedChildren = addOverlayToChildren(children);
  return (
    <RadioPrimitive.Root
      style={style}
      {...itemProps}
      ref={mergeRefs(itemRef, itemProps.ref)}
      className={classNames('fui-reset', 'fui-RadioButtonGroupButton', 'fui-RadioButtonGroupItem', className)}
      render={updatedChildren as React.ReactElement}
    />
  );
};
RadioButtonGroupItem.displayName = 'RadioButtonGroupItem';

interface RadioButtonGroupIconProps extends Omit<React.ComponentProps<'div'>, 'children' | 'color'> {}

const RadioButtonGroupIcon = (props: RadioButtonGroupIconProps) => {
  const { color, highContrast } = React.useContext(RadioButtonGroupContext);

  const { className, ...itemProps } = props;
  return (
    <div
      data-accent-color={color}
      className={classNames('fui-RadioButtonGroupIcon', { 'fui-high-contrast': highContrast }, className)}
      aria-hidden
      {...itemProps}
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path
          d="M6 10.5L8.5 13L14 7.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
RadioButtonGroupIcon.displayName = 'RadioButtonGroupIcon';

const addOverlayToChildren = (children: React.ReactNode): React.ReactNode => {
  if (React.Children.count(children) === 1) {
    const child = React.Children.only(children) as React.ReactElement<
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      string | React.JSXElementConstructor<any>
    >;
    return React.cloneElement(
      child,
      {},
      React.Children.toArray(child.props.children).concat(<RadioButtonGroupOverlay key="radio-button-group-overlay" />),
    );
  }
  return children;
};

const RadioButtonGroupOverlay = () => {
  const ref = React.useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const parentElement = ref.current?.parentElement;
    if (!parentElement) return;
    const parentElementComputedStyles = getComputedStyle(parentElement);
    ref.current?.style.setProperty('--parent-border-width', parentElementComputedStyles.borderWidth);
    ref.current?.style.setProperty('--parent-border-radius', parentElementComputedStyles.borderRadius);
  }, [ref]);

  return <div ref={ref} className="fui-RadioButtonGroupOverlay" aria-hidden />;
};

/** Re-export types from Base UI for typing onValueChange handlers */
type ChangeEventDetails = RadioButtonGroupPrimitive.ChangeEventDetails;
type ChangeEventReason = RadioButtonGroupPrimitive.ChangeEventReason;

export { RadioButtonGroupIcon as Icon, RadioButtonGroupItem as Item, RadioButtonGroupRoot as Root };
export type {
  ChangeEventDetails,
  ChangeEventReason,
  RadioButtonGroupIconProps as IconProps,
  RadioButtonGroupItemProps as ItemProps,
  RadioButtonGroupRootProps as RootProps,
};
