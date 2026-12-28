'use client';

import { Slider as SliderPrimitive } from '@base-ui/react/slider';
import classNames from 'classnames';
import * as React from 'react';

import { sliderPropDefs } from './slider.props';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { AgentPart, mergeRefs, useAgentHandle, useMirror } from '../../helpers/agent/agent-shadow';
import { agentSlider } from '../../helpers/agent/kinds';

type SliderOwnProps = GetPropDefTypes<typeof sliderPropDefs>;
type SliderProps = Omit<PropsWithoutColor<typeof SliderPrimitive.Root>, 'children' | 'className' | 'render'> &
  Omit<React.HTMLAttributes<HTMLDivElement>, 'color' | 'defaultValue'> &
  SliderOwnProps & {
    /** Ref to access the first thumb's hidden input element */
    inputRef?: React.Ref<HTMLInputElement>;
  };
type SliderValue = number | readonly number[];
type SliderChangeDetails = Parameters<
  NonNullable<React.ComponentProps<typeof SliderPrimitive.Root>['onValueChange']>
>[1];

const Slider = (props: SliderProps) => {
  const {
    className,
    size = sliderPropDefs.size.default,
    color = sliderPropDefs.color.default,
    highContrast = sliderPropDefs.highContrast.default,
    thumbCollisionBehavior = 'swap',
    thumbAlignment = 'edge',
    inputRef,
    value: valueProp,
    defaultValue,
    onValueChange,
    ...sliderProps
  } = props;

  const mirror = useMirror<SliderValue, SliderChangeDetails>(
    valueProp,
    defaultValue,
    onValueChange as ((value: SliderValue, details: SliderChangeDetails) => void) | undefined,
    sliderProps.min ?? 0,
  );
  const agentHandle = useAgentHandle(agentSlider, {
    value: mirror.current as number | number[],
    min: sliderProps.min,
    max: sliderProps.max,
    step: sliderProps.step,
    onValueChange: (next: SliderValue, details: unknown) => mirror.onChange?.(next, details as SliderChangeDetails),
  });

  // Normalize value to array for thumb rendering
  const values = Array.isArray(mirror.current) ? mirror.current : [mirror.current];

  return (
    <AgentPart handle={agentHandle} slot="root">
      {(agentRef) => (
        <SliderPrimitive.Root
          data-accent-color={color}
          {...sliderProps}
          ref={mergeRefs(agentRef as React.Ref<HTMLDivElement>, sliderProps.ref)}
          value={mirror.value}
          defaultValue={mirror.defaultValue}
          onValueChange={mirror.onChange}
          thumbCollisionBehavior={thumbCollisionBehavior}
          thumbAlignment={thumbAlignment}
          className={classNames('fui-SliderRoot', className, `fui-r-size-${size}`, {
            'fui-high-contrast': highContrast,
          })}
        >
          <SliderPrimitive.Control className="fui-SliderControl">
            <SliderPrimitive.Track className="fui-SliderTrack">
              <SliderPrimitive.Indicator
                className={classNames('fui-SliderRange', {
                  'fui-high-contrast': highContrast,
                })}
              />
              {values.map((_, index) => (
                <SliderPrimitive.Thumb
                  key={index}
                  index={index}
                  className="fui-SliderThumb"
                  inputRef={index === 0 ? inputRef : undefined}
                />
              ))}
            </SliderPrimitive.Track>
          </SliderPrimitive.Control>
        </SliderPrimitive.Root>
      )}
    </AgentPart>
  );
};
Slider.displayName = 'Slider';

export { Slider };
export type { SliderProps };
