import classNames from 'classnames';
import * as React from 'react';
import { BaseToggle } from '../base-toggle';

interface IconToggleProps extends React.ComponentProps<typeof BaseToggle> {}

const IconToggle = (props: IconToggleProps) => (
  <BaseToggle {...props} className={classNames('fui-IconButton', 'fui-IconToggle', props.className)} />
);
IconToggle.displayName = 'IconToggle';

export { IconToggle };
export type { IconToggleProps };
