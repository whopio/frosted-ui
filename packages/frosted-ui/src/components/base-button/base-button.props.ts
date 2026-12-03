import type { PropDef } from '../../helpers';
import { colorProp, highContrastProp } from '../../helpers';

const sizes = ['1', '2', '3', '4'] as const;
const variants = ['classic', 'solid', 'soft', 'surface', 'ghost'] as const;
const shapes = ['rect', 'round'] as const;

const baseButtonPropDefs = {
  size: { type: 'enum', values: sizes, default: '2' },
  variant: { type: 'enum', values: variants, default: 'surface' },
  shape: { type: 'enum', values: shapes, default: 'rect' },
  color: colorProp,
  highContrast: highContrastProp,
} satisfies {
  size: PropDef<(typeof sizes)[number]>;
  variant: PropDef<(typeof variants)[number]>;
  shape: PropDef<(typeof shapes)[number]>;
  color: typeof colorProp;
  highContrast: typeof highContrastProp;
};

export { baseButtonPropDefs };
