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
    const before = getOpeningPlanScore(position, side, 'おまかせ', castle);
    const placed = movedPiece(position, side, '王', from, targets[index]);
    const after = getOpeningPlanScore(placed, side, 'おまかせ', castle);
    assert.ok(after > before, `${side} ${castle}: king on target square must improve plan score (${before} -> ${after})`);
  }
}

console.log('Opening plan tests passed');