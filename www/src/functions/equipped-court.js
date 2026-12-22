export default player =>
  player?.items?.find(({ isEquipped, item }) => isEquipped && item.type === 'theme')?.item.attributes?.court;
