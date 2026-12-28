'use client';

import classNames from 'classnames';
import * as React from 'react';
import { textAreaPropDefs } from './text-area.props';

import type { GetPropDefTypes, PropsWithoutColor } from '../../helpers';
import { AgentShadow, mergeRefs } from '../../helpers/agent/agent-shadow';
import { agentTextarea } from '../../helpers/agent/primitives';

type TextAreaOwnProps = GetPropDefTypes<typeof textAreaPropDefs>;
interface TextAreaProps extends Omit<PropsWithoutColor<'textarea'>, 'size'>, TextAreaOwnProps {}

const TextArea = (props: TextAreaProps) => {
  const {
    className,
    size = textAreaPropDefs.size.default,
    variant = textAreaPropDefs.variant.default,
    color = textAreaPropDefs.color.default,
    style,
    ...textAreaProps
  } = props;
  return (
    <div
      data-accent-color={color}
      style={style}
      className={classNames('fui-TextAreaRoot', className, `fui-r-size-${size}`, `fui-variant-${variant}`)}
    >
      <AgentShadow primitive={agentTextarea} options={{}}>
        {(agentRef) => (
          <textarea
            className="fui-TextAreaInput"
            {...textAreaProps}
            ref={mergeRefs(agentRef as React.Ref<HTMLTextAreaElement>, textAreaProps.ref)}
          />
        )}
      </AgentShadow>
      <div className="fui-TextAreaChrome" />
    </div>
  );
};
TextArea.displayName = 'TextArea';

export { TextArea };
export type { TextAreaProps };
