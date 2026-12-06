const assert = require('node:assert/strict');
const { createInitialPosition } = require('../.tmp/opening-plans/initialPosition.js');
const { getOpeningPlanScore, getOpeningPlanSequenceBonus } = require('../.tmp/opening-plans/openingPlans.js');
const { legalMoves } = require('../.tmp/opening-plans/rules.js');
const styles = ['おまかせ','居飛車','振り飛車','四間飛車','三間飛車','中飛車','向かい飛車','矢倉','角換わり','相掛かり','雁木','その他'];
const castles = ['おまかせ','居玉','矢倉囲い','美濃囲い','高美濃囲い','銀冠','穴熊','船囲い','左美濃','その他'];
const position = createInitialPosition();
for (const side of ['先手','後手']) for (const style of styles) for (const castle of castles) assert.equal(Number.isFinite(getOpeningPlanScore(position, side, style, castle)), true, `score must be finite: ${style}/${castle}`);
const firstLegal = legalMoves(position)[0];
assert.equal(Number.isFinite(getOpeningPlanSequenceBonus(position, [firstLegal], '振り飛車', '穴熊')), true);
const illegal = { to: [4,4], from: [8,8], promote: false };
assert.equal(getOpeningPlanSequenceBonus(position, [illegal], '振り飛車', '穴熊'), 0);

function movedPiece(position, side, kind, from, to) {
  const next = { ...position, board: position.board.map(row => row.map(piece => piece ? { ...piece } : null)) };
  assert.equal(next.board[from[0]][from[1]]?.kind, kind);
  assert.equal(next.board[from[0]][from[1]]?.side, side);
  next.board[from[0]][from[1]] = null;
  next.board[to[0]][to[1]] = { kind, side };
  return next;
}

// The rook targets are checked in actual 9x9 board coordinates (0=９筋, 8=１筋).
for (const side of ['先手','後手']) {
  const rookFrom = side === '先手' ? [7,7] : [1,1];
  const rookRow = side === '先手' ? 7 : 1;
  for (const [style, file] of [['居飛車', side === '先手' ? 7 : 1], ['振り飛車',4], ['四間飛車',5], ['三間飛車',6], ['中飛車',4], ['向かい飛車', side === '先手' ? 1 : 7]]) {
    const before = getOpeningPlanScore(position, side, style, 'おまかせ');
    const placed = movedPiece(position, side, '飛', rookFrom, [rookRow,file]);
    const after = getOpeningPlanScore(placed, side, style, 'おまかせ');
    if (style === '居飛車') assert.equal(after, before, `${side} ${style}: starting rook is already on its target file`);
    else assert.ok(after > before, `${side} ${style}: rook on target file must improve plan score (${before} -> ${after})`);
  }
}

// Ranging-rook routes must reward each legal stage on the rook's rank,
 // never the king's home rank (which is occupied by the king).
for (const side of ['先手','後手']) {
  const initialFile = side === '先手' ? 7 : 1;
  const targetFile = 5;
  const forward = side === '先手' ? -1 : 1;
  const home = side === '先手' ? 8 : 0;
  const rookFrom = side === '先手' ? [7,7] : [1,1];
  const baseline = getOpeningPlanScore(position, side, '四間飛車', 'おまかせ');
  const lifted = movedPiece(position, side, '飛', rookFrom, [home + 3 * forward, initialFile]);
  const swung = movedPiece(lifted, side, '飛', [home + 3 * forward, initialFile], [home + 3 * forward, targetFile]);
  const settled = movedPiece(swung, side, '飛', [home + 3 * forward, targetFile], [home + forward, targetFile]);
  assert.ok(getOpeningPlanScore(lifted, side, '四間飛車', 'おまかせ') > baseline, side + ' rook lift must progress the ranging-rook plan');
  assert.ok(getOpeningPlanScore(swung, side, '四間飛車', 'おまかせ') > getOpeningPlanScore(lifted, side, '四間飛車', 'おまかせ'), side + ' rook swing must progress the plan');
  assert.ok(getOpeningPlanScore(settled, side, '四間飛車', 'おまかせ') > getOpeningPlanScore(swung, side, '四間飛車', 'おまかせ'), side + ' rook settling must progress the plan');
}

