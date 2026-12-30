'use client';

import { AlertDialog as AlertDialogPrimitive, AlertDialogRootActions } from '@base-ui/react/alert-dialog';
import classNames from 'classnames';
import * as React from 'react';
import { Theme } from '../../theme';
import { Heading } from '../heading';
import { Text } from '../text';
import { alertDialogContentPropDefs } from './alert-dialog.props';

import type { GetPropDefTypes } from '../../helpers';
import type { TextProps } from '../text';
import {
  AgentPopupScope,
  AgentSlot,
  AgentTrigger,
  mergeRefs,
  useAgentFocus,
  useAgentOpen,
} from '../../helpers/agent/agent-shadow';
import { agentAlertDialog } from '../../helpers/agent/kinds';

// Handle type - extracts the return type of createHandle with a generic
type AlertDialogHandle<T = unknown> = ReturnType<typeof AlertDialogPrimitive.createHandle<T>>;

// Root - generic to infer payload type from handle
type AlertDialogRootOwnProps = Omit<
  React.ComponentProps<typeof AlertDialogPrimitive.Root>,
  'className' | 'render' | 'children' | 'handle'
>;
interface AlertDialogRootProps<T = unknown> extends AlertDialogRootOwnProps {
  children?: React.ReactNode | ((props: { payload: T | undefined }) => React.ReactNode);
  handle?: AlertDialogHandle<T>;
}

function AlertDialogRoot<T = unknown>(props: AlertDialogRootProps<T>) {
  const { open, defaultOpen, onOpenChange, actionsRef, ...rootProps } = props;
  const agent = useAgentOpen(agentAlertDialog, { open, defaultOpen, onOpenChange, actionsRef, handle: props.handle });
  return (
    <AgentPopupScope kind={agentAlertDialog} popup={agent}>
      <AlertDialogPrimitive.Root
        {...(rootProps as React.ComponentProps<typeof AlertDialogPrimitive.Root>)}
        open={agent.open}
        defaultOpen={agent.defaultOpen}
        onOpenChange={agent.onOpenChange}
        actionsRef={agent.actionsRef}
      />
    </AgentPopupScope>
  );
}
AlertDialogRoot.displayName = 'AlertDialogRoot';

// Trigger - generic to infer payload type from handle
interface AlertDialogTriggerProps<T = unknown> extends Omit<
  React.ComponentProps<typeof AlertDialogPrimitive.Trigger>,
  'render' | 'className' | 'handle' | 'payload'
> {
  className?: string;
  handle?: AlertDialogHandle<T>;
  payload?: T;
}

function AlertDialogTrigger<T = unknown>({ children, ...props }: AlertDialogTriggerProps<T>) {
  return (
    <AgentTrigger kind={agentAlertDialog} handle={props.handle} withPayload={props.payload !== undefined}>
      {(agentRef) => (
        <AlertDialogPrimitive.Trigger
          {...(props as React.ComponentProps<typeof AlertDialogPrimitive.Trigger>)}
          ref={mergeRefs(agentRef, props.ref)}
          render={children as React.ReactElement}
        />
      )}
    </AgentTrigger>
  );
}
AlertDialogTrigger.displayName = 'AlertDialogTrigger';

// Content
type AlertDialogContentOwnProps = GetPropDefTypes<typeof alertDialogContentPropDefs>;

type AlertDialogContentContextValue = {
  size: AlertDialogContentOwnProps['size'];
};
const AlertDialogContentContext = React.createContext<AlertDialogContentContextValue>({
  size: alertDialogContentPropDefs.size.default,
});

type PopupProps = React.ComponentProps<typeof AlertDialogPrimitive.Popup>;
type PortalProps = React.ComponentProps<typeof AlertDialogPrimitive.Portal>;

interface AlertDialogContentProps
  extends Omit<PopupProps, 'className' | 'render' | 'style'>, AlertDialogContentOwnProps {
  className?: string;
  style?: React.CSSProperties;
  container?: PortalProps['container'];
  keepMounted?: PortalProps['keepMounted'];
}

