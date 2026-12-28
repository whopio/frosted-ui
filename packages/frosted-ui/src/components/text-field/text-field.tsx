'use client';

import { Input } from '@base-ui/react/input';
import classNames from 'classnames';
import * as React from 'react';
import { textFieldPropDefs, textFieldSlotPropDefs } from './text-field.props';

import { composeEventHandlers, type GetPropDefTypes, type PropsWithoutColor } from '../../helpers';
import { AgentShadow, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentInput } from '../../helpers/agent/primitives';

type TextFieldContextValue = GetPropDefTypes<typeof textFieldPropDefs>;
const TextFieldContext = React.createContext<TextFieldContextValue | undefined>(undefined);

interface TextFieldRootProps extends PropsWithoutColor<'div'>, TextFieldContextValue {}

const TextFieldRoot = (props: TextFieldRootProps) => {
  const {
    children,
    className,
    size = textFieldPropDefs.size.default,
    variant = textFieldPropDefs.variant.default,
    shape = textFieldPropDefs.shape.default,
    color = textFieldPropDefs.color.default,
    ...rootProps
  } = props;
  return (
    <div
      data-accent-color={color}
      {...rootProps}
      className={classNames(
        'fui-TextFieldRoot',
        `fui-r-size-${size}`,
        `fui-variant-${variant}`,
        `fui-shape-${shape}`,
        className,
      )}
      onPointerDown={composeEventHandlers(rootProps.onPointerDown, (event) => {
        const target = event.target as HTMLElement;
        if (target.closest('input, button, a, select')) return;

        const input = event.currentTarget.querySelector('.fui-TextFieldInput') as HTMLInputElement | null;
        if (!input) return;

        const position = input.compareDocumentPosition(target);
        const targetIsBeforeInput = (position & Node.DOCUMENT_POSITION_PRECEDING) !== 0;
        const cursorPosition = targetIsBeforeInput ? 0 : input.value.length;

        requestAnimationFrame(() => {
          const selectableTypes = ['text', 'search', 'url', 'tel', 'password'];
          if (selectableTypes.includes(input.type)) {
            input.setSelectionRange(cursorPosition, cursorPosition);
          }
          input.focus();
        });
      })}
    >
      <TextFieldContext.Provider value={{ size, variant, shape, color }}>{children}</TextFieldContext.Provider>
    </div>
  );
};
TextFieldRoot.displayName = 'TextFieldRoot';

type TextFieldSlotElement = React.ElementRef<'div'>;
type TextFieldSlotOwnProps = GetPropDefTypes<typeof textFieldSlotPropDefs>;
interface TextFieldSlotProps extends PropsWithoutColor<'div'>, TextFieldSlotOwnProps {}
const TextFieldSlot = React.forwardRef<TextFieldSlotElement, TextFieldSlotProps>((props, forwardedRef) => {
  const { className, color = textFieldSlotPropDefs.color.default, ...slotProps } = props;
  const context = React.useContext(TextFieldContext);
  return (
    <div
      data-accent-color={color}
      {...slotProps}
      ref={forwardedRef}
      className={classNames(
        'fui-TextFieldSlot',
        className,
        `fui-r-size-${context?.size}`,
        `fui-shape-${context?.shape}`,
      )}
    />
  );
});
TextFieldSlot.displayName = 'TextFieldSlot';

type TextFieldInputElement = React.ElementRef<'input'>;
type TextFieldInputOwnProps = GetPropDefTypes<typeof textFieldPropDefs>;
interface TextFieldInputProps
  extends Omit<PropsWithoutColor<typeof Input>, 'size' | 'className'>, TextFieldInputOwnProps {
  className?: string;
}
const TextFieldInput = React.forwardRef<TextFieldInputElement, TextFieldInputProps>((props, forwardedRef) => {
  const context = React.useContext(TextFieldContext);
  const hasRoot = context !== undefined;
  const {
    className,
    size = context?.size ?? textFieldPropDefs.size.default,
    variant = context?.variant ?? textFieldPropDefs.variant.default,
    shape = context?.shape ?? textFieldPropDefs.shape.default,
    color = context?.color ?? textFieldPropDefs.color.default,
    ...inputProps
  } = props;
  const input = (
    <AgentShadow primitive={agentInput} options={{}}>
      {(agentRef) => (
        <Input
          data-accent-color={color}
          spellCheck="false"
          {...inputProps}
          ref={mergeRefs(agentRef, forwardedRef)}
          className={classNames('fui-TextFieldInput', className, `fui-r-size-${size}`, `fui-variant-${variant}`)}
        />
      )}
    </AgentShadow>
  );

  return hasRoot ? (
    input
  ) : (
    <TextFieldRoot size={size} variant={variant} shape={shape} color={color}>
      {input}
    </TextFieldRoot>
  );
});
TextFieldInput.displayName = 'TextFieldInput';

export { TextFieldInput as Input, TextFieldRoot as Root, TextFieldSlot as Slot };
export type { TextFieldInputProps as InputProps, TextFieldRootProps as RootProps, TextFieldSlotProps as SlotProps };
