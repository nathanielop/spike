import levels from '#src/constants/share-demand-levels.js';

export default outstanding =>
  levels.filter(threshold => outstanding >= threshold).length;
