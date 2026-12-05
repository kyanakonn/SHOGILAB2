import type { Position, Side } from './types';

export type SideFormation = { strategy?: string; castle?: string };

function countNearbyDefenders(position: Position, side: Side, row: number, col: number): number {
  let count = 0;
  for (let r = Math.max(0, row - 2); r <= Math.min(8, row + 2); r++) {
    for (let c = Math.max(0, col - 2); c <= Math.min(8, col + 2); c++) {
      if (r === row && c === col) continue;
      const piece = position.board[r][c];
      if (piece?.side === side && ['金', '銀', '全', '王'].includes(piece.kind)) count++;
    }
  }
  return count;
}

/** Conservative formation hints based on visible king/rook placement, not engine claims. */
export function detectSideFormations(position: Position, plyCount: number, side: Side): SideFormation {
  const result: SideFormation = {};
  const king = position.board.flatMap((row, r) => row.map((piece, c) => ({ piece, r, c })))
    .find(item => item.piece?.side === side && item.piece.kind === '王');
  const homeRow = side === '先手' ? 8 : 0;
  const forward = side === '先手' ? -1 : 1;
  if (king && plyCount >= 4 && countNearbyDefenders(position, side, king.r, king.c) >= 2) {
    if (king.r === homeRow && (king.c === 0 || king.c === 8)) result.castle = '穴熊囲い';
    else if (king.r === homeRow + forward && (king.c === 1 || king.c === 7)) result.castle = '美濃囲い';
    else if (king.r === homeRow + forward && king.c === 4) result.castle = '矢倉囲い';
  }

  if (plyCount >= 4) {
    const rook = position.board.flatMap((row, r) => row.map((piece, c) => ({ piece, r, c })))
      .find(item => item.piece?.side === side && (item.piece.kind === '飛' || item.piece.kind === '竜'));
    if (rook) {
      const initialCol = side === '先手' ? 1 : 7;
      if (rook.c !== initialCol) result.strategy = '振り飛車';
      else if (plyCount >= 10 && (rook.r !== homeRow - forward || rook.c !== initialCol)) result.strategy = '居飛車';
    }
  }
  return result;
}

/** A short two-note chime; called only from a move click (user gesture). */
export function playFormationSound(): void {
  try {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.24);
    gain.connect(context.destination);
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, context.currentTime);
    oscillator.frequency.setValueAtTime(1174.66, context.currentTime + 0.09);
    oscillator.connect(gain);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.25);
    oscillator.onended = () => { void context.close(); };
  } catch {
    // Sound is optional; formation labels still appear when audio is unavailable.
  }
}
