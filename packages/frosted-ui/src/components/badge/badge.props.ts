import type { PropDef } from '../../helpers';
import { colorProp, highContrastProp, shapeProp } from '../../helpers';

const sizes = ['1', '2'] as const;
const variants = ['solid', 'soft', 'surface', 'outline'] as const;

const badgePropDefs = {
  size: { type: 'enum', values: sizes, default: '1' },
  variant: { type: 'enum', values: variants, default: 'soft' },
  shape: shapeProp,
  color: { ...colorProp, default: undefined },
  highContrast: highContrastProp,
} satisfies {
  size: PropDef<(typeof sizes)[number]>;
  variant: PropDef<(typeof variants)[number]>;
  shape: typeof shapeProp;
  color: typeof colorProp;
  highContrast: typeof highContrastProp;
};

export { badgePropDefs };
