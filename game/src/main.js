// Tide & Talon — Duel of the Drowned Court.
// A complete original card duel: you against the rival of the sunken court,
// each with a 30-card deck of Ember, Tide, Thorn and Star. Spend mana, summon
// creatures, respect Guard, ride suit Resonance, and bring the rival's life
// to zero before the tide takes yours. Mouse plays everything; the keyboard
// plays it faster (1-7 cards, Enter confirm, E end turn, H help, M mute).

import { SUITS, POOL, cardById, buildDeck, KEYWORD_LABEL } from './cards.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);

// Seeded RNG so a shared seed replays the same shuffle for both duelists.
function mulberry(seedText) {
  let h = 2166136261;
  for (const ch of String(seedText)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const DIFFICULTY = {
  squire: { label: 'Squire', rivalLife: 24, smart: 0.35 },
  knight: { label: 'Knight', rivalLife: 30, smart: 0.75 },
  king: { label: 'Drowned King', rivalLife: 36, smart: 1 },
};

let G = null;
let uidCounter = 0;

function makeSide(name, face, life, rng) {
  return {
    name, face, life, maxLife: life, mana: 0, maxMana: 0, fatigue: 0,
    deck: buildDeck(rng), hand: [], board: [], discard: [],
  };
}

function newGame(seed = params.get('seed') || 'drowned-court', difficulty = 'knight') {
  const rng = mulberry(seed);
  G = {
    seed, difficulty, rng, screen: 'play', turn: 1, active: 'you', busy: false,
    you: makeSide('You, the Challenger', '♞', 30, rng),
    rival: makeSide('The Drowned Rival', '♛', DIFFICULTY[difficulty].rivalLife, rng),
    sel: null, kbHand: -1, shakeUid: null, log: '', score: 0,
    stats: { played: 0, damage: 0, kills: 0, healed: 0 },
    winner: null,
  };
  draw('you', 4); draw('rival', 4);
  beginTurn('you', true);
  say(`The court is drowned, the duel is not. Your move, Challenger — seed “${seed}”.`);
  render();
}

function say(text) {
  G.log = text;
  $('#status').textContent = text;
}

function draw(side, n) {
  const s = G[side];
  for (let i = 0; i < n; i++) {
    if (s.deck.length === 0) {
      s.fatigue += 1;
      s.life -= s.fatigue;
      say(`${s.name} reaches for an empty deck — fatigue bites for ${s.fatigue}.`);
      continue;
    }
    if (s.hand.length >= 8) { s.discard.push(s.deck.pop()); continue; }
    s.hand.push(s.deck.pop());
    if (side === 'you') sfx.draw();
  }
  checkEnd();
}

function beginTurn(side, first = false) {
  const s = G[side];
  G.active = side;
  s.maxMana = Math.min(10, s.maxMana + 1);
  s.mana = s.maxMana;
  for (const c of s.board) { c.tired = false; c.summoned = false; }
  if (!first) draw(side, 1);
  if (side === 'you') sfx.turn();
}

function makeCreature(card, owner) {
  return {
    uid: `u${++uidCounter}`, card, owner,
    atk: card.atk, hp: card.hp, maxHp: card.hp,
    keys: [...card.keys], tired: !card.keys.includes('swift'), summoned: true, dealt: true,
  };
}

// Resonance: a creature played beside a same-suit ally arrives +1/+1.
function summon(side, card) {
  const s = G[side];
  const creature = makeCreature(card, side);
  if (s.board.some((c) => c.card.suit === card.suit)) {
    creature.atk += 1; creature.hp += 1; creature.maxHp += 1; creature.resonant = true;
  }
  s.board.push(creature);
  if (card.keys.includes('draw')) draw(side, 1);
  return creature;
}

function sweepDeaths() {
  for (const side of ['you', 'rival']) {
    const s = G[side];
    const dead = s.board.filter((c) => c.hp <= 0);
    for (const c of dead) {
      s.board.splice(s.board.indexOf(c), 1);
      s.discard.push({ uid: c.uid, card: c.card });
      if (side === 'rival') { G.stats.kills += 1; G.score += 25; }
      say(`${c.card.name} sinks beneath the court tiles.`);
    }
  }
}

function damageCreature(target, amount) {
  target.hp -= amount;
  G.shakeUid = target.uid;
  floater(`-${amount}`, target.owner === 'you' ? 'low' : 'high', '#ff8fa3');
  sfx.hit();
  sweepDeaths();
}

function damageFace(side, amount, byPlayer) {
  G[side].life -= amount;
  if (byPlayer) { G.stats.damage += amount; G.score += amount * 10; }
  floater(`-${amount} ♥`, side === 'you' ? 'low' : 'high', '#ff5a5a');
  sfx.hurt();
  checkEnd();
}

function heal(side, amount) {
  const s = G[side];
  const gained = Math.min(amount, s.maxLife - s.life);
  s.life += gained;
  if (side === 'you') G.stats.healed += gained;
  if (gained > 0) { floater(`+${gained} ♥`, side === 'you' ? 'low' : 'high', '#7ed957'); sfx.heal(); }
}

function checkEnd() {
  if (!G || G.winner) return;
  if (G.rival.life <= 0) finish('you');
  else if (G.you.life <= 0) finish('rival');
}

function finish(winner) {
  G.winner = winner;
  G.screen = winner === 'you' ? 'win' : 'loss';
  G.sel = null;
  if (winner === 'you') { G.score += 100 + G.you.life * 5; sfx.win(); }
  else sfx.lose();
  say(winner === 'you' ? 'The Drowned Rival bows. The court is yours.' : 'The tide closes over your hand of cards.');
}

// ---------- Playing cards ----------
function canAfford(side, card) { return G[side].mana >= card.cost; }

function playFromHand(side, index, target = null) {
  const s = G[side];
  const held = s.hand[index];
  if (!held || !canAfford(side, held.card)) return false;
  const card = held.card;
  if (card.kind === 'creature' && s.board.length >= 5) {
    if (side === 'you') say('Your side of the table is full — five creatures at most.');
    return false;
  }
  s.hand.splice(index, 1);
  s.mana -= card.cost;
  if (side === 'you') { G.stats.played += 1; G.score += card.cost * 2; }
  sfx.play(card.suit);
  if (card.kind === 'creature') {
    const c = summon(side, card);
    say(`${s.name} plays ${card.name}${c.resonant ? ' — Resonance! +1/+1 beside its suit' : ''}.`);
  } else {
    castSpell(side, card, target);
    s.discard.push(held);
  }
  checkEnd();
  return true;
}

function castSpell(side, card, target) {
  const foe = side === 'you' ? 'rival' : 'you';
  const mine = side === 'you';
  say(`${G[side].name} casts ${card.name}. ${card.text}`);
  if (card.effect === 'blast') {
    if (target === 'face') damageFace(foe, card.amount, mine);
    else if (target) damageCreature(target, card.amount);
  } else if (card.effect === 'nova') {
    for (const c of [...G[foe].board]) damageCreature(c, card.amount);
  } else if (card.effect === 'mend') {
    heal(side, card.amount); draw(side, 1);
  } else if (card.effect === 'omen') {
    draw(side, card.amount);
  } else if (card.effect === 'buff' && target) {
    target.atk += card.amount; target.hp += card.amount; target.maxHp += card.amount;
    if (card.id === 'overgrowth' && !target.keys.includes('guard')) target.keys.push('guard');
    floater(`+${card.amount}/+${card.amount}`, side === 'you' ? 'low' : 'high', '#7ed957');
    sfx.heal();
  }
}

// ---------- Combat ----------
function legalTargets(attackerSide) {
  const foe = attackerSide === 'you' ? 'rival' : 'you';
  const guards = G[foe].board.filter((c) => c.keys.includes('guard'));
  return guards.length ? { creatures: guards, face: false } : { creatures: [...G[foe].board], face: true };
}

function attack(attacker, target) {
  // target: a creature, or 'face' for the opposing duelist.
  const foe = attacker.owner === 'you' ? 'rival' : 'you';
  attacker.tired = true;
  say(`${attacker.card.name} strikes ${target === 'face' ? G[foe].name : target.card.name} for ${attacker.atk}.`);
  if (target === 'face') {
    damageFace(foe, attacker.atk, attacker.owner === 'you');
  } else {
    const back = target.atk;
    damageCreature(target, attacker.atk);
    if (attacker.hp > 0 || true) { attacker.hp -= back; G.shakeUid = attacker.uid; sweepDeaths(); }
  }
  if (attacker.keys.includes('drain') && attacker.atk > 0) heal(attacker.owner, attacker.atk);
  checkEnd();
}

// ---------- Rival AI: readable, counterable, occasionally ruthless ----------
async function aiTurn() {
  G.busy = true;
  render();
  await sleep(750);
  const smart = DIFFICULTY[G.difficulty].smart;
  // Play cards: biggest creature first, spells when they matter.
  let guard = 0;
  while (!G.winner && guard++ < 8) {
    const s = G.rival;
    const playable = s.hand
      .map((held, i) => ({ held, i }))
      .filter(({ held }) => canAfford('rival', held.card))
      .sort((a, b) => b.held.card.cost - a.held.card.cost);
    let acted = false;
    for (const { held, i } of playable) {
      const card = held.card;
      if (card.kind === 'creature' && s.board.length < 5) { playFromHand('rival', i); acted = true; break; }
      if (card.effect === 'nova' && G.you.board.length >= 2) { playFromHand('rival', i); acted = true; break; }
      if (card.effect === 'blast') {
        const kill = G.you.board.filter((c) => c.hp <= card.amount).sort((a, b) => b.atk - a.atk)[0];
        if (kill && G.rng() < smart + 0.25) { playFromHand('rival', i, kill); acted = true; break; }
        if (G.you.life <= card.amount) { playFromHand('rival', i, 'face'); acted = true; break; }
      }
      if (card.effect === 'mend' && s.life <= s.maxLife - 5) { playFromHand('rival', i); acted = true; break; }
      if (card.effect === 'omen') { playFromHand('rival', i); acted = true; break; }
      if (card.effect === 'buff' && s.board.length) {
        const best = [...s.board].sort((a, b) => b.atk - a.atk)[0];
        playFromHand('rival', i, best); acted = true; break;
      }
    }
    if (!acted) break;
    render();
    await sleep(700);
  }
  // Attack: through Guard if forced, trade up when smart, else go for the throat.
  for (const attacker of [...G.rival.board]) {
    if (G.winner || attacker.tired || !G.rival.board.includes(attacker)) continue;
    const { creatures, face } = legalTargets('rival');
    let target = face ? 'face' : null;
    const killable = creatures.filter((c) => c.hp <= attacker.atk && c.atk >= 3)
      .sort((a, b) => b.atk - a.atk)[0];
    if (!face) target = killable || creatures.sort((a, b) => a.hp - b.hp)[0];
    else if (killable && G.rng() < smart && G.you.life > attacker.atk + 4) target = killable;
    if (target) { attack(attacker, target); render(); await sleep(750); }
  }
  G.busy = false;
  if (!G.winner) {
    G.turn += 1;
    beginTurn('you');
    say(`Turn ${G.turn}. The tide returns to you — ${G.you.mana} mana, make it sing.`);
  }
  render();
}

function endTurn() {
  if (!G || G.busy || G.winner || G.active !== 'you') return;
  G.sel = null;
  beginTurn('rival');
  say('You pass the tide. The Drowned Rival considers its hand…');
  render();
  aiTurn();
}

// ---------- Rendering ----------
function floater(text, where, colour) {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.color = colour;
  el.style.left = `${42 + Math.random() * 16}%`;
  el.style.top = where === 'high' ? '18%' : '62%';
  $('#floaters').append(el);
  setTimeout(() => el.remove(), 1150);
}

function cardEl(card, opts = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = `card ${card.kind === 'spell' ? 'spell' : ''} ${opts.cls || ''}`;
  el.style.setProperty('--suit', suit.colour);
  el.style.setProperty('--deep', suit.deep);
  const atk = opts.atk ?? card.atk;
  const hp = opts.hp ?? card.hp;
  const keys = (opts.keys ?? card.keys).map((k) => KEYWORD_LABEL[k]).join(' · ');
  el.innerHTML = `
    <div class="cost" title="Mana cost">${card.cost}</div>
    <div class="name">${card.name}</div>
    <div class="art" data-suit="${suit.glyph}">${card.art}</div>
    <div class="kind">${suit.glyph} ${suit.name} ${card.kind}</div>
    <div class="text">${card.text}</div>
    ${keys ? `<div class="keys">${keys}</div>` : ''}
    ${card.kind === 'creature'
      ? `<div class="stats"><div class="atk" title="Attack">⚔${atk}</div><div class="hp ${hp < (opts.maxHp ?? card.hp) ? 'hurt' : ''}" title="Health">♥${hp}</div></div>`
      : `<div class="stats"><div class="keys">✦ spell ✦</div></div>`}
    ${opts.hotkey ? `<div class="hotkey">${opts.hotkey}</div>` : ''}`;
  if (opts.onClick) el.addEventListener('click', opts.onClick);
  return el;
}

function portraitEl(side, targetable, onClick) {
  const s = G[side];
  const el = document.createElement('div');
  el.className = `portrait ${side} ${targetable ? 'targetable' : ''}`;
  const pips = '●'.repeat(s.mana) + '○'.repeat(Math.max(0, s.maxMana - s.mana));
  el.innerHTML = `
    <div class="face">${s.face}</div>
    <div class="who">${s.name}</div>
    <div class="biglife">♥ ${s.life}<small>/${s.maxLife}</small></div>
    <div class="sub">mana ${pips} ${s.mana}/${s.maxMana}</div>
    <div class="sub">deck ${s.deck.length} · hand ${s.hand.length} · discard ${s.discard.length}</div>`;
  if (onClick) el.addEventListener('click', onClick);
  return el;
}

function boardEl(side) {
  const s = G[side];
  const el = document.createElement('div');
  el.className = 'board';
  if (!s.board.length) {
    el.innerHTML = `<div class="empty">${side === 'you' ? 'Your creatures will stand here — play a card from your hand.' : 'The rival’s side of the table is empty. For now.'}</div>`;
    return el;
  }
  for (const c of s.board) {
    const isSel = G.sel?.type === 'attacker' && G.sel.uid === c.uid;
    const targetable = isTargetableCreature(side, c);
    const ready = side === 'you' && !c.tired && G.active === 'you' && !G.busy && !G.winner;
    el.append(cardEl(c.card, {
      atk: c.atk, hp: c.hp, maxHp: c.maxHp, keys: c.keys,
      cls: `${ready ? 'ready' : ''} ${c.tired && side === 'you' ? 'tired' : ''} ${isSel ? 'selected' : ''} ${targetable ? 'targetable' : ''} ${c.dealt ? 'dealt' : ''} ${G.shakeUid === c.uid ? 'shake' : ''}`,
      onClick: () => clickBoardCreature(side, c),
    }));
    c.dealt = false;
  }
  return el;
}

function isTargetableCreature(side, creature) {
  if (!G.sel || G.busy || G.winner) return false;
  if (G.sel.type === 'attacker' && side === 'rival') {
    return legalTargets('you').creatures.includes(creature);
  }
  if (G.sel.type === 'spell') {
    const card = G.you.hand[G.sel.index]?.card;
    if (!card) return false;
    if (card.effect === 'blast') return true; // any creature
    if (card.effect === 'buff') return side === 'you';
  }
  return false;
}

function clickBoardCreature(side, creature) {
  if (G.busy || G.winner || G.active !== 'you') return;
  if (G.sel?.type === 'attacker' && side === 'rival' && isTargetableCreature(side, creature)) {
    const attacker = G.you.board.find((c) => c.uid === G.sel.uid);
    G.sel = null;
    if (attacker) attack(attacker, creature);
    render();
    return;
  }
  if (G.sel?.type === 'spell' && isTargetableCreature(side, creature)) {
    const index = G.sel.index;
    G.sel = null;
    playFromHand('you', index, creature);
    render();
    return;
  }
  if (side === 'you' && !creature.tired) {
    G.sel = G.sel?.uid === creature.uid ? null : { type: 'attacker', uid: creature.uid };
    const { face } = legalTargets('you');
    say(G.sel
      ? `${creature.card.name} is ready — ${face ? 'strike the rival or a creature' : 'a Guard blocks the way: strike it first'}.`
      : 'Attack called off.');
    render();
  } else if (side === 'you') {
    say(`${creature.card.name} has already acted this turn.`);
    render();
  }
}

function clickHandCard(index) {
  if (G.busy || G.winner || G.active !== 'you') return;
  const held = G.you.hand[index];
  if (!held) return;
  const card = held.card;
  if (!canAfford('you', card)) {
    say(`${card.name} costs ${card.cost} mana — you have ${G.you.mana}. End the turn to grow your tide.`);
    render();
    return;
  }
  if (card.kind === 'creature') {
    G.sel = null;
    playFromHand('you', index);
  } else if (['nova', 'mend', 'omen'].includes(card.effect)) {
    G.sel = null;
    playFromHand('you', index);
  } else {
    G.sel = G.sel?.type === 'spell' && G.sel.index === index ? null : { type: 'spell', index };
    say(G.sel
      ? card.effect === 'buff'
        ? `Choose a friendly creature for ${card.name}.`
        : `Choose a target for ${card.name} — a creature, or the rival’s portrait.`
      : 'Spell held back.');
  }
  render();
}

function render() {
  if (!G) return;
  const hud = $('#hud');
  hud.innerHTML = `
    <div class="brand">Tide &amp; Talon<small>DUEL OF THE DROWNED COURT</small></div>
    <div class="pill">Turn <b>${G.turn}</b></div>
    <div class="pill">Score <b>${G.score}</b></div>
    <div class="pill"><span class="life">♥ ${G.you.life}</span> vs <span class="life">♥ ${G.rival.life}</span></div>
    <div class="pill"><span class="mana">Mana ${G.you.mana}/${G.you.maxMana}</span></div>
    <div class="spacer"></div>
    <button class="ghost" id="helpbtn">? Help (H)</button>
    <button class="ghost" id="mutebtn">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'} (M)</button>
    <button id="endturn" class="${G.active === 'you' && !G.busy && !G.winner ? 'ready' : ''}" ${G.active !== 'you' || G.busy || G.winner ? 'disabled' : ''}>End Turn ⏎ E</button>`;
  $('#endturn').addEventListener('click', endTurn);
  $('#helpbtn').addEventListener('click', () => showOverlay('help'));
  $('#mutebtn').addEventListener('click', () => { toggleMute(); render(); });

  const table = $('#table');
  table.innerHTML = '';
  const rivalRow = document.createElement('div');
  rivalRow.className = 'side';
  const faceTargetable = !G.busy && !G.winner && (
    (G.sel?.type === 'attacker' && legalTargets('you').face) ||
    (G.sel?.type === 'spell' && G.you.hand[G.sel.index]?.card.effect === 'blast'));
  rivalRow.append(
    portraitEl('rival', faceTargetable, () => {
      if (!faceTargetable) return;
      if (G.sel.type === 'attacker') {
        const attacker = G.you.board.find((c) => c.uid === G.sel.uid);
        G.sel = null;
        if (attacker) attack(attacker, 'face');
      } else {
        const index = G.sel.index;
        G.sel = null;
        playFromHand('you', index, 'face');
      }
      render();
    }),
    boardEl('rival'),
  );
  const mid = document.createElement('div');
  mid.id = 'midline';
  mid.innerHTML = `
    <div class="rivalhand" title="The rival's hand">${'<div class="cardback">♛</div>'.repeat(G.rival.hand.length)}</div>
    <div id="log">${G.log}</div>
    <div class="pill">Your deck <b>${G.you.deck.length}</b> · discard <b>${G.you.discard.length}</b></div>`;
  const yourRow = document.createElement('div');
  yourRow.className = 'side';
  yourRow.append(portraitEl('you', false, null), boardEl('you'));
  table.append(rivalRow, mid, yourRow);

  const hand = $('#handzone');
  hand.innerHTML = '<div class="handlabel">YOUR HAND — click or press 1–7</div>';
  G.you.hand.forEach((held, i) => {
    hand.append(cardEl(held.card, {
      hotkey: String(i + 1),
      cls: `${canAfford('you', held.card) ? '' : 'unaffordable'} ${G.sel?.type === 'spell' && G.sel.index === i ? 'selected' : ''} ${G.kbHand === i ? 'selected' : ''}`,
      onClick: () => clickHandCard(i),
    }));
  });
  if (!G.you.hand.length) hand.innerHTML += '<div class="pill">Your hand is empty — end the turn to draw.</div>';

  if (G.screen === 'win' || G.screen === 'loss') showOverlay(G.screen);
  else if (G.screen === 'title') showOverlay('title');
  else if (G.screen !== 'help') $('#overlay').innerHTML = '';
}

// ---------- Overlays ----------
function suitBadges() {
  return Object.values(SUITS).map((s) =>
    `<div class="suitbadge" style="border-color:${s.colour};color:${s.colour}">${s.glyph} <b>${s.name}</b> ${s.verb}</div>`).join('');
}

function showOverlay(kind) {
  const ov = $('#overlay');
  if (kind === 'title') {
    G.screen = 'title';
    ov.innerHTML = `<div class="panel">
      <h1>Tide &amp; Talon</h1><h2>Duel of the Drowned Court</h2>
      <p>The court sank a hundred years ago. Its rival still deals. Bring a 30-card deck of
      four suits, spend your rising mana, summon creatures, break through <b>🛡 Guard</b>,
      ride <b>Resonance</b> beside your suit-mates — and take the Drowned Rival from
      ♥ ${DIFFICULTY[G.difficulty].rivalLife} to nothing before the tide takes you.</p>
      <div class="suitrow">${suitBadges()}</div>
      <p>Click a card to play it · click a glowing creature, then its target, to attack ·
      <kbd>1</kbd>–<kbd>7</kbd> play cards · <kbd>E</kbd> end turn · <kbd>H</kbd> help</p>
      <div>${Object.entries(DIFFICULTY).map(([key, d]) =>
        `<button class="ghost" data-diff="${key}" style="${G.difficulty === key ? 'border-color:#ffd166;color:#ffd166' : ''}">${d.label} ♥${d.rivalLife}</button>`).join(' ')}</div>
      <button class="big" id="startbtn">⚔ Start the Duel</button>
    </div>`;
    ov.querySelectorAll('[data-diff]').forEach((b) => b.addEventListener('click', () => {
      G.difficulty = b.dataset.diff;
      G.rival.life = G.rival.maxLife = DIFFICULTY[G.difficulty].rivalLife;
      render();
    }));
    $('#startbtn').addEventListener('click', () => { G.screen = 'play'; say('The duel begins. Play a card, then End Turn.'); render(); });
  } else if (kind === 'help') {
    const back = G.screen;
    G.screen = 'help';
    ov.innerHTML = `<div class="panel"><h1 style="font-size:38px">How to Duel</h1>
      <div class="rules">
      <p>🌊 <b>Mana</b> grows by 1 each of your turns (to 10) and refills. Cards cost the blue
      number; creatures show ⚔ attack and ♥ health.</p>
      <p>♞ <b>Summon</b> up to five creatures. They wait a turn before attacking unless
      <b>⚡ Swift</b>. A creature played beside a same-suit ally gains <b>Resonance +1/+1</b>.</p>
      <p>⚔ <b>Attack</b> by clicking a glowing creature, then the rival or one of their
      creatures. Creatures deal damage to each other at once. <b>🛡 Guard</b> must be attacked
      first; <b>♥ Drain</b> heals you for the damage dealt.</p>
      <p>✦ <b>Spells</b> blast, heal, draw, buff or flood the rival's table. An empty deck
      means fatigue. First life total to zero loses — make it theirs.</p>
      <p>⌨ <kbd>1</kbd>–<kbd>7</kbd> play a hand card · <kbd>←</kbd><kbd>→</kbd> + <kbd>Enter</kbd>
      choose by keyboard · <kbd>E</kbd> end turn · <kbd>M</kbd> mute · <kbd>Esc</kbd> cancel.</p></div>
      <button class="big" id="closehelp">Back to the Table</button></div>`;
    $('#closehelp').addEventListener('click', () => { G.screen = back === 'help' ? 'play' : back; render(); });
  } else if (kind === 'win' || kind === 'loss') {
    const win = kind === 'win';
    ov.innerHTML = `<div class="panel">
      <h1>${win ? '🏆 Victory!' : '🌊 Defeat'}</h1>
      <h2>${win ? 'The Drowned Court bows to you' : 'The tide closes over your cards'}</h2>
      <p>${win
        ? `In ${G.turn} turns you broke the rival's guard, rode the Resonance of your suits, and left the sunken throne empty. The court is yours, Challenger.`
        : `The rival's creatures held the table and your life ran out on turn ${G.turn}. Shuffle the court deck and challenge the tide again.`}</p>
      <div class="scoregrid">
        <div><b>${G.score}</b>final score</div>
        <div><b>${G.stats.damage}</b>damage dealt</div>
        <div><b>${G.stats.kills}</b>creatures sunk</div>
        <div><b>${G.stats.played}</b>cards played</div>
        <div><b>♥ ${Math.max(0, G.you.life)}–${Math.max(0, G.rival.life)}</b>life remaining</div>
      </div>
      <button class="big" id="againbtn">↻ ${win ? 'Defend the Court — Rematch' : 'Challenge Again'}</button>
      <button class="ghost" id="titlebtn">Title Screen</button>
    </div>`;
    $('#againbtn').addEventListener('click', () => newGame(`${G.seed}-r${Date.now() % 100000}`, G.difficulty));
    $('#titlebtn').addEventListener('click', () => { newGame(G.seed, G.difficulty); G.screen = 'title'; render(); });
  }
}

// ---------- Keyboard ----------
document.addEventListener('keydown', (e) => {
  if (!G) return;
  const key = e.key.toLowerCase();
  if (key === 'm') { toggleMute(); render(); return; }
  if (key === 'h') { showOverlay(G.screen === 'help' ? 'play' : 'help'); if (G.screen !== 'help') render(); return; }
  if (key === 'escape') { G.sel = null; G.kbHand = -1; if (G.screen === 'help') G.screen = 'play'; render(); return; }
  if (G.screen === 'title' && (key === 'enter' || key === ' ')) { G.screen = 'play'; render(); return; }
  if ((G.screen === 'win' || G.screen === 'loss') && key === 'enter') {
    newGame(`${G.seed}-r${Date.now() % 100000}`, G.difficulty); return;
  }
  if (G.screen !== 'play') return;
  if (key >= '1' && key <= '7') clickHandCard(Number(key) - 1);
  else if (key === 'e') endTurn();
  else if (key === 'arrowright') { G.kbHand = Math.min(G.you.hand.length - 1, G.kbHand + 1); render(); }
  else if (key === 'arrowleft') { G.kbHand = Math.max(0, G.kbHand - 1); render(); }
  else if (key === 'enter' && G.kbHand >= 0) { const i = G.kbHand; G.kbHand = -1; clickHandCard(i); }
});

// ---------- Screenshot staging (?shot=title|table|win|loss) ----------
// Real renders of the game's own code: a genuine mid-duel table built through
// the same summon/damage paths a player uses, frozen for the camera.
function stageShot(kind) {
  newGame(params.get('seed') || 'drowned-court', 'knight');
  if (kind === 'title') { G.screen = 'title'; render(); return; }
  const put = (side, id, hpLoss = 0, tired = false) => {
    const c = summon(side, cardById(id));
    c.hp -= hpLoss; c.tired = tired; c.summoned = false;
    return c;
  };
  put('rival', 'kelp-knight', 1);
  put('rival', 'pyre-dancer', 0, true);
  put('rival', 'comet-fox', 1, true);
  put('you', 'moss-golem', 2);
  const duelist = put('you', 'thorn-duelist');
  put('you', 'tide-oracle', 0, true);
  G.you.hand = ['falling-star', 'eclipse-rider', 'second-tide', 'cinder-imp', 'barkskin']
    .map((id, i) => ({ uid: `shot${i}`, card: cardById(id) }));
  G.rival.hand = G.rival.hand.slice(0, 4);
  G.you.life = 23; G.rival.life = 17;
  G.you.maxMana = G.you.mana = 6;
  G.rival.maxMana = G.rival.mana = 5;
  G.turn = 6;
  G.score = 340;
  G.stats = { played: 9, damage: 13, kills: 2, healed: 5 };
  G.sel = { type: 'attacker', uid: duelist.uid };
  say('Thorn Duelist is ready — but the Kelp Knight’s 🛡 Guard blocks the rival. Strike it, or cast Falling Star?');
  if (kind === 'win') {
    G.rival.life = 0;
    G.stats.damage = 30;
    finish('you');
  } else if (kind === 'loss') {
    G.you.life = 0;
    finish('rival');
  }
  render();
}

// Boot: title first for humans, staged table for the camera.
const shot = params.get('shot');
if (shot) stageShot(shot);
else { newGame(); G.screen = 'title'; render(); }

// A small handle for automated play-testing in a headless browser.
window.__tide = { state: () => G, newGame, endTurn, clickHandCard, pool: POOL };
