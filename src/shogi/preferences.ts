import type { Move, Position, Side } from './types';
import { applyMove } from './rules';

type Square = [number, number];
const defenders = ['金', '銀', '全', '圭', '杏', 'と'];
const other = (side: Side): Side => side === '先手' ? '後手' : '先手';

function locate(position: Position, side: Side, kinds: string[]) {
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
    const piece = position.board[r][c];
    if (piece?.side === side && kinds.includes(piece.kind)) return { r, c };
  }
  return null;
}
function at(position: Position, side: Side, square: Square, kinds: string[]) {
  const piece = position.board[square[0]]?.[square[1]];
  return !!piece && piece.side === side && kinds.includes(piece.kind);
}
const distance = (a: Square, b: Square) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

function guards(position: Position, side: Side, r: number, c: number) {
  let count = 0;
  for (let y = Math.max(0, r - 2); y <= Math.min(8, r + 2); y++) {
    for (let x = Math.max(0, c - 2); x <= Math.min(8, c + 2); x++) {
      if (y === r && x === c) continue;
      const piece = position.board[y][x];
      if (piece?.side === side && defenders.includes(piece.kind)) count++;
    }
  }
  return count;
}

/** Evaluate the rook's destination, not merely whether it has left its starting square. */
function rookScore(position: Position, side: Side, style: string) {
  const rook = locate(position, side, ['飛', '竜']);
  if (!rook) return 0;
  const homeFile = side === '先手' ? 7 : 1;
  if (style === '居飛車') return Math.max(0, 220 - Math.abs(rook.c - homeFile) * 70);

  const targetFiles: Record<string, number> = {
    '振り飛車': 4,
    '四間飛車': side === '先手' ? 3 : 5,
    '三間飛車': side === '先手' ? 2 : 6,
    '中飛車': 4,
    '向かい飛車': side === '先手' ? 1 : 7,
  };
  const target = targetFiles[style];
  if (target === undefined) return 0;
  let score = Math.max(0, 240 - Math.abs(rook.c - target) * 65);

  // For Ranging Rook, reward clearing the rook's horizontal development lane.
  // The rook can only slide toward its selected file when friendly pieces no
  // longer occupy the squares between its starting file and the destination.
  if (style !== '居飛車') {
    const home = side === '先手' ? 8 : 0;
    const rookRank = home + (side === '先手' ? -1 : 1);
    const startFile = side === '先手' ? 7 : 1;
    if (rook.r === rookRank && rook.c === startFile && target !== startFile) {
      const step = target > startFile ? 1 : -1;
      for (let file = startFile + step; file !== target + step; file += step) {
        const blocker = position.board[rookRank][file];
        if (!blocker) score += 24;
        else if (blocker.side !== side) score -= 70;
        else score -= 18;
      }
    }
  }
  return score;
}

