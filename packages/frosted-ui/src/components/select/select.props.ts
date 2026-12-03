import { colorProp, highContrastProp } from '../../helpers';
import { baseButtonPropDefs } from '../base-button/base-button.props';

import type { PropDef } from '../../helpers';

const sizes = ['1', '2', '3', '4'] as const;

const selectRootPropDefs = {
  size: { type: 'enum', values: sizes, default: '2' },
} satisfies {
  size: PropDef<(typeof sizes)[number]>;
};

const triggerVariants = ['classic', 'surface', 'soft', 'ghost'] as const;

const selectTriggerPropDefs = {
  variant: { type: 'enum', values: triggerVariants, default: 'surface' },
  shape: baseButtonPropDefs.shape,
  color: colorProp,
} satisfies {
  variant: PropDef<(typeof triggerVariants)[number]>;
  shape: typeof baseButtonPropDefs.shape;
  color: typeof colorProp;
};

const selectContentPropDefs = {
  highContrast: highContrastProp,
} satisfies {
  highContrast: typeof highContrastProp;
};

export { selectContentPropDefs, selectRootPropDefs, selectTriggerPropDefs };
