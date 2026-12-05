const assert = require('node:assert/strict');
const { createInitialPosition } = require('../.tmp/rules/initialPosition.js');
const { legalMoves, legalMovesFrom, legalDrops, applyMove, toSfen, isInCheck, positionKey, getGameStatus, moveToUsi, parseLegalUsiMove } = require('../.tmp/rules/rules.js');

const initial = createInitialPosition();
assert.equal(toSfen(initial), 'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1');
assert.equal(legalMoves(initial).length, 30, 'initial position legal move count');
assert.equal(isInCheck(initial), false);
assert.equal(moveToUsi({ drop: '歩', to: [4, 4] }, '先手'), 'P*5e');
assert.equal(moveToUsi({ drop: '歩', to: [4, 4] }, '後手'), 'P*5e', 'USI drop piece letters are uppercase for either side');
const dropPosition = createInitialPosition();
dropPosition.hands.先手.金 = 1;
assert.deepEqual(parseLegalUsiMove(dropPosition, 'g*5e'), { drop: '金', to: [4, 4] }, 'lowercase engine drop notation is normalized when the piece is in hand');
assert.deepEqual(parseLegalUsiMove(initial, '7g7f'), { from: [6, 2], to: [5, 2], promote: false }, 'legal USI bestmove maps to a legal board move');
assert.equal(parseLegalUsiMove(initial, '7g7e'), null, 'illegal engine move is rejected');
assert.equal(parseLegalUsiMove(initial, 'not-a-move'), null, 'malformed engine move is rejected');

const pawnAdvance = legalMoves(initial).find(m => m.from?.[0] === 6 && m.from?.[1] === 4 && m.to[0] === 5 && m.to[1] === 4);
assert.ok(pawnAdvance, 'central pawn can advance');
const afterPawn = applyMove(initial, pawnAdvance);
assert.equal(afterPawn.turn, '後手');
assert.equal(afterPawn.board[5][4].side, '先手');
assert.equal(afterPawn.board[5][4].kind, '歩');
const gotePawnMove = legalMoves(afterPawn).find(m => m.from?.[0] === 2 && m.from?.[1] === 4 && m.to[0] === 3 && m.to[1] === 4);
assert.ok(gotePawnMove, 'gote central pawn can advance');
assert.deepEqual(parseLegalUsiMove(afterPawn, '5c5d'), gotePawnMove, 'gote normal move USI coordinates are accepted');

const nifuPosition = createInitialPosition();
nifuPosition.hands.先手.歩 = 1;
assert.equal(legalDrops(nifuPosition, '歩').length, 0, 'nifu prevents pawn drops on all occupied pawn files');

const empty = createInitialPosition();
empty.board = Array.from({ length: 9 }, () => Array(9).fill(null));
empty.board[8][4] = { kind: '王', side: '先手' };
empty.board[0][4] = { kind: '王', side: '後手' };
empty.hands.先手.歩 = 1;
empty.hands.先手.桂 = 1;
assert.equal(legalDrops(empty, '歩').some(m => m.to[0] === 0), false, 'pawn cannot be dropped on last rank');
assert.equal(legalDrops(empty, '桂').some(m => m.to[0] <= 1), false, 'knight cannot be dropped on last two ranks');

const pawnDropMate = createInitialPosition();
pawnDropMate.board = Array.from({ length: 9 }, () => Array(9).fill(null));
pawnDropMate.board[8][8] = { kind: '王', side: '先手' };
pawnDropMate.board[0][4] = { kind: '王', side: '後手' };
pawnDropMate.board[2][4] = { kind: '金', side: '先手' };
pawnDropMate.board[2][3] = { kind: '飛', side: '先手' };
pawnDropMate.board[2][5] = { kind: '飛', side: '先手' };
pawnDropMate.hands.先手.歩 = 1;
assert.equal(legalDrops(pawnDropMate, '歩').some(m => m.to[0] === 1 && m.to[1] === 4), false, 'uchifuzume: pawn-drop checkmate is prohibited');

const promotionPosition = createInitialPosition();
promotionPosition.board = Array.from({ length: 9 }, () => Array(9).fill(null));
promotionPosition.board[8][4] = { kind: '王', side: '先手' };
promotionPosition.board[0][4] = { kind: '王', side: '後手' };
promotionPosition.board[3][3] = { kind: '歩', side: '先手' };
const promotionMoves = legalMovesFrom(promotionPosition, 3, 3).filter(m => m.to[0] === 2 && m.to[1] === 3);
assert.deepEqual(promotionMoves.map(m => m.promote).sort(), [false, true]);
promotionPosition.board[1][3] = { kind: '歩', side: '先手' };
const mandatory = legalMovesFrom(promotionPosition, 1, 3).filter(m => m.to[0] === 0 && m.to[1] === 3);
assert.equal(mandatory.length, 1);
assert.equal(mandatory[0].promote, true, 'pawn must promote on last rank');

const key = positionKey(initial);
assert.equal(getGameStatus(initial, [key, key, key, key]), '千日手');
assert.equal(getGameStatus(initial, [key]), '対局中');

const pinned = createInitialPosition();
pinned.board = Array.from({ length: 9 }, () => Array(9).fill(null));
pinned.board[8][4] = { kind: '王', side: '先手' };
pinned.board[0][8] = { kind: '王', side: '後手' };
pinned.board[0][4] = { kind: '飛', side: '後手' };
// A gold placed on the rook's file shields the sente king. Moving sideways must not expose the king.
pinned.board[6][4] = { kind: '金', side: '先手' };
assert.equal(isInCheck(pinned), false);
assert.equal(legalMovesFrom(pinned, 6, 4).some(m => m.to[0] === 6 && m.to[1] === 3), false, 'a pinned piece cannot uncover its king');
console.log('SHOGILAB2 rules checks passed: initial SFEN/moves, movement/turn, nifu, dead-rank drops, promotion and repetition.');
