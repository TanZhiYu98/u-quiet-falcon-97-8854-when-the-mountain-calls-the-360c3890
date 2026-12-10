export function chooseQuest(seed, rng) {
  const kind = ['relic', 'curse', 'beast'][seed % 3];
  const region = 6 + Math.floor(rng() * 4);
  const weakness = rng() < 0.5 ? 'light' : 'gorge';
  const landmark = { x: 34, y: 0 };
  const hint = {
    relic: 'Ember Lamp under the split cairn.',
    curse: 'Hold the shrine for three turns.',
    beast: weakness === 'light' ? 'The beast fears lantern light.' : 'Drive the beast into a gap.'
  };
  const falseRegion = 6 + (region - 6 + 1 + Math.floor(rng() * 3)) % 4;
  return {
    kind, region, landmark, weakness,
    clue: { region: 2 + Math.floor(rng() * 2), true: true, text: `R${region}. ${hint[kind]}` },
    rumor: { region: 4, falseRegion, text: `A porter said to search R${falseRegion}.` }
  };
}

export function questStatus(game) {
  const { kind, region } = game.pass.quest;
  if (game.questDone) return 'Objective done / Return to R1';
  if (!game.clueRead) return 'Find the carved stone';
  return `${{ relic: 'Recover the Ember Lamp', curse: 'Break the cold oath', beast: 'Drive out the beast' }[kind]} / R${region}`;
}

export function clueLines(game) {
  const { clue, rumor } = game.pass.quest;
  return [
    game.clueRead ? `Carved / true · ${clue.text}` : 'Carved clue undiscovered',
    game.rumorRead ? `Rumor${game.visited.has(rumor.falseRegion) ? ' / false' : ''} · ${rumor.text}` : ''
  ];
}
