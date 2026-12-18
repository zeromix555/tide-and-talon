// Tide & Talon card pool: four original suits, each with a colour, a shape and
// a way of fighting. Ember burns fast, Tide draws and heals, Thorn guards and
// grows, Star strikes from nowhere. A card is a creature (attack/health on the
// table) or a spell (one bright moment, then the discard pile).

export const SUITS = {
  ember: { name: 'Ember', glyph: '◆', colour: '#ff7a45', deep: '#7a2410', verb: 'burns' },
  tide: { name: 'Tide', glyph: '●', colour: '#3fc1d4', deep: '#0d4a63', verb: 'flows' },
  thorn: { name: 'Thorn', glyph: '▲', colour: '#7ed957', deep: '#245c1e', verb: 'holds' },
  star: { name: 'Star', glyph: '★', colour: '#ffd166', deep: '#6b4e00', verb: 'falls' },
};

// id, name, suit, cost, attack, health, keywords, rules text, art glyph
const CREATURES = [
  ['cinder-imp', 'Cinder Imp', 'ember', 1, 2, 1, ['swift'], 'Swift — may attack the turn it is played.', '♨'],
  ['ash-hound', 'Ash Hound', 'ember', 2, 3, 2, [], 'A loyal nose for smoke and fear.', '♞'],
  ['magma-herald', 'Magma Herald', 'ember', 3, 4, 3, [], 'It announces the eruption by arriving first.', '♜'],
  ['pyre-dancer', 'Pyre Dancer', 'ember', 4, 5, 4, ['drain'], 'Drain — damage it deals heals you.', '♛'],
  ['sunken-page', 'Sunken Page', 'tide', 1, 1, 3, [], 'It still carries messages for a drowned king.', '♟'],
  ['kelp-knight', 'Kelp Knight', 'tide', 2, 2, 4, ['guard'], 'Guard — enemies must attack it first.', '♞'],
  ['tide-oracle', 'Tide Oracle', 'tide', 3, 2, 5, ['draw'], 'When played, draw a card.', '☾'],
  ['leviathan-calf', 'Leviathan Calf', 'tide', 6, 7, 8, [], 'Small, for a leviathan. Enormous, for you.', '♜'],
  ['briar-sprite', 'Briar Sprite', 'thorn', 1, 1, 2, ['guard'], 'Guard — enemies must attack it first.', '♧'],
  ['moss-golem', 'Moss Golem', 'thorn', 3, 3, 6, ['guard'], 'Guard — enemies must attack it first.', '♜'],
  ['thorn-duelist', 'Thorn Duelist', 'thorn', 3, 4, 4, ['drain'], 'Drain — damage it deals heals you.', '♞'],
  ['elderroot', 'Elderroot', 'thorn', 7, 8, 10, ['guard'], 'Guard. The forest remembers every axe.', '♛'],
  ['comet-fox', 'Comet Fox', 'star', 2, 3, 2, ['swift'], 'Swift — may attack the turn it is played.', '★'],
  ['void-librarian', 'Void Librarian', 'star', 4, 4, 5, ['draw'], 'When played, draw a card.', '☽'],
  ['eclipse-rider', 'Eclipse Rider', 'star', 5, 6, 5, ['swift'], 'Swift — may attack the turn it is played.', '♞'],
  ['court-astronomer', 'Court Astronomer', 'star', 5, 5, 7, ['drain'], 'Drain — damage it deals heals you.', '♛'],
];

// id, name, suit, cost, effect, amount, rules text, art glyph
const SPELLS = [
  ['ember-lance', 'Ember Lance', 'ember', 2, 'blast', 3, 'Deal 3 damage to any creature or the rival.', '➹'],
  ['wildfire', 'Wildfire', 'ember', 5, 'nova', 3, 'Deal 3 damage to every rival creature.', '♨'],
  ['second-tide', 'Second Tide', 'tide', 2, 'mend', 5, 'Heal 5 life and draw a card.', '≈'],
  ['undertow', 'Undertow', 'tide', 3, 'blast', 4, 'Deal 4 damage to any creature or the rival.', '≋'],
  ['barkskin', 'Barkskin Blessing', 'thorn', 2, 'buff', 2, 'Give a friendly creature +2/+2.', '♧'],
  ['overgrowth', 'Overgrowth', 'thorn', 4, 'buff', 3, 'Give a friendly creature +3/+3 and Guard.', '▲'],
  ['falling-star', 'Falling Star', 'star', 4, 'blast', 6, 'Deal 6 damage to any creature or the rival.', '✦'],
  ['starlit-omen', 'Starlit Omen', 'star', 1, 'omen', 2, 'Draw 2 cards.', '✧'],
];

export const POOL = [
  ...CREATURES.map(([id, name, suit, cost, atk, hp, keys, text, art]) =>
    ({ id, name, suit, cost, atk, hp, keys, text, art, kind: 'creature' })),
  ...SPELLS.map(([id, name, suit, cost, effect, amount, text, art]) =>
    ({ id, name, suit, cost, effect, amount, text, art, kind: 'spell', keys: [] })),
];

export const cardById = (id) => POOL.find((c) => c.id === id);

// Each duelist brings the same 30-card court deck: two copies of every cheap
// card, one of every heavy hitter, so games swing on play, not on collection.
export function buildDeck(rng) {
  const ids = [];
  for (const card of POOL) {
    ids.push(card.id);
    if (card.cost <= 4) ids.push(card.id);
  }
  const deck = ids.slice(0, 30).map((id, i) => ({ uid: `${id}#${i}`, card: cardById(id) }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const KEYWORD_LABEL = {
  guard: '🛡 Guard', swift: '⚡ Swift', drain: '♥ Drain', draw: '✎ Draws',
};
