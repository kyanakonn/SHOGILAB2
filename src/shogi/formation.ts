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
      const initialCol = side === '先手' ? 7 : 1;
      if (rook.c !== initialCol) result.strategy = '振り飛車';
      else if (plyCount >= 10 && rook.r !== (side === '先手' ? 7 : 1)) result.strategy = '居飛車';
    }
  }
  return result;
}

/** A short, bright handbell-like chime for a detected formation. */
export function playFormationSound(): void {
  try {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.13, context.currentTime + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.72);
    master.connect(context.destination);
    for (const [frequency, volume] of [[1046.5, 1], [1568, 0.32], [2093, 0.12]] as const) {
      const oscillator = context.createOscillator();
      const partialGain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      partialGain.gain.value = volume;
      oscillator.connect(partialGain);
      partialGain.connect(master);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.74);
    }
    void context.resume();
    window.setTimeout(() => { void context.close(); }, 900);
  } catch {
    // Sound is optional; formation labels still appear when audio is unavailable.
  }
}


/** A short two-tone electronic alarm played when the game reaches checkmate. */
export function playCheckmateSiren(): void {
  try {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.025);
    master.connect(context.destination);

    // Alternating rising/falling tones create a compact mechanical "puu-puu" siren.
    const pulseMs = 220;
    for (let i = 0; i < 4; i++) {
      const start = context.currentTime + i * (pulseMs / 1000);
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(i % 2 === 0 ? 720 : 980, start);
      oscillator.frequency.linearRampToValueAtTime(i % 2 === 0 ? 980 : 720, start + 0.18);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(0.75, start + 0.018);
      envelope.gain.setValueAtTime(0.75, start + 0.16);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.start(start);
      oscillator.stop(start + 0.21);
    }
    void context.resume();
    window.setTimeout(() => { void context.close(); }, 1200);
  } catch {
    // The game result remains available even if browser audio is unavailable.
  }
}
