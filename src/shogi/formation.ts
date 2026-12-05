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
      else if (plyCount >= 10 && rook.r !== (side === '先手' ? 7 : 1)) result.strategy = '居飛車';
    }
  }
  return result;
}

/** A short low two-pulse buzzer, triggered by a move interaction. */
export function playFormationSound(): void {
  try {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(145, context.currentTime);
    oscillator.frequency.setValueAtTime(118, context.currentTime + 0.13);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.setValueAtTime(0.095, context.currentTime + 0.012);
    gain.gain.setValueAtTime(0.0001, context.currentTime + 0.095);
    gain.gain.setValueAtTime(0.095, context.currentTime + 0.14);
    gain.gain.setValueAtTime(0.0001, context.currentTime + 0.245);
    oscillator.connect(gain);
    gain.connect(context.destination);
    void context.resume();
    oscillator.start();
    oscillator.stop(context.currentTime + 0.26);
    oscillator.onended = () => { void context.close(); };
  } catch {
    // Sound is optional; formation labels still appear when audio is unavailable.
  }
}
