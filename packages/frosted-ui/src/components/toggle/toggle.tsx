import classNames from 'classnames';
import * as React from 'react';
import { BaseToggle } from '../base-toggle';

interface ToggleProps extends React.ComponentProps<typeof BaseToggle> {}

const Toggle = (props: ToggleProps) => (
  <BaseToggle {...props} className={classNames('fui-Button', 'fui-Toggle', props.className)} />
);
Toggle.displayName = 'Toggle';

export { Toggle };
export type { ToggleProps };
