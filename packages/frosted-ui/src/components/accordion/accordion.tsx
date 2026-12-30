'use client';

import { Accordion as AccordionPrimitive } from '@base-ui/react/accordion';
import classNames from 'classnames';
import * as React from 'react';
import type { PropsWithoutColor } from '../../helpers';
import { AgentItem, AgentShadow, mergeRefs, useAgentEnabled } from '../../helpers/agent/agent-shadow';
import { agentAccordion } from '../../helpers/agent/kinds';

type BaseAccordionRootProps = React.ComponentProps<typeof AccordionPrimitive.Root>;
interface AccordionRootProps extends Omit<BaseAccordionRootProps, 'multiple'> {
  /** @deprecated Use `multiple` instead. Kept for backwards compatibility with radix-ui API. */
  type?: 'single' | 'multiple';
  multiple?: boolean;
}

const AccordionRoot = (props: AccordionRootProps) => {
  const { className, type, multiple, ...accordionRootProps } = props;
  // Support radix-ui's `type` prop for backwards compatibility
  const isMultiple = multiple ?? type === 'multiple';
  const agentOptions = React.useMemo(() => ({ multiple: isMultiple }), [isMultiple]);

  return (
    <AgentShadow primitive={agentAccordion} options={agentOptions}>
      {(agentRef) => (
        <AccordionPrimitive.Root
          className={classNames('fui-AccordionRoot', className)}
          multiple={isMultiple}
          {...accordionRootProps}
          ref={mergeRefs(agentRef, accordionRootProps.ref)}
        />
      )}
    </AgentShadow>
  );
};
AccordionRoot.displayName = 'Root';

// The trigger is what the agent clicks, so it binds as the section, under its item's value.
// A section without a value gets an id that only the agent sees.
const AccordionItemAgentContext = React.createContext<{ value: unknown; disabled?: boolean }>({ value: undefined });

interface AccordionItemProps extends PropsWithoutColor<typeof AccordionPrimitive.Item> {}

const AccordionItem = (props: AccordionItemProps) => {
  const { className, ...accordionItemProps } = props;
  const item = (
    <AccordionPrimitive.Item className={classNames('fui-AccordionItem', className)} {...accordionItemProps} />
  );

  return useAgentEnabled() ? (
    <AccordionItemAgent value={accordionItemProps.value} disabled={accordionItemProps.disabled}>
      {item}
    </AccordionItemAgent>
  ) : (
    item
  );
};
AccordionItem.displayName = 'Item';

// A `useId` shifts the ids React gives everything inside, base-ui's included, so only an item an
// agent can see makes one.
function AccordionItemAgent({
  value,
  disabled,
  children,
}: {
  value: unknown;
  disabled: boolean | undefined;
  children: React.ReactNode;
}) {
  const fallbackValue = React.useId();
  const agentContext = React.useMemo(
    () => ({ value: value ?? fallbackValue, disabled }),
    [value, fallbackValue, disabled],
  );
  return <AccordionItemAgentContext.Provider value={agentContext}>{children}</AccordionItemAgentContext.Provider>;
}

type AccordionTriggerProps = React.ComponentProps<typeof AccordionPrimitive.Trigger>;
const AccordionTrigger = (props: AccordionTriggerProps) => {
  const { className, children, ...accordionTriggerProps } = props;
  const item = React.useContext(AccordionItemAgentContext);
  return (
    <AccordionPrimitive.Header className="fui-AccordionHeader">
      <AgentItem group={agentAccordion} value={item.value} disabled={item.disabled}>
        {(agentRef) => (
          <AccordionPrimitive.Trigger
            className={classNames('fui-AccordionTrigger', 'fui-reset', className)}
            {...accordionTriggerProps}
            ref={mergeRefs(agentRef, accordionTriggerProps.ref)}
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
        )}
      </AgentItem>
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
