'use client';

import { Button } from '@base-ui/react/button';
import * as React from 'react';

import { baseButtonPropDefs } from './base-button.props';
import { useBaseButtonStyles } from './use-base-button-styles';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { AgentShadow, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentButton } from '../../helpers/agent/kinds';
import { mapButtonSizeToSpinnerSize } from '../../helpers/map-prop-values';
import { Spinner } from '../spinner';
import { VisuallyHidden } from '../visually-hidden';

type BaseButtonOwnProps = GetPropDefTypes<typeof baseButtonPropDefs>;
type BaseButtonProps = Omit<PropsWithoutColor<typeof Button>, 'className'> &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color' | 'disabled'> &
  BaseButtonOwnProps & {
    loading?: boolean;
  };

const BaseButton = (props: BaseButtonProps) => {
  const {
    children,
    loading,
    disabled = props.loading,
    className,
    render,
    size: sizeProp,
    variant,
    shape,
    color,
    highContrast,
    ...baseButtonProps
  } = props;
  const {
    size,
    accentColor,
    className: buttonClassName,
  } = useBaseButtonStyles({
    className,
    size: sizeProp,
    variant,
    shape,
    color,
    highContrast,
  });
  const agentOptions = React.useMemo(() => ({ pending: !!loading }), [loading]);

  const content = loading ? (
    <>
      {/**
       * We need a wrapper to set `visibility: hidden` to hide the button content whilst we show the `Spinner`.
       * The button is a flex container with a `gap`, so we use `display: contents` to ensure the correct flex layout.
       *
       * However, `display: contents` removes the content from the accessibility tree in some browsers,
       * so we force remove it with `aria-hidden` and re-add it in the tree with `VisuallyHidden`
       */}
      <span style={{ display: 'contents', visibility: 'hidden' }} aria-hidden>
        {children}
      </span>
      <VisuallyHidden>{children}</VisuallyHidden>

      <span
        style={{
          position: 'absolute',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          inset: '0',
          // Centre on the same content box as the label, e.g. the classic face rather than face plus ledge
          padding: 'inherit',
        }}
      >
        <Spinner size={mapButtonSizeToSpinnerSize(size)} />
      </span>
    </>
  ) : (
    children
  );

  return (
    <AgentShadow primitive={agentButton} options={agentOptions}>
      {(agentRef) => (
        <Button
          render={render}
          data-accent-color={accentColor}
          {...baseButtonProps}
          ref={mergeRefs(agentRef, baseButtonProps.ref)}
          className={buttonClassName}
          aria-busy={loading || undefined}
          // The `data-disabled` attribute enables correct styles when doing `<Button render={<a />} disabled>`
          data-disabled={disabled || undefined}
          disabled={disabled}
        >
          {content}
        </Button>
      )}
    </AgentShadow>
  );
};
BaseButton.displayName = 'BaseButton';

export { BaseButton };
export type { BaseButtonProps };
