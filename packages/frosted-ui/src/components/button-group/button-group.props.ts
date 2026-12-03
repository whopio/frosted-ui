import type { PropDef } from '../../helpers';
import { colorProp, highContrastProp } from '../../helpers';
import { baseButtonPropDefs } from '../base-button/base-button.props';

const orientations = ['horizontal', 'vertical'] as const;

const buttonGroupRootPropDefs = {
  orientation: { type: 'enum', values: orientations, default: 'horizontal' },
  size: { ...baseButtonPropDefs.size, default: undefined },
  variant: { ...baseButtonPropDefs.variant, default: undefined },
  color: colorProp,
  highContrast: highContrastProp,
} satisfies {
  orientation: PropDef<(typeof orientations)[number]>;
  size: PropDef<(typeof baseButtonPropDefs.size.values)[number]>;
  variant: PropDef<(typeof baseButtonPropDefs.variant.values)[number]>;
  color: typeof colorProp;
  highContrast: typeof highContrastProp;
};

const buttonGroupTextPropDefs = {
  size: baseButtonPropDefs.size,
} satisfies {
  size: PropDef<(typeof baseButtonPropDefs.size.values)[number]>;
};

export { buttonGroupRootPropDefs, buttonGroupTextPropDefs };
