import type { PropDef } from '..';

const shapes = ['rect', 'round'] as const;

const shapeProp = {
  type: 'enum',
  values: shapes,
  default: 'rect',
} satisfies PropDef<(typeof shapes)[number]>;

export { shapeProp };
