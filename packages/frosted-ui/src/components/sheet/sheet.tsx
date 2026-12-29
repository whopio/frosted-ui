'use client';

import * as React from 'react';
import { Drawer as DrawerPrimitive } from 'vaul-base';

import classNames from 'classnames';
import {
  AgentScopeProvider,
  AgentSlot,
  AgentTrigger,
  mergeRefs,
  useAgentEnabled,
  useAgentHandle,
} from '../../helpers/agent/agent-shadow';
import { agentDrawer } from '../../helpers/agent/kinds';
import { useIsomorphicLayoutEffect } from '../../helpers/use-isomorphic-layout-effect';
import { Theme } from '../../theme';
import { Heading } from '../heading';
import { Text, type TextProps } from '../text';

type SheetElement = { el: HTMLElement | null; ref: (el: HTMLElement | null) => void };

function createSheetElement(): SheetElement {
  const element: SheetElement = { el: null, ref: (el) => (element.el = el) };
  return element;
}

// vaul runs `onClose`, `onAnimationEnd` and scales a parent sheet back only for changes base-ui
// reports to it, and it hands base-ui nothing to change but its trigger and close buttons. So the
// agent opens a sheet with its trigger and closes it with a hidden close button, as a person would.
type SheetAgent = { triggers: Set<SheetElement>; close: SheetElement };
const SheetAgentContext = React.createContext<SheetAgent | null>(null);

function useSheetAgent({
  open,
  defaultOpen,
  onOpenChange,
}: Pick<SheetRootProps, 'open' | 'defaultOpen' | 'onOpenChange'>) {
  const [sheet] = React.useState<SheetAgent>(() => ({ triggers: new Set(), close: createSheetElement() }));
  const [seen, setSeen] = React.useState(defaultOpen ?? false);
  const current = open ?? seen;
  const handle = useAgentHandle(agentDrawer, {
    open: current,
    onOpenChange: (next: boolean) => {
      if (next === current) return;
      const triggers = [...sheet.triggers].map((trigger) => trigger.el);
      const button = next ? triggers.find((el) => el?.isConnected) : sheet.close.el;
      button?.click();
    },
  });
  const provide = (root: React.ReactElement) => (
    <AgentScopeProvider kind={agentDrawer} handle={handle}>
      <SheetAgentContext.Provider value={sheet}>{root}</SheetAgentContext.Provider>
    </AgentScopeProvider>
  );
  const handleOpenChange = (next: boolean) => {
    setSeen(next);
    onOpenChange?.(next);
  };
  return { provide, onOpenChange: handleOpenChange };
}

type SheetRootProps = Omit<
  React.ComponentProps<typeof DrawerPrimitive.Root>,
  | 'direction'
  // TODO: add support for snap points
  | 'shouldScaleBackground'
  | 'fadeFromIndex'
  | 'snapPoints'
  | 'activeSnapPoint'
>;

const SheetRoot = (props: SheetRootProps) =>
  useAgentEnabled() ? <AgentSheetRoot {...props} /> : <DrawerPrimitive.Root {...props} />;
SheetRoot.displayName = 'SheetRoot';

function AgentSheetRoot(props: SheetRootProps) {
  const agent = useSheetAgent(props);
  return agent.provide(<DrawerPrimitive.Root {...props} onOpenChange={agent.onOpenChange} />);
}

type SheetNestedRootProps = Omit<
  React.ComponentProps<typeof DrawerPrimitive.NestedRoot>,
  | 'direction'
  // TODO: add support for snap points
  | 'shouldScaleBackground'
  | 'fadeFromIndex'
  | 'snapPoints'
  | 'activeSnapPoint'
>;

const SheetNestedRoot = (props: SheetNestedRootProps) =>
  useAgentEnabled() ? <AgentSheetNestedRoot {...props} /> : <DrawerPrimitive.NestedRoot {...props} />;
SheetNestedRoot.displayName = 'SheetNestedRoot';

function AgentSheetNestedRoot(props: SheetNestedRootProps) {
  const agent = useSheetAgent(props);
  return agent.provide(<DrawerPrimitive.NestedRoot {...props} onOpenChange={agent.onOpenChange} />);
}

interface SheetTriggerProps extends Omit<React.ComponentProps<typeof DrawerPrimitive.Trigger>, 'render' | 'className'> {
  className?: string;
  children: React.ReactElement;
}
const SheetTrigger = (props: SheetTriggerProps) => {
  const sheet = React.useContext(SheetAgentContext);
  if (!sheet) return <DrawerPrimitive.Trigger {...props} render={props.children} />;
  return <AgentSheetTrigger {...props} sheet={sheet} />;
};
SheetTrigger.displayName = 'SheetTrigger';

