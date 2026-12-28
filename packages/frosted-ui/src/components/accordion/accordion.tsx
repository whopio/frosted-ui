'use client';

import { Accordion as AccordionPrimitive } from '@base-ui/react/accordion';
import classNames from 'classnames';
import * as React from 'react';
import type { PropsWithoutColor } from '../../helpers';
import {
  agentKey,
  AgentPart,
  mergeRefs,
  useAgentHandle,
  useAgentItems,
  useRegisterAgentItem,
  type RegisterItem,
} from '../../helpers/agent/agent-shadow';
import { agentAccordion } from '../../helpers/agent/primitives';

type BaseAccordionRootProps = React.ComponentProps<typeof AccordionPrimitive.Root>;
interface AccordionRootProps extends Omit<BaseAccordionRootProps, 'multiple'> {
  /** @deprecated Use `multiple` instead. Kept for backwards compatibility with radix-ui API. */
  type?: 'single' | 'multiple';
  multiple?: boolean;
}

type AccordionValueChange = NonNullable<BaseAccordionRootProps['onValueChange']>;
type AccordionValue = Parameters<AccordionValueChange>[0];

const AccordionAgentContext = React.createContext<RegisterItem | undefined>(undefined);
const AccordionItemValueContext = React.createContext<unknown>(undefined);

const AccordionRoot = (props: AccordionRootProps) => {
  const { className, type, multiple, value: valueProp, defaultValue, onValueChange, ...accordionRootProps } = props;
  // Support radix-ui's `type` prop for backwards compatibility
  const isMultiple = multiple ?? type === 'multiple';
  const [uncontrolledValue, setUncontrolledValue] = React.useState<AccordionValue>(defaultValue ?? []);
  const value = valueProp ?? uncontrolledValue;
  const handleValueChange: AccordionValueChange = (next, details) => {
    onValueChange?.(next, details);
    if (valueProp === undefined) setUncontrolledValue(next);
  };
  const items = useAgentItems();
  const handle = useAgentHandle(agentAccordion, {
    value: value.map(agentKey),
    multiple: isMultiple,
    items: items.items,
    onValueChange: (keys: string[], details: unknown) =>
      handleValueChange(keys.map(items.rawOf), details as Parameters<AccordionValueChange>[1]),
  });

  return (
    <AccordionAgentContext.Provider value={items.register}>
      <AgentPart handle={handle} slot="root">
        {(agentRef) => (
          <AccordionPrimitive.Root
            className={classNames('fui-AccordionRoot', className)}
            multiple={isMultiple}
            {...accordionRootProps}
            ref={mergeRefs(agentRef as React.Ref<HTMLDivElement>, accordionRootProps.ref)}
            value={value}
            onValueChange={handleValueChange}
          />
        )}
      </AgentPart>
    </AccordionAgentContext.Provider>
  );
};
AccordionRoot.displayName = 'Root';

interface AccordionItemProps extends PropsWithoutColor<typeof AccordionPrimitive.Item> {}

const AccordionItem = (props: AccordionItemProps) => {
  const { className, value: valueProp, ...accordionItemProps } = props;
  // The agent opens a section by its value, so every item gets one.
  const fallbackValue = React.useId();
  const value = valueProp ?? fallbackValue;

  return (
    <AccordionItemValueContext.Provider value={value}>
      <AccordionPrimitive.Item
        className={classNames('fui-AccordionItem', className)}
        {...accordionItemProps}
        value={value}
      />
    </AccordionItemValueContext.Provider>
  );
};
AccordionItem.displayName = 'Item';

type AccordionTriggerProps = React.ComponentProps<typeof AccordionPrimitive.Trigger>;
const AccordionTrigger = (props: AccordionTriggerProps) => {
  const { className, children, ...accordionTriggerProps } = props;
  const register = React.useContext(AccordionAgentContext);
  const value = React.useContext(AccordionItemValueContext);
  const itemRef = useRegisterAgentItem(register, value, children);
  return (
    <AccordionPrimitive.Header className="fui-AccordionHeader">
      <AccordionPrimitive.Trigger
        className={classNames('fui-AccordionTrigger', 'fui-reset', className)}
        {...accordionTriggerProps}
        ref={mergeRefs(itemRef as React.Ref<HTMLButtonElement>, accordionTriggerProps.ref)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="fui-AccordionTriggerIcon"
        >
          <path
            d="M6 12L9.64645 8.35355C9.84171 8.15829 10.1583 8.15829 10.3536 8.35355L14 12"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>

        {children}
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
};
AccordionTrigger.displayName = 'AccordionTrigger';

type AccordionContentProps = React.ComponentProps<typeof AccordionPrimitive.Panel>;
const AccordionContent = ({ className, children, keepMounted = true, ...props }: AccordionContentProps) => (
  <AccordionPrimitive.Panel className="fui-AccordionContent" keepMounted={keepMounted} {...props}>
    <div className={classNames('fui-AccordionContentInner', className)}>{children}</div>
  </AccordionPrimitive.Panel>
);
AccordionContent.displayName = 'AccordionContent';

export { AccordionContent as Content, AccordionItem as Item, AccordionRoot as Root, AccordionTrigger as Trigger };

export type {
  AccordionContentProps as ContentProps,
  AccordionItemProps as ItemProps,
  AccordionRootProps as RootProps,
  AccordionTriggerProps as TriggerProps,
};
