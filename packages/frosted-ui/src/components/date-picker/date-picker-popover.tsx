'use client';

import * as React from 'react';

import { HiddenFromAgent, useAgentFocus } from '../../helpers/agent/agent-shadow';
import { agentDatePicker } from '../../helpers/agent/kinds';
import { Popover } from '../popover';

interface DatePickerPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactNode;
  // The calendar, told whether it may take focus as it opens.
  children: (takesFocus: boolean) => React.ReactNode;
}

// A date picker's calendar popup, inside the picker's agent scope. One the agent opens leaves
// focus where the person has it, and closes as it does for them once they go into it.
function DatePickerPopover({ open, onOpenChange, trigger, children }: DatePickerPopoverProps) {
  const focus = useAgentFocus(agentDatePicker, undefined);
  return (
    <HiddenFromAgent>
      <Popover.Root open={open} onOpenChange={onOpenChange}>
        {trigger}
        <Popover.Content ref={focus.ref} variant="translucent" align="center" {...focus.props}>
          {children(!focus.props)}
        </Popover.Content>
      </Popover.Root>
    </HiddenFromAgent>
  );
}

export { DatePickerPopover };
