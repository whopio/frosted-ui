'use client';

import * as React from 'react';
import { Drawer as DrawerPrimitive } from 'vaul-base';

import classNames from 'classnames';
import {
  AgentPopupScope,
  AgentSlot,
  AgentTrigger,
  mergeRefs,
  useAgentEnabled,
  useAgentFocus,
  useAgentOpen,
} from '../../helpers/agent/agent-shadow';
import { agentDrawer } from '../../helpers/agent/kinds';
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
type SheetAgent = { close: SheetElement; actions: { current: { close: () => void } } };
const SheetAgentContext = React.createContext<SheetAgent | null>(null);

function useSheetAgent({
  open,
  defaultOpen,
  onOpenChange,
}: Pick<SheetRootProps, 'open' | 'defaultOpen' | 'onOpenChange'>) {
  const [sheet] = React.useState<SheetAgent>(() => {
    const close = createSheetElement();
    return { close, actions: { current: { close: () => close.el?.click() } } };
  });
  const agent = useAgentOpen(agentDrawer, { open, defaultOpen, onOpenChange, actionsRef: sheet.actions });
  const provide = (root: React.ReactElement) => (
    <AgentPopupScope kind={agentDrawer} popup={agent}>
      <SheetAgentContext.Provider value={sheet}>{root}</SheetAgentContext.Provider>
    </AgentPopupScope>
  );
  return { provide, onOpenChange: agent.onOpenChange };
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
  if (!sheet) {
    const { children, ...rest } = props;
    return <DrawerPrimitive.Trigger {...rest} render={children} />;
  }
  return <AgentSheetTrigger {...props} />;
};
SheetTrigger.displayName = 'SheetTrigger';

function AgentSheetTrigger({ children, ...props }: SheetTriggerProps) {
  return (
    <AgentTrigger kind={agentDrawer}>
      {(agentRef) => (
        <DrawerPrimitive.Trigger
          {...props}
          ref={mergeRefs(agentRef, props.ref as React.Ref<HTMLButtonElement>)}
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
  const focus = useAgentFocus(agentDrawer, props.finalFocus);
  return (
    <SheetPortal>
      <>
        <Theme render={<SheetOverlay />} />
        <AgentSlot kind={agentDrawer} slot="content">
          {(agentRef) => (
            <Theme
              render={<DrawerPrimitive.Content ref={mergeRefs<HTMLDivElement>(agentRef, focus.ref)} />}
              className={classNames('fui-SheetContent', className)}
              onKeyDownCapture={handleKeyDown}
              {...props}
              {...focus.props}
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
