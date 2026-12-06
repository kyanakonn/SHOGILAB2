const assert = require('node:assert/strict');
const { createInitialPosition } = require('../.tmp/preferences/initialPosition.js');
const { applyMove } = require('../.tmp/preferences/rules.js');
const { getMovePreferenceBonus } = require('../.tmp/preferences/preferences.js');
const initial = createInitialPosition();
const rookMove = { from: [7, 7], to: [7, 3], promote: false };
const rookProgress = getMovePreferenceBonus(initial, rookMove, '四間飛車', 'おまかせ');
const rookMoveBack = { from: [7, 3], to: [7, 7], promote: false };
const afterRookMove = { ...applyMove(initial, rookMove), turn: '先手' };
assert.ok(rookProgress > 0, 'a rook move toward the selected fourth-file plan must be rewarded');
assert.ok(getMovePreferenceBonus(afterRookMove, rookMoveBack, '四間飛車', 'おまかせ') < 0, 'a move that abandons the selected rook file must be discouraged');
assert.ok(rookProgress > getMovePreferenceBonus(initial, rookMove, '居飛車', 'おまかせ'));

// Board columns run from 9-file (0) to 1-file (8). Verify each named
// Ranging Rook system targets the correct file for both players.
function rookTestPosition(side, square) {
  const testBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
  testBoard[square[0]][square[1]] = { kind: '飛', side };
  testBoard[side === '先手' ? 8 : 0][4] = { kind: '王', side };
  return { ...initial, board: testBoard, turn: side };
}
const senteFour = rookTestPosition('先手', [7, 7]);
const goteFour = rookTestPosition('後手', [1, 1]);
const senteThree = rookTestPosition('先手', [7, 7]);
const goteThree = rookTestPosition('後手', [1, 1]);
const senteMukai = rookTestPosition('先手', [7, 7]);
const goteMukai = rookTestPosition('後手', [1, 1]);
assert.ok(getMovePreferenceBonus(senteFour, { from: [7, 7], to: [7, 3], promote: false }, '四間飛車', 'おまかせ') > getMovePreferenceBonus(senteFour, { from: [7, 7], to: [7, 5], promote: false }, '四間飛車', 'おまかせ'), 'sente Shikenbisha target must be 6-file');
assert.ok(getMovePreferenceBonus(goteFour, { from: [1, 1], to: [1, 5], promote: false }, '四間飛車', 'おまかせ') > getMovePreferenceBonus(goteFour, { from: [1, 1], to: [1, 3], promote: false }, '四間飛車', 'おまかせ'), 'gote Shikenbisha target must be 4-file');
assert.ok(getMovePreferenceBonus(senteThree, { from: [7, 7], to: [7, 2], promote: false }, '三間飛車', 'おまかせ') > getMovePreferenceBonus(senteThree, { from: [7, 7], to: [7, 4], promote: false }, '三間飛車', 'おまかせ'), 'sente Sangenbisha target must be 7-file');
assert.ok(getMovePreferenceBonus(goteThree, { from: [1, 1], to: [1, 6], promote: false }, '三間飛車', 'おまかせ') > getMovePreferenceBonus(goteThree, { from: [1, 1], to: [1, 4], promote: false }, '三間飛車', 'おまかせ'), 'gote Sangenbisha target must be 3-file');
assert.ok(getMovePreferenceBonus(senteMukai, { from: [7, 7], to: [7, 1], promote: false }, '向かい飛車', 'おまかせ') > getMovePreferenceBonus(senteMukai, { from: [7, 7], to: [7, 0], promote: false }, '向かい飛車', 'おまかせ'), 'sente Mukai-bisha target must be 8-file');
assert.ok(getMovePreferenceBonus(goteMukai, { from: [1, 1], to: [1, 7], promote: false }, '向かい飛車', 'おまかせ') > getMovePreferenceBonus(goteMukai, { from: [1, 1], to: [1, 8], promote: false }, '向かい飛車', 'おまかせ'), 'gote Mukai-bisha target must be 2-file');

const laneBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
laneBoard[7][7] = { kind: '飛', side: '先手' };
laneBoard[7][6] = { kind: '銀', side: '先手' };
laneBoard[8][4] = { kind: '王', side: '先手' };
const lanePosition = { ...initial, board: laneBoard, turn: '先手' };
const clearRookLane = { from: [7, 6], to: [6, 5], promote: false };
const unrelatedKingMove = { from: [8, 4], to: [7, 3], promote: false };
assert.ok(
  getMovePreferenceBonus(lanePosition, clearRookLane, '四間飛車', 'おまかせ')
    > getMovePreferenceBonus(lanePosition, unrelatedKingMove, '四間飛車', 'おまかせ'),
  'Ranging Rook must prefer clearing the horizontal rook development lane'
);
const genericRookProgress = getMovePreferenceBonus(initial, rookMove, '振り飛車', 'おまかせ');
assert.ok(genericRookProgress > 0, 'generic Ranging Rook must reward movement toward the central files');
const wrongDirectionRook = { from: [7, 7], to: [7, 8], promote: false };
assert.ok(getMovePreferenceBonus(initial, wrongDirectionRook, '振り飛車', 'おまかせ') < 0, 'generic Ranging Rook must not reward movement farther from its target zone');

