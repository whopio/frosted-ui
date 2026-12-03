import type { PropDef } from '../../helpers';
import { colorProp, highContrastProp } from '../../helpers';
import { baseButtonPropDefs } from '../base-button/base-button.props';

const orientations = ['horizontal', 'vertical'] as const;
const variants = ['classic', 'solid', 'soft', 'surface'] as const;

const buttonGroupPropDefs = {
  orientation: { type: 'enum', values: orientations, default: 'horizontal' },
  size: { ...baseButtonPropDefs.size, default: undefined },
  variant: { type: 'enum', values: variants, default: undefined },
  shape: { ...baseButtonPropDefs.shape, default: undefined },
  color: colorProp,
  highContrast: highContrastProp,
} satisfies {
  orientation: PropDef<(typeof orientations)[number]>;
  size: PropDef<(typeof baseButtonPropDefs.size.values)[number]>;
  variant: PropDef<(typeof variants)[number]>;
  shape: PropDef<(typeof baseButtonPropDefs.shape.values)[number]>;
  color: typeof colorProp;
  highContrast: typeof highContrastProp;
};

export { buttonGroupPropDefs };
