export type UsiInfo = {
  depth?: number;
  seldepth?: number;
  timeMs?: number;
  nodes?: number;
  nps?: number;
  score?: { type: 'cp' | 'mate'; value: number; bound?: 'lowerbound' | 'upperbound' };
  multipv?: number;
  pv: string[];
};

export type UsiBestMove = { move: string; ponder?: string };

export function parseUsiInfo(line: string): UsiInfo | null {
  const tokens = line.trim().split(/\s+/);
  if (tokens.shift() !== 'info') return null;
  const result: UsiInfo = { pv: [] };
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    if (token === 'depth' && next) result.depth = Number(next), i++;
    else if (token === 'seldepth' && next) result.seldepth = Number(next), i++;
    else if (token === 'time' && next) result.timeMs = Number(next), i++;
    else if (token === 'nodes' && next) result.nodes = Number(next), i++;
    else if (token === 'nps' && next) result.nps = Number(next), i++;
    else if (token === 'multipv' && next) result.multipv = Number(next), i++;
    else if (token === 'score' && next && (next === 'cp' || next === 'mate')) {
      const value = Number(tokens[i + 2]);
      if (Number.isFinite(value)) result.score = { type: next, value };
      i += 2;
    } else if ((token === 'lowerbound' || token === 'upperbound') && result.score) {
      result.score.bound = token;
    } else if (token === 'pv') {
      result.pv = tokens.slice(i + 1).filter(Boolean);
      break;
    }
  }
  return result;
}

export function parseUsiBestMove(line: string): UsiBestMove | null {
  const match = /^bestmove\s+(\S+)(?:\s+ponder\s+(\S+))?/.exec(line.trim());
  if (!match || match[1] === '(none)' || match[1] === 'resign' || match[1] === 'win') return null;
  return { move: match[1], ...(match[2] ? { ponder: match[2] } : {}) };
}

export function formatScore(score?: UsiInfo['score']): string {
  if (!score) return '—';
  if (score.type === 'mate') return `詰み ${score.value > 0 ? '+' : ''}${score.value}`;
  const pawns = score.value / 100;
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`;
}
