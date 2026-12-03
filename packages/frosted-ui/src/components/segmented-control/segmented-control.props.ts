import { shapeProp } from '../../helpers';

const segmentedControlListPropDefs = {
  shape: shapeProp,
} satisfies {
  shape: typeof shapeProp;
};

export { segmentedControlListPropDefs };
