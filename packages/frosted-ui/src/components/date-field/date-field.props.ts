import { PropDef, colorProp, shapeProp } from '../../helpers';

const sizes = ['1', '2', '3', '4'] as const;

const dateFieldPropDefs = {
  size: { type: 'enum', values: sizes, default: '2' },
  shape: shapeProp,
  color: colorProp,
} satisfies {
  size: PropDef<(typeof sizes)[number]>;
  shape: typeof shapeProp;
  color: typeof colorProp;
};

export { dateFieldPropDefs };