function castleScore(position: Position, side: Side, castle: string) {
  const king = locate(position, side, ['王']);
  if (!king) return 0;
  const home = side === '先手' ? 8 : 0;
  const forward = side === '先手' ? -1 : 1;
  const outer = side === '先手' ? 0 : 8;
  const opposite = side === '先手' ? 7 : 1;
  const targets: Record<string, Square> = {
    '居玉': [home, 4],
    '美濃囲い': [home + forward, side === '先手' ? 1 : 7],
    '高美濃囲い': [home + forward, side === '先手' ? 1 : 7],
    '銀冠': [home + 2 * forward, side === '先手' ? 1 : 7],
    '穴熊': [home, outer],
    '矢倉囲い': [home + forward, side === '先手' ? 2 : 6],
    '船囲い': [home + forward, opposite],
    '左美濃': [home + forward, 3],
  };
  const target = targets[castle];
  if (!target) return 0;

  let score = Math.max(0, 250 - distance([king.r, king.c], target) * 58);
  score += Math.min(70, guards(position, side, king.r, king.c) * 17);

  // Reward clearing the king's actual route into the selected castle.
  // This is especially important for Anaguma: the lance must leave the
  // corner before the king can enter it.
  if (castle === '穴熊') {
    const towardCorner = side === '先手' ? -1 : 1;
    if (king.c !== target[1]) {
      for (let c = king.c + towardCorner; c !== target[1]; c += towardCorner) {
        const blocker = position.board[home][c];
        if (!blocker) score += 42;
        else if (blocker.side !== side) score -= 90;
        else score -= 35; // A friendly piece still occupying the king's route must move.
      }
    }
    const corner = position.board[target[0]][target[1]];
    if (!corner) score += 55;
    else if (corner.side === side && corner.kind !== '香') score -= 100;
    const lance = position.board[home + forward][outer];
    if (lance?.side === side && lance.kind === '香') score += 75;
    // Shell-piece placement is scored once by the shared shell map below.
    // Avoid duplicate rewards for the old, mismatched corner squares.
  }

  const gold = ['金', '全'];
  const silver = ['銀', '全'];
  const shell: Record<string, { square: Square; kinds: string[] }[]> = {
    '美濃囲い': [
      { square: [home + forward, side === '先手' ? 2 : 6], kinds: gold },
      { square: [home + 2 * forward, side === '先手' ? 1 : 7], kinds: silver },
    ],
    '高美濃囲い': [
      { square: [home + forward, side === '先手' ? 2 : 6], kinds: gold },
      { square: [home + 2 * forward, side === '先手' ? 1 : 7], kinds: silver },
      { square: [home + 2 * forward, side === '先手' ? 2 : 6], kinds: gold },
    ],
    '銀冠': [
      { square: [home + forward, side === '先手' ? 2 : 6], kinds: gold },
      { square: [home + 2 * forward, side === '先手' ? 1 : 7], kinds: silver },
      { square: [home + 3 * forward, side === '先手' ? 1 : 7], kinds: silver },
    ],
    '穴熊': [
      // Standard corner shell: keep the king's back-rank route clear;
      // the golds and silver settle on the rank in front of the corner.
      { square: [home + forward, outer + (side === '先手' ? 1 : -1)], kinds: gold },
      { square: [home + forward, outer + (side === '先手' ? 2 : -2)], kinds: gold },
      { square: [home + 2 * forward, outer + (side === '先手' ? 1 : -1)], kinds: silver },
      { square: [home + forward, outer], kinds: ['香'] },
    ],
    '矢倉囲い': [
      { square: [home + forward, side === '先手' ? 3 : 5], kinds: gold },
      { square: [home + 2 * forward, side === '先手' ? 2 : 6], kinds: silver },
    ],
    '船囲い': [
      { square: [home + forward, side === '先手' ? 6 : 2], kinds: gold },
      { square: [home + 2 * forward, opposite], kinds: silver },
    ],
    '左美濃': [
      { square: [home + forward, 4], kinds: gold },
      { square: [home + 2 * forward, 3], kinds: silver },
    ],
  };

  for (const item of shell[castle] ?? []) {
    if (at(position, side, item.square, item.kinds)) {
      score += 52;
      continue;
    }
    let nearest = 4;
    for (let r = Math.max(0, item.square[0] - 2); r <= Math.min(8, item.square[0] + 2); r++) {
      for (let c = Math.max(0, item.square[1] - 2); c <= Math.min(8, item.square[1] + 2); c++) {
        const piece = position.board[r][c];
        if (piece?.side === side && item.kinds.includes(piece.kind)) {
          nearest = Math.min(nearest, Math.abs(r - item.square[0]) + Math.abs(c - item.square[1]));
        }
      }
    }
    score += Math.max(0, 20 - nearest * 5);
  }
  return score;
}

