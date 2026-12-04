import { PropDef, colorProp, shapeProp } from '../../helpers';

const sizes = ['1', '2', '3', '4'] as const;
const variants = ['surface', 'soft'] as const;

const textFieldPropDefs = {
  size: { type: 'enum', values: sizes, default: '2' },
  variant: { type: 'enum', values: variants, default: 'surface' },
  shape: shapeProp,
  color: { ...colorProp, default: 'gray' },
} satisfies {
  size: PropDef<(typeof sizes)[number]>;
  variant: PropDef<(typeof variants)[number]>;
  shape: typeof shapeProp;
  color: typeof colorProp;
};

const textFieldSlotPropDefs = {
  color: colorProp,
} satisfies {
  color: typeof colorProp;
};

export { textFieldPropDefs, textFieldSlotPropDefs };
