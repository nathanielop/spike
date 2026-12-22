export default {
  up: async tx => {
    await tx('items')
      .where({ name: 'Match Day', type: 'avatarEffect' })
      .where('description', 'A lime roundnet ball bounces above a woven net.')
      .update({ description: 'A lime ball bounces off a wooden board.' });
    await tx('items')
      .where({ name: 'Round Trip', type: 'badge' })
      .where('description', 'A lime roundnet ball caught in a metallic orbit.')
      .update({ description: 'A lime ball caught in a metallic orbit.' });
  }
};
