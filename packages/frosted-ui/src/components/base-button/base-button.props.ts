import type { PropDef } from '../../helpers';
import { colorProp, highContrastProp, shapeProp } from '../../helpers';

const sizes = ['1', '2', '3', '4'] as const;
const variants = ['classic', 'solid', 'soft', 'surface', 'ghost'] as const;

const baseButtonPropDefs = {
  size: { type: 'enum', values: sizes, default: '2' },
  variant: { type: 'enum', values: variants, default: 'surface' },
  shape: shapeProp,
  color: colorProp,
  highContrast: highContrastProp,
} satisfies {
  size: PropDef<(typeof sizes)[number]>;
  variant: PropDef<(typeof variants)[number]>;
  shape: typeof shapeProp;
  color: typeof colorProp;
  highContrast: typeof highContrastProp;
};

export { baseButtonPropDefs };