function styleScore(position: Position, side: Side, style: string) {
  const king = locate(position, side, ['王']);
  const home = side === '先手' ? 8 : 0;
  const forward = side === '先手' ? -1 : 1;

  if ((style === '矢倉' || style === '雁木') && king) {
    const yagura = style === '矢倉';
    const target: Square = yagura ? [home + forward, side === '先手' ? 2 : 6] : [home, 4];
    const gold: Square = [home + forward, yagura ? (side === '先手' ? 3 : 5) : (side === '先手' ? 5 : 3)];
    const second: Square = [home + (yagura ? 2 : 1) * forward, yagura ? (side === '先手' ? 2 : 6) : (side === '先手' ? 5 : 3)];
    return Math.max(0, (yagura ? 190 : 150) - distance([king.r, king.c], target) * 38)
      + Math.min(65, guards(position, side, king.r, king.c) * 16)
      + (at(position, side, gold, yagura ? ['金', '全'] : ['銀', '全']) ? 55 : 0)
      + (at(position, side, second, yagura ? ['銀', '全'] : ['金', '全']) ? 45 : 0);
  }
  if (style === '角換わり') return position.hands[side].角 > 0 && position.hands[other(side)].角 > 0 ? 160 : 0;
  if (style === '相掛かり') {
    let count = 0;
    for (let r = 0; r < 9; r++) for (let c = 2; c <= 6; c++) {
      const piece = position.board[r][c];
      if (piece?.side === side && piece.kind === '歩') count += Math.max(0, Math.min(5, side === '先手' ? 6 - r : r - 2)) * 8;
    }
    return Math.min(180, count);
  }
  if (['居飛車', '振り飛車', '四間飛車', '三間飛車', '中飛車', '向かい飛車'].includes(style)) {
    return rookScore(position, side, style);
  }
  return 0;
}

function total(position: Position, side: Side, style: string, castle: string) {
  return (style === 'おまかせ' || style === 'その他' ? 0 : styleScore(position, side, style))
    + (castle === 'おまかせ' || castle === 'その他' ? 0 : castleScore(position, side, castle));
}

/**
 * Apply opening-plan preferences as a small centipawn adjustment.
 * The plan is most relevant in the opening and fades out before the middlegame,
 * so it cannot keep pulling the engine away from tactical play indefinitely.
 */
export function getMovePreferenceBonus(position: Position, move: Move, style: string, castle: string) {
  if ((style === 'おまかせ' || style === 'その他') && (castle === 'おまかせ' || castle === 'その他')) return 0;
  if (position.moveNumber >= 30) return 0;

  const after = applyMove(position, move);
  const progress = total(after, position.turn, style, castle) - total(position, position.turn, style, castle);
  const openingWeight = position.moveNumber <= 12
    ? 1
    : (30 - position.moveNumber) / 18;
  const centipawnBonus = Math.max(-120, Math.min(120, progress * 2));
  return Math.round(centipawnBonus * openingWeight);
}


/**
 * Evaluate how much a candidate PV advances the selected opening plan.
 * A longer PV is important because castles and Ranging Rook development need
 * several preparatory moves. The engine score remains a safety gate in App.tsx:
 * this bonus chooses the preferred plan only among tactically close candidates.
 */
export function getMoveSequencePreferenceBonus(position: Position, moves: Move[], style: string, castle: string) {
  if (!moves.length || position.moveNumber >= 30
    || ((style === 'おまかせ' || style === 'その他') && (castle === 'おまかせ' || castle === 'その他'))) return 0;

  // Replay the whole PV to keep the board synchronized, but only reward
  // improvements made by the side whose profile is being evaluated.
  // A final-position-only score can hide good setup moves when the opponent
  // later changes the position; accumulating each own move avoids that.
  let current = position;
  let ownMoveIndex = 0;
  let accumulated = 0;
  for (const move of moves.slice(0, 20)) {
    const movingSide = current.turn;
    const before = movingSide === position.turn
      ? total(current, position.turn, style, castle)
      : 0;
    current = applyMove(current, move);
    if (movingSide !== position.turn) continue;

    const after = total(current, position.turn, style, castle);
    const progress = after - before;
    const discount = Math.pow(0.72, ownMoveIndex);
    accumulated += Math.max(-120, Math.min(120, progress * 2)) * discount;
    ownMoveIndex++;
  }

  const openingWeight = position.moveNumber <= 12 ? 1 : (30 - position.moveNumber) / 18;
  return Math.round(Math.max(-650, Math.min(650, accumulated * 3.8 * openingWeight)));
}