const board = Array.from({ length: 9 }, () => Array(9).fill(null));
board[8][4] = { kind: '王', side: '先手' }; board[8][6] = { kind: '金', side: '先手' }; board[7][6] = { kind: '銀', side: '先手' };
const position = { ...initial, board };
const kingMove = { from: [8, 4], to: [7, 1], promote: false };
assert.ok(getMovePreferenceBonus(position, kingMove, 'おまかせ', '美濃囲い') > 0, 'a king move toward the selected castle must be rewarded');
const goteBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
goteBoard[0][4] = { kind: '王', side: '後手' };
const gotePosition = { ...initial, board: goteBoard, turn: '後手' };
const goteMinoMove = { from: [0, 4], to: [1, 7], promote: false };
assert.ok(getMovePreferenceBonus(gotePosition, goteMinoMove, 'おまかせ', '美濃囲い') > 0, 'gote king must move toward mirrored Mino');

const anagumaSetup = getMovePreferenceBonus(initial, { from: [8, 3], to: [7, 2], promote: false }, 'おまかせ', '穴熊');
assert.ok(anagumaSetup > 0, 'Anaguma must reward vacating the king route with the gold');
const anagumaSilverClear = getMovePreferenceBonus(initial, { from: [8, 2], to: [7, 3], promote: false }, 'おまかせ', '穴熊');
assert.ok(anagumaSilverClear > 0, 'Anaguma must reward clearing the silver from the king route');
const anagumaKnightClear = getMovePreferenceBonus(initial, { from: [8, 1], to: [6, 0], promote: false }, 'おまかせ', '穴熊');
assert.ok(anagumaKnightClear > 0, 'Anaguma must reward clearing the knight from the king route');
const anagumaLanceMove = getMovePreferenceBonus(initial, { from: [8, 0], to: [7, 0], promote: false }, 'おまかせ', '穴熊');
assert.ok(anagumaLanceMove > 0, 'Anaguma must reward moving the corner lance so the king can enter');

// A piece left on the king's back-rank route must be penalized, even when
// that piece is otherwise near a desired defensive-shell square.
const routeBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
routeBoard[8][4] = { kind: '王', side: '先手' };
routeBoard[8][2] = { kind: '金', side: '先手' };
routeBoard[7][1] = { kind: '銀', side: '先手' };
const routePosition = { ...initial, board: routeBoard, turn: '先手' };
const clearAnagumaRoute = { from: [8, 2], to: [7, 2], promote: false };
const keepAnagumaRouteBlocked = { from: [8, 2], to: [8, 3], promote: false };
assert.ok(
  getMovePreferenceBonus(routePosition, clearAnagumaRoute, 'おまかせ', '穴熊')
    > getMovePreferenceBonus(routePosition, keepAnagumaRouteBlocked, 'おまかせ', '穴熊'),
  'Anaguma must prefer moving a friendly blocker off the king route'
);

const lateOpeningPosition = { ...initial, moveNumber: 30 };
assert.equal(
  getMovePreferenceBonus(lateOpeningPosition, rookMove, '四間飛車', 'おまかせ'),
  0,
  'opening preferences must stop influencing middlegame positions'
);
const cappedPreference = getMovePreferenceBonus(initial, { from: [8, 3], to: [7, 2], promote: false }, 'おまかせ', '穴熊');
assert.ok(Math.abs(cappedPreference) <= 120, 'opening preference must stay within a modest centipawn range');

// Multi-ply evaluation should reward a preparatory move when its continuation
// actually completes more of the selected formation.
const { getMoveSequencePreferenceBonus } = require('../.tmp/preferences/preferences.js');
const setupBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
setupBoard[8][4] = { kind: '王', side: '先手' };
setupBoard[8][3] = { kind: '金', side: '先手' };
setupBoard[8][2] = { kind: '銀', side: '先手' };
setupBoard[8][0] = { kind: '香', side: '先手' };
setupBoard[1][4] = { kind: '歩', side: '後手' };
const setupPosition = { ...initial, board: setupBoard, turn: '先手' };
const stagedMoves = [
  { from: [8, 3], to: [7, 2], promote: false },
  { from: [1, 4], to: [2, 4], promote: false },
  { from: [8, 2], to: [7, 1], promote: false },
];
const sequenceScore = getMoveSequencePreferenceBonus(setupPosition, stagedMoves, 'おまかせ', '穴熊');
assert.ok(Number.isFinite(sequenceScore), 'multi-ply formation score must be finite');
assert.ok(Math.abs(sequenceScore) <= 450, 'multi-ply formation score must remain capped');
assert.equal(getMoveSequencePreferenceBonus(initial, [], '振り飛車', '穴熊'), 0, 'empty PV must not add a formation bonus');

console.log('Strategy and castle progress tests passed');
