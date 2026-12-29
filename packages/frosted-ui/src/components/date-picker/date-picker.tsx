'use client';

import { AriaDatePickerProps, DateValue, useDatePicker } from '@react-aria/datepicker';

import { useDatePickerState } from '@react-stately/datepicker';
import classNames from 'classnames';
import React, { useRef } from 'react';
import { Popover } from '../';
import { GetPropDefTypes } from '../../helpers';
import { AgentScopeProvider, AgentSlot, HiddenFromAgent, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentDatePicker } from '../../helpers/agent/kinds';
import {
  AgentDateViewContext,
  agentDateSingle,
  useAgentDate,
  useAgentDateView,
} from '../../helpers/agent/use-agent-date';
import { CalendarIcon } from '../../icons';
import { Calendar, MappedDateValue } from '../calendar';
import { DateField } from '../date-field';
import { IconButton } from '../icon-button';
import { datePickerPropDefs } from './date-picker.props';

type DatePickerFUIProps = GetPropDefTypes<typeof datePickerPropDefs>;

interface DatePickerProps<T extends DateValue> extends AriaDatePickerProps<T>, DatePickerFUIProps {
  className?: string;
  onChange?: (value: MappedDateValue<T> | undefined) => void;
}

export function DatePicker<T extends DateValue>(props: DatePickerProps<T>) {
  const {
    className,
    color = datePickerPropDefs.color.default,
    size = datePickerPropDefs.size.default,
    shape = datePickerPropDefs.shape.default,
    ...otherProps
  } = props;
  const view = useAgentDateView();
  const agent = useAgentDate(agentDatePicker, otherProps as never, agentDateSingle, view, {
    isOpen: otherProps.isOpen,
    defaultOpen: otherProps.defaultOpen,
    onOpenChange: otherProps.onOpenChange,
    setOpen: (isOpen) => state.setOpen(isOpen),
  });
  const datePickerProps = {
    ...otherProps,
    value: agent.value,
    defaultValue: agent.defaultValue,
    onChange: agent.onChange,
    isOpen: agent.isOpen,
    defaultOpen: agent.defaultOpen,
    onOpenChange: agent.onOpenChange,
  } as DatePickerProps<T>;

  const state = useDatePickerState(datePickerProps);

  const ref = useRef<HTMLDivElement>(null);
  const {
    groupProps,
    fieldProps: { onChange, ...otherFieldProps },
    buttonProps: { isDisabled: isButtonDisabled, onPress: onButtonClick, ...buttonProps },
    calendarProps,
  } = useDatePicker(datePickerProps, state, ref);

  return (
    <AgentScopeProvider kind={agentDatePicker} handle={agent.handle}>
      <AgentSlot kind={agentDatePicker} slot="root">
        {(agentRef) => (
          <div {...groupProps} ref={mergeRefs(agentRef, ref)} className={classNames('fui-DatePickerRoot', className)}>
            <HiddenFromAgent>
              <DateField
                {...otherFieldProps}
                color={color}
                size={size}
                shape={shape}
                // @ts-expect-error React Arias onChange type is incorrect - it's missing UNDEFINED
                onChange={onChange}
              />
              <Popover.Root open={state.isOpen} onOpenChange={(open) => state.setOpen(open)}>
                <Popover.Trigger
                  {...buttonProps}
                  disabled={isButtonDisabled}
                  // @ts-expect-error fix mismatching onPress and onClick types
                  onClick={onButtonClick}
                  onKeyDown={(e) => {
                    // Radix and Aria keyboard event handlers are clashing
                    // when pressing space or enter on the button.
                    // Stop propagation to avoid that.
                    if (e.code === 'Space' || e.code === 'Enter') {
                      e.stopPropagation();
                    }
                  }}
                >
                  <IconButton size={size} shape={shape}>
                    <CalendarIcon size={size} />
                  </IconButton>
                </Popover.Trigger>
                <Popover.Content
                  variant="translucent"
                  align="center"
                  initialFocus={agent.quiet ? false : undefined}
                  finalFocus={agent.quiet ? false : undefined}
                >
                  <AgentDateViewContext.Provider value={view}>
                    <Calendar {...calendarProps} autoFocus={calendarProps.autoFocus && !agent.quiet} />
                  </AgentDateViewContext.Provider>
                </Popover.Content>
              </Popover.Root>
            </HiddenFromAgent>
          </div>
        )}
      </AgentSlot>
    </AgentScopeProvider>
  );
}
