import shareScale from '#src/constants/share-scale.js';

export default (pooledMicros, change) =>
  Math.ceil((pooledMicros + change) / shareScale) -
  Math.ceil(pooledMicros / shareScale);