// Generic 振り飛車 accepts a sensible ４筋 rook swing instead of forcing 中飛車.
for (const side of ['先手','後手']) {
  const from = side === '先手' ? [7,7] : [1,1];
  const to = side === '先手' ? [7,5] : [1,3];
  const moved = movedPiece(position, side, '飛', from, to);
  assert.ok(getOpeningPlanScore(moved, side, '振り飛車', 'おまかせ')
    > getOpeningPlanScore(position, side, '振り飛車', 'おまかせ'),
    side + ' generic ranging rook should accept a ４筋 swing');
}

// King target squares are tested for both sides to catch mirrored-coordinate errors.
const kingTargets = {
  '矢倉囲い': [[7,2],[1,6]],
  '美濃囲い': [[7,7],[1,1]],
  '高美濃囲い': [[7,7],[1,1]],
  '銀冠': [[6,7],[2,1]],
  '穴熊': [[8,0],[0,8]],
  '船囲い': [[7,3],[1,5]],
  '左美濃': [[7,1],[1,7]],
};
for (const [castle, targets] of Object.entries(kingTargets)) {
  for (const [index, side] of ['先手','後手'].entries()) {
    const from = side === '先手' ? [8,4] : [0,4];
    let basePosition = position;
    if (castle === '穴熊') {
      const lanceFrom = side === '先手' ? [8,0] : [0,8];
      const lanceTo = side === '先手' ? [7,0] : [1,8];
      basePosition = movedPiece(position, side, '香', lanceFrom, lanceTo);
    }
    const before = getOpeningPlanScore(basePosition, side, 'おまかせ', castle);
    const placed = movedPiece(basePosition, side, '王', from, targets[index]);
    const after = getOpeningPlanScore(placed, side, 'おまかせ', castle);
    assert.ok(after > before, `${side} ${castle}: king on target square must improve plan score (${before} -> ${after})`);
  }
}


// moveNumber is a ply counter: strategy guidance must still work around move 23.
const lateOpeningPosition = { ...position, moveNumber: 45 };
const lateOpeningLanceMove = { from: [8,0], to: [7,0], promote: false };
assert.equal(legalMoves(lateOpeningPosition).some(m => m.from?.[0] === 8 && m.from?.[1] === 0 && m.to[0] === 7 && m.to[1] === 0), true);
assert.ok(getOpeningPlanSequenceBonus(lateOpeningPosition, [lateOpeningLanceMove], 'おまかせ', '穴熊') > 0,
  'opening guidance must remain active beyond 30 plies so anaguma can be completed');

// Anaguma: the corner lance must move before the king can occupy the corner.
for (const side of ['先手','後手']) {
  const kingFrom = side === '先手' ? [8,4] : [0,4];
  const lanceFrom = side === '先手' ? [8,0] : [0,8];
  const lanceTo = side === '先手' ? [7,0] : [1,8];
  const kingTo = side === '先手' ? [8,0] : [0,8];
  const before = getOpeningPlanScore(position, side, 'おまかせ', '穴熊');
  const cleared = movedPiece(position, side, '香', lanceFrom, lanceTo);
  const afterLance = getOpeningPlanScore(cleared, side, 'おまかせ', '穴熊');
  assert.ok(afterLance > before, side + ' anaguma: advancing the corner lance must be the first rewarded step');
  const kingMoved = movedPiece(cleared, side, '王', kingFrom, kingTo);
  assert.ok(getOpeningPlanScore(kingMoved, side, 'おまかせ', '穴熊') > afterLance,
    side + ' anaguma: king can enter the corner only after the lance moves');
}

const tacticalBoard = Array.from({ length: 9 }, () => Array(9).fill(null));
tacticalBoard[8][4] = { kind: '王', side: '先手' };
tacticalBoard[0][4] = { kind: '王', side: '後手' };
tacticalBoard[5][5] = { kind: '飛', side: '先手' };
tacticalBoard[7][0] = { kind: '飛', side: '後手' };
const tacticalPosition = {
  board: tacticalBoard,
  hands: position.hands,
  turn: '先手',
  moveNumber: 1,
};
const hangingRookLine = [
  { from: [5,5], to: [7,5], promote: false },
  { from: [7,0], to: [7,5], promote: false },
];
assert.equal(legalMoves(tacticalPosition).some(m => m.from?.[0] === 5 && m.from?.[1] === 5 && m.to[0] === 7 && m.to[1] === 5), true);
assert.equal(getOpeningPlanSequenceBonus(tacticalPosition, hangingRookLine, '四間飛車', 'おまかせ'), 0,
  'a PV that loses a rook to the opponent reply must not receive an opening-plan bonus');

console.log('Opening plan tests passed');