const AlertDialogContent = (props: AlertDialogContentProps) => {
  const {
    className,
    children,
    keepMounted,
    container,
    size = alertDialogContentPropDefs.size.default,
    ...popupProps
  } = props;

  // Stop keyboard events from propagating to parent floating UI components (e.g., DropdownMenu).
  // This prevents the menu's typeahead from capturing keystrokes when typing in alert dialog inputs.
  const handleKeyDown = React.useCallback((event: React.KeyboardEvent) => {
    event.stopPropagation();
  }, []);
  const contextValue = React.useMemo(() => ({ size }), [size]);
  const focus = useAgentFocus(agentAlertDialog, popupProps.finalFocus);

  return (
    <AlertDialogPrimitive.Portal container={container} keepMounted={keepMounted}>
      <AlertDialogPrimitive.Backdrop className="fui-DialogBackdrop fui-AlertDialogBackdrop" />
      <AgentSlot kind={agentAlertDialog} slot="content">
        {(agentRef) => (
          <AlertDialogPrimitive.Viewport
            ref={mergeRefs<HTMLDivElement>(agentRef, focus.ref)}
            className="fui-DialogOverlay fui-AlertDialogOverlay"
            onKeyDown={handleKeyDown}
          >
            <Theme
              render={<AlertDialogPrimitive.Popup />}
              {...popupProps}
              {...focus.props}
              className={classNames('fui-DialogContent', 'fui-AlertDialogContent', className, `fui-r-size-${size}`)}
            >
              <AlertDialogContentContext.Provider value={contextValue}>{children}</AlertDialogContentContext.Provider>
            </Theme>
          </AlertDialogPrimitive.Viewport>
        )}
      </AgentSlot>
    </AlertDialogPrimitive.Portal>
  );
};
AlertDialogContent.displayName = 'AlertDialogContent';

// Title
type AlertDialogTitleProps = React.ComponentProps<typeof Heading>;

const AlertDialogTitle = ({ size: sizeProp, className, ...props }: AlertDialogTitleProps) => {
  const { size: contextSize } = React.useContext(AlertDialogContentContext);
  let size: AlertDialogTitleProps['size'];

  if (contextSize) {
    size = (
      {
        '1': '3',
        '2': '5',
        '3': '5',
        '4': '6',
      } as const
    )[contextSize];
  }

  return (
    <AgentSlot kind={agentAlertDialog} slot="title">
      {(agentRef) => (
        <AlertDialogPrimitive.Title
          ref={agentRef}
          render={
            <Heading
              size={sizeProp || size}
              trim="start"
              className={classNames('fui-DialogTitle', className)}
              {...props}
            />
          }
        />
      )}
    </AgentSlot>
  );
};
AlertDialogTitle.displayName = 'AlertDialogTitle';

// Description
type AlertDialogDescriptionProps = TextProps;

const AlertDialogDescription = ({ size: sizeProp, className, ...props }: AlertDialogDescriptionProps) => {
  const { size: contextSize } = React.useContext(AlertDialogContentContext);
  let size: AlertDialogDescriptionProps['size'];

  if (contextSize) {
    size = (
      {
        '1': '1',
        '2': '2',
        '3': '2',
        '4': '3',
      } as const
    )[contextSize];
  }

  return (
    <AgentSlot kind={agentAlertDialog} slot="description">
      {(agentRef) => (
        <AlertDialogPrimitive.Description
          ref={agentRef}
          render={
            <Text
              render={<p />}
              size={sizeProp || size}
              className={classNames('fui-DialogDescription', className)}
              {...props}
            />
          }
        />
      )}
    </AgentSlot>
  );
};
AlertDialogDescription.displayName = 'AlertDialogDescription';

// Close (new Base UI component)
interface AlertDialogCloseProps extends Omit<
  React.ComponentProps<typeof AlertDialogPrimitive.Close>,
  'render' | 'className'
> {
  className?: string;
}

const AlertDialogClose = ({ children, ...props }: AlertDialogCloseProps) => (
  <AlertDialogPrimitive.Close {...props} render={children as React.ReactElement} />
);
AlertDialogClose.displayName = 'AlertDialogClose';

// Action (backwards compatibility alias for Close)
interface AlertDialogActionProps extends AlertDialogCloseProps {}
const AlertDialogAction = AlertDialogClose;
AlertDialogAction.displayName = 'AlertDialogAction';

// Cancel (backwards compatibility alias for Close)
interface AlertDialogCancelProps extends AlertDialogCloseProps {}
const AlertDialogCancel = AlertDialogClose;
AlertDialogCancel.displayName = 'AlertDialogCancel';

// createHandle export
const createHandle = AlertDialogPrimitive.createHandle;

export {
  AlertDialogAction as Action,
  AlertDialogCancel as Cancel,
  AlertDialogClose as Close,
  AlertDialogContent as Content,
  createHandle,
  AlertDialogDescription as Description,
  AlertDialogRoot as Root,
  AlertDialogTitle as Title,
  AlertDialogTrigger as Trigger,
};

export type {
  AlertDialogActionProps as ActionProps,
  AlertDialogRootActions as Actions,
  AlertDialogCancelProps as CancelProps,
  AlertDialogCloseProps as CloseProps,
  AlertDialogContentProps as ContentProps,
  AlertDialogDescriptionProps as DescriptionProps,
  AlertDialogHandle as Handle,
  AlertDialogRootProps as RootProps,
  AlertDialogTitleProps as TitleProps,
  AlertDialogTriggerProps as TriggerProps,
};