function AgentSheetTrigger({ sheet, children, ...props }: SheetTriggerProps & { sheet: SheetAgent }) {
  const [trigger] = React.useState(createSheetElement);
  useIsomorphicLayoutEffect(() => {
    sheet.triggers.add(trigger);
    return () => {
      sheet.triggers.delete(trigger);
    };
  }, [sheet, trigger]);
  return (
    <AgentTrigger kind={agentDrawer}>
      {(agentRef) => (
        <DrawerPrimitive.Trigger
          {...props}
          ref={mergeRefs(trigger.ref, mergeRefs(agentRef, props.ref as React.Ref<HTMLButtonElement>))}
          render={children}
        />
      )}
    </AgentTrigger>
  );
}

interface SheetCloseProps extends Omit<React.ComponentProps<typeof DrawerPrimitive.Close>, 'render' | 'className'> {
  className?: string;
  children: React.ReactElement;
}
const SheetClose = ({ children, ...props }: SheetCloseProps) => <DrawerPrimitive.Close {...props} render={children} />;
SheetClose.displayName = 'SheetClose';

const SheetPortal = DrawerPrimitive.Portal as React.ComponentType<{ children?: React.ReactNode }>;

interface SheetOverlayProps extends React.ComponentProps<typeof DrawerPrimitive.Overlay> {}

const SheetOverlay = ({ className, ...props }: SheetOverlayProps) => (
  <DrawerPrimitive.Overlay className={classNames('fui-SheetOverlay', className)} {...props} />
);
SheetOverlay.displayName = 'SheetOverlay';

interface SheetContentProps extends Omit<
  React.ComponentProps<typeof DrawerPrimitive.Content>,
  'className' | 'render' | 'style'
> {
  className?: string;
  style?: React.CSSProperties;
}

const SheetContent = ({ className, children, ...props }: SheetContentProps) => {
  // Stop keyboard events from propagating to parent floating UI components (e.g., DropdownMenu).
  // This prevents the menu's typeahead from capturing keystrokes when typing in sheet inputs.
  const handleKeyDown = React.useCallback((event: React.KeyboardEvent) => {
    event.stopPropagation();
  }, []);
  const sheet = React.useContext(SheetAgentContext);
  return (
    <SheetPortal>
      <>
        <Theme render={<SheetOverlay />} />
        <AgentSlot kind={agentDrawer} slot="content">
          {(agentRef) => (
            <Theme
              render={<DrawerPrimitive.Content ref={agentRef} />}
              className={classNames('fui-SheetContent', className)}
              onKeyDownCapture={handleKeyDown}
              {...props}
            >
              <div className="fui-SheetContentHandle" />
              {children}
              {sheet && (
                <DrawerPrimitive.Close ref={sheet.close.ref} hidden tabIndex={-1} aria-hidden data-agent-hidden="" />
              )}
            </Theme>
          )}
        </AgentSlot>
      </>
    </SheetPortal>
  );
};
SheetContent.displayName = 'SheetContent';

type SheetHeaderProps = React.ComponentProps<'div'>;
const SheetHeader = ({ children, className, ...props }: SheetHeaderProps) => (
  <div className={classNames('fui-SheetHeader', className)} {...props}>
    {children}
  </div>
);
SheetHeader.displayName = 'SheetHeader';

type SheetBodyProps = React.ComponentProps<'div'>;
const SheetBody = ({ children, className, ...props }: SheetBodyProps) => (
  <div className={classNames('fui-SheetBody', className)} {...props}>
    {children}
  </div>
);
SheetBody.displayName = 'SheetBody';

const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={classNames('fui-SheetFooter', className)} {...props} />
);
SheetFooter.displayName = 'SheetFooter';

type SheetTitleProps = React.ComponentProps<typeof Heading>;

const SheetTitle = ({ size = '5', weight = 'bold', ...props }: SheetTitleProps) => {
  return (
    <AgentSlot kind={agentDrawer} slot="title">
      {(agentRef) => (
        <DrawerPrimitive.Title ref={agentRef} render={<Heading weight={weight} size={size} {...props} />} />
      )}
    </AgentSlot>
  );
};
SheetTitle.displayName = 'SheetTitle';

type SheetDescriptionProps = TextProps;

const SheetDescription = ({ size = '3', weight = 'regular', ...props }: SheetDescriptionProps) => {
  return (
    <AgentSlot kind={agentDrawer} slot="description">
      {(agentRef) => (
        <DrawerPrimitive.Description
          ref={agentRef}
          render={<Text render={<p />} size={size} weight={weight} {...props} />}
        />
      )}
    </AgentSlot>
  );
};
SheetDescription.displayName = 'SheetDescription';

export {
  SheetBody as Body,
  SheetClose as Close,
  SheetContent as Content,
  SheetDescription as Description,
  SheetHeader as Header,
  SheetNestedRoot as NestedRoot,
  SheetRoot as Root,
  SheetTitle as Title,
  SheetTrigger as Trigger,
};

export type {
  SheetBodyProps as BodyProps,
  SheetCloseProps as CloseProps,
  SheetContentProps as ContentProps,
  SheetDescriptionProps as DescriptionProps,
  SheetHeaderProps as HeaderProps,
  SheetNestedRootProps as NestedRootProps,
  SheetRootProps as RootProps,
  SheetTitleProps as TitleProps,
  SheetTriggerProps as TriggerProps,
};
