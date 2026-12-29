'use client';

import classNames from 'classnames';
import React from 'react';
import type { DateFieldProps as AriaDateFieldProps, DateValue as AriaDateValue } from 'react-aria-components';
import {
  DateField as AriaDateField,
  DateInput as AriaDateInput,
  DateSegment as AriaDateSegment,
} from 'react-aria-components';
import { type GetPropDefTypes } from '../../helpers';
import { AgentScopeProvider, AgentSlot } from '../../helpers/agent/agent-shadow';
import { agentDateInput } from '../../helpers/agent/kinds';
import { agentDateSingle, useAgentDate } from '../../helpers/agent/use-agent-date';
import { MappedDateValue } from '../calendar';
import { dateFieldPropDefs } from './date-field.props';

type DateFieldFUIProps = GetPropDefTypes<typeof dateFieldPropDefs>;
interface DateFieldProps<T extends AriaDateValue> extends AriaDateFieldProps<T>, DateFieldFUIProps {
  className?: string;
  // TODO: React Aria types for onChange are incorrect - missing UNDEFINED type
  onChange?: (value: MappedDateValue<T> | undefined) => void;
}

function DateField<T extends AriaDateValue>(props: DateFieldProps<T>) {
  const {
    className,
    color = dateFieldPropDefs.color.default,
    size = dateFieldPropDefs.size.default,
    shape = dateFieldPropDefs.shape.default,
    ...dateFieldProps
  } = props;
  const agent = useAgentDate(agentDateInput, dateFieldProps as never, agentDateSingle);

  return (
    <AgentScopeProvider kind={agentDateInput} handle={agent.handle}>
      <AgentSlot kind={agentDateInput} slot="root">
        {(agentRef) => (
          <AriaDateField
            data-accent-color={color}
            className={classNames('fui-DateFieldRoot', className, `fui-r-size-${size}`, `fui-shape-${shape}`)}
            {...dateFieldProps}
            value={agent.value as DateFieldProps<T>['value']}
            defaultValue={agent.defaultValue as DateFieldProps<T>['defaultValue']}
            onChange={agent.onChange as DateFieldProps<T>['onChange']}
          >
            <AriaDateInput ref={agentRef} className="fui-DateFieldInput">
              {(segment) => (
                <AriaDateSegment
                  segment={segment}
                  className="fui-DateFieldSegment"
                  style={{
                    minWidth: segment.maxValue != null ? String(segment.maxValue).length + 'ch' : '',
                  }}
                />
              )}
            </AriaDateInput>
          </AriaDateField>
        )}
      </AgentSlot>
    </AgentScopeProvider>
  );
}

export { DateField };
export type { DateFieldProps };
