'use client';

import * as React from 'react';

import type { GetPropDefTypes } from '../../helpers';
import type { buttonGroupPropDefs } from './button-group.props';

type ButtonGroupContextValue = Omit<GetPropDefTypes<typeof buttonGroupPropDefs>, 'orientation'>;

/**
 * Defaults that `ButtonGroup` passes down to the buttons inside it.
 * `Theme` resets it, so buttons inside portaled popups don't inherit the group's styling.
 */
const ButtonGroupContext = React.createContext<ButtonGroupContextValue | undefined>(undefined);

const useButtonGroupContext = () => React.useContext(ButtonGroupContext);

export { ButtonGroupContext, useButtonGroupContext };
export type { ButtonGroupContextValue };
