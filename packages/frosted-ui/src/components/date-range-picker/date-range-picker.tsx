'use client';

import { AriaDateRangePickerProps, DateValue, useDateRangePicker } from '@react-aria/datepicker';

import { useDateRangePickerState } from '@react-stately/datepicker';
import classNames from 'classnames';
import React, { useRef } from 'react';
import { Popover } from '../';
import { GetPropDefTypes } from '../../helpers';
import { AgentScopeProvider, AgentSlot, HiddenFromAgent, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentDatePicker } from '../../helpers/agent/kinds';
import {
  AgentDateViewContext,
  agentDateRange,
  useAgentDate,
  useAgentDateView,
} from '../../helpers/agent/use-agent-date';
import { CalendarIcon } from '../../icons';
import { MappedDateValue, RangeCalendar } from '../calendar';
import { DateField } from '../date-field';
import { datePickerPropDefs } from '../date-picker/date-picker.props';
import { IconButton } from '../icon-button';

interface RangeValue<T> {
  /** The start value of the range. */
  start: T;
  /** The end value of the range. */
  end: T;
}

type DateRangePickerFUIProps = GetPropDefTypes<typeof datePickerPropDefs>;

interface DateRangePickerProps<T extends DateValue> extends AriaDateRangePickerProps<T>, DateRangePickerFUIProps {
  className?: string;
  onChange?: (value: RangeValue<MappedDateValue<T>> | null) => void;
}

export function DateRangePicker<T extends DateValue>(props: DateRangePickerProps<T>) {
  const { className, ...otherProps } = props;

  const {
    color = datePickerPropDefs.color.default,
    size = datePickerPropDefs.size.default,
    shape = datePickerPropDefs.shape.default,
    ...rangeProps
  } = otherProps;
  const view = useAgentDateView();
  const agent = useAgentDate(agentDatePicker, rangeProps as never, agentDateRange, view, {
    isOpen: rangeProps.isOpen,
    defaultOpen: rangeProps.defaultOpen,
    onOpenChange: rangeProps.onOpenChange,
    setOpen: (isOpen) => state.setOpen(isOpen),
  });
  const datePickerProps = {
    ...rangeProps,
    value: agent.value,
    defaultValue: agent.defaultValue,
    onChange: agent.onChange,
    isOpen: agent.isOpen,
    defaultOpen: agent.defaultOpen,
    onOpenChange: agent.onOpenChange,
  } as DateRangePickerProps<T>;
  const state = useDateRangePickerState({
    ...datePickerProps,
    // shouldCloseOnSelect: false,
  });

  const ref = useRef<HTMLDivElement>(null);
  const {
    groupProps,
    startFieldProps: { onChange: onStartChange, ...startFieldProps },
    endFieldProps: { onChange: onEndChange, ...endFieldProps },
    buttonProps: { isDisabled: isButtonDisabled, onPress: onButtonClick, ...otherButtonProps },
    calendarProps,
  } = useDateRangePicker(datePickerProps, state, ref);

  return (
    <AgentScopeProvider kind={agentDatePicker} handle={agent.handle}>
      <AgentSlot kind={agentDatePicker} slot="root">
        {(agentRef) => (
          <div
            {...groupProps}
            ref={mergeRefs(agentRef, ref)}
            className={classNames('fui-DateRangePickerRoot', className)}
          >
            <HiddenFromAgent>
              <DateField
                {...startFieldProps}
                color={color}
                size={size}
                shape={shape}
                // @ts-expect-error TODO: Aria onChange types exclude NULL which is wrong
                onChange={onStartChange}
              />
              <DateField
                {...endFieldProps}
                color={color}
                size={size}
                shape={shape}
                // @ts-expect-error TODO: Aria onChange types exclude NULL which is wrong
                onChange={onEndChange}
              />
              <Popover.Root open={state.isOpen} onOpenChange={(open) => state.setOpen(open)}>
                <Popover.Trigger>
                  <IconButton
                    {...otherButtonProps}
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
                    size={size}
                    shape={shape}
                  >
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
                    <RangeCalendar {...calendarProps} autoFocus={calendarProps.autoFocus && !agent.quiet} />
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
