import type { Move, Position, Side } from './types';
import { applyMove, legalMoves } from './rules';

type Square = [number, number];
type Step = { label: string; square: (side: Side) => Square; kinds: string[]; complete?: (position: Position, side: Side) => boolean };
type Plan = { steps: Step[] };

const home = (side: Side) => side === '先手' ? 8 : 0;
const forward = (side: Side) => side === '先手' ? -1 : 1;
const near = (position: Position, side: Side, square: Square, kinds: string[]) => {
  let best = 99;
  for (let r = Math.max(0, square[0] - 2); r <= Math.min(8, square[0] + 2); r++) {
    for (let c = Math.max(0, square[1] - 2); c <= Math.min(8, square[1] + 2); c++) {
      const piece = position.board[r][c];
      if (piece?.side === side && kinds.includes(piece.kind)) {
        best = Math.min(best, Math.abs(r - square[0]) + Math.abs(c - square[1]));
      }
    }
  }
  return best;
};
const target = (label: string, square: (side: Side) => Square, ...kinds: string[]): Step => ({ label, square, kinds });
const condition = (label: string, complete: (position: Position, side: Side) => boolean): Step => ({ label, square: () => [4, 4], kinds: [], complete });

function strategyPlan(style: string): Plan | null {
  // Board columns are 0=９筋 ... 8=１筋. Both sides use the same
  // absolute file coordinates; only their home ranks differ.
  const rookFile: Record<string, (side: Side) => number> = {
    '居飛車': side => side === '先手' ? 7 : 1, // ２筋 / ８筋 (keep the rook home)
    '振り飛車': () => 4,                       // ５筋を目安にする
    '四間飛車': () => 5,                       // ４筋
    '三間飛車': () => 6,                       // ３筋
    '中飛車': () => 4,                         // ５筋
    '向かい飛車': side => side === '先手' ? 1 : 7, // 先手８筋・後手２筋
  };
  if (rookFile[style]) {
    const file = rookFile[style];
    const initialFile = (side: Side) => side === '先手' ? 7 : 1;
    const isRangingRook = style !== '居飛車';
    const hasRookAt = (position: Position, side: Side, square: Square) => {
      const piece = position.board[square[0]][square[1]];
      return piece?.side === side && (piece.kind === '飛' || piece.kind === '竜');
    };
    const rookStep = (
      label: string,
      square: (side: Side) => Square,
      completedAt: Array<(side: Side) => Square> = [],
    ): Step => ({
      label,
      square,
      kinds: ['飛', '竜'],
      // A route milestone remains complete after the rook advances to a later
      // stage; otherwise leaving ２六 for ５六 would erase all progress.
      complete: (position, side) => [square, ...completedAt].some(targetSquare =>
        hasRookAt(position, side, targetSquare(side))),
    });
    const liftSquare = (side: Side): Square => [home(side) + 3 * forward(side), initialFile(side)];
    const swingSquare = (side: Side): Square => [home(side) + 3 * forward(side), file(side)];
    const settleSquare = (side: Side): Square => [home(side) + forward(side), file(side)];
    const genericRangingStep: Step = {
      label: '飛車を中央側の筋へ振る',
      square: side => [home(side) + forward(side), 4],
      kinds: ['飛', '竜'],
      // Generic 振り飛車 must allow 四間飛車・三間飛車なども選べる。
      // ４八のような通常の振り先も認め、５筋だけに固定しない。
      complete: (position, side) => {
        for (let r = 0; r < 9; r++) for (let col = 2; col <= 6; col++) {
          const piece = position.board[r][col];
          const rankDistance = (r - home(side)) * forward(side);
          if (piece?.side === side && (piece.kind === '飛' || piece.kind === '竜')
            && col !== initialFile(side) && rankDistance >= 0 && rankDistance <= 3) return true;
        }
        return false;
      },
    };
    const rookSteps: Step[] = style === '振り飛車' ? [genericRangingStep] : isRangingRook ? [
      // Typical rook-lift route: ２八→２六→５六→５八 (sente),
      // mirrored for gote.
      rookStep('飛車を浮き飛車の位置へ上げる', liftSquare, [swingSquare, settleSquare]),
      rookStep('飛車を指定筋へ振る', swingSquare, [settleSquare]),
      rookStep('飛車を自陣側へ引き付ける', settleSquare),
    ] : [
      target('飛車を居飛車の位置に保つ', side => [home(side) + forward(side), file(side)], '飛', '竜'),
    ];
    return { steps: [
      ...rookSteps,
      target('銀を中央側へ展開', side => [home(side) + 2 * forward(side), side === '先手' ? 3 : 5], '銀', '全'),
      target('金を銀の後ろへ整備', side => [home(side) + forward(side), side === '先手' ? 3 : 5], '金', '全'),
      target('角を斜め前へ展開', side => [home(side) + (side === '先手' ? -3 : 3), side === '先手' ? 3 : 5], '角', '馬'),
    ] };
  }
  if (style === '矢倉') return { steps: [
    target('銀を７七・３三方面へ', side => [home(side) + 2 * forward(side), side === '先手' ? 2 : 6], '銀', '全'),
    target('金を玉側へ配置', side => [home(side) + forward(side), side === '先手' ? 3 : 5], '金', '全'),
    target('玉を矢倉位置へ移動', side => [home(side) + forward(side), side === '先手' ? 2 : 6], '王'),
  ] };
  if (style === '角換わり') return { steps: [
    condition('双方の角を持ち駒にする', (position, side) => position.hands[side].角 > 0 && position.hands[side === '先手' ? '後手' : '先手'].角 > 0),
    target('右銀を前進', side => [home(side) + 2 * forward(side), side === '先手' ? 5 : 3], '銀', '全'),
    target('左銀を整備', side => [home(side) + 2 * forward(side), side === '先手' ? 3 : 5], '銀', '全'),
  ] };
  if (style === '相掛かり') return { steps: [
    target('飛車先の歩を前進', side => [home(side) + (side === '先手' ? -3 : 3), side === '先手' ? 7 : 1], '歩', 'と'),
    target('中央の歩を前進', side => [home(side) + (side === '先手' ? -2 : 2), 4], '歩', 'と'),
    target('銀を中央へ展開', side => [home(side) + 2 * forward(side), side === '先手' ? 5 : 3], '銀', '全'),
  ] };
  if (style === '雁木') return { steps: [
    target('左銀を雁木位置へ', side => [home(side) + forward(side), side === '先手' ? 5 : 3], '銀', '全'),
    target('金を中央に配置', side => [home(side), side === '先手' ? 5 : 3], '金', '全'),
    target('右銀を整備', side => [home(side) + 2 * forward(side), side === '先手' ? 3 : 5], '銀', '全'),
  ] };
  return null;
}

function castlePlan(castle: string): Plan | null {
  const sideFile = (side: Side, sente: number, gote: number) => side === '先手' ? sente : gote;
  const f = forward;
  const h = home;
  const kingTargets: Record<string, (side: Side) => Square> = {
    '居玉': side => [h(side), 4],
    '矢倉囲い': side => [h(side) + f(side), sideFile(side, 2, 6)],
    // 美濃囲いの玉は先手２八・後手８二へ寄せる。
    '美濃囲い': side => [h(side) + f(side), sideFile(side, 7, 1)],
    '高美濃囲い': side => [h(side) + f(side), sideFile(side, 7, 1)],
    '銀冠': side => [h(side) + 2 * f(side), sideFile(side, 7, 1)],
    '穴熊': side => [h(side), sideFile(side, 0, 8)],
    // 船囲いは玉を６筋側へ、左美濃は８筋側へ寄せる。
    '船囲い': side => [h(side) + f(side), sideFile(side, 3, 5)],
    '左美濃': side => [h(side) + f(side), sideFile(side, 1, 7)],
  };
  const king = kingTargets[castle];
  if (!king) return null;
  // Anaguma must clear the corner with the lance before the king can enter it.
  const steps: Step[] = castle === '穴熊'
    ? [target('香を前進させて玉の通路を開ける', side => [h(side) + f(side), sideFile(side, 0, 8)], '香')]
    : [target('玉を指定位置へ移動', king, '王')];
  if (castle === '居玉') return { steps };
  if (castle === '美濃囲い' || castle === '高美濃囲い' || castle === '銀冠') {
    // 先手の美濃は３八金・４七銀を基本形の目安にする。後手は左右反転。
    steps.push(target('金を玉の隣へ配置', side => [h(side) + f(side), sideFile(side, 6, 2)], '金', '全'));
    steps.push(target('銀を４七・６三方面へ展開', side => [h(side) + 2 * f(side), sideFile(side, 5, 3)], '銀', '全'));
    if (castle === '高美濃囲い' || castle === '銀冠') {
      steps.push(target('上部の金を補強', side => [h(side) + f(side), 4], '金', '全'));
    }
    if (castle === '銀冠') {
      steps.push(target('銀冠の上部へ銀を配置', side => [h(side) + 2 * f(side), sideFile(side, 6, 2)], '銀', '全'));
    }
  } else if (castle === '穴熊') {
    // Sente Anaguma: 玉9九, 金8八・7八, 銀7七. Gote is mirrored at 1一.
    // Reward each king step toward the correct corner so the plan is actionable
    // before the king reaches the final square.
    const kingRoute = (side: Side): Square[] => side === '先手'
      ? [[8,3], [8,2], [8,1], [8,0]]
      : [[0,5], [0,6], [0,7], [0,8]];
    for (let index = 0; index < 4; index++) {
      const stage = index;
      steps.push({
        label: `玉を穴熊側へ移動（${index + 1}/4）`,
        square: side => kingRoute(side)[stage],
        kinds: ['王'],
        complete: (position, side) => kingRoute(side).slice(stage).some(([r, col]) => {
          const piece = position.board[r][col];
          return piece?.side === side && piece.kind === '王';
        }),
      });
    }
    steps.push(target('穴熊の金を配置', side => [h(side) + f(side), sideFile(side, 1, 7)], '金', '全'));
    steps.push(target('穴熊の銀を配置', side => [h(side) + 2 * f(side), sideFile(side, 2, 6)], '銀', '全'));
    steps.push(target('穴熊の外側を金で補強', side => [h(side) + f(side), sideFile(side, 2, 6)], '金', '全'));
  } else {
    steps.push(target('金を玉の近くへ配置', side => [h(side) + f(side), sideFile(side, 3, 5)], '金', '全'));
    steps.push(target('銀を玉の近くへ配置', side => [h(side) + 2 * f(side), sideFile(side, 2, 6)], '銀', '全'));
  }
  return { steps };
}

function scorePlan(position: Position, side: Side, plan: Plan | null): number {
  if (!plan) return 0;
  let score = 0;
  let previousComplete = true;
  for (let index = 0; index < plan.steps.length; index++) {
    const step = plan.steps[index];
    const distance = near(position, side, step.square(side), step.kinds);
    const complete = step.complete ? step.complete(position, side) : distance === 0;
    // Later milestones receive full weight only after the earlier stage is met.
    const stageWeight = previousComplete ? 1 : 0.28;
    score += (complete ? 100 : Math.max(0, 42 - distance * 14)) * stageWeight;
    previousComplete = previousComplete && complete;
  }
  return score;
}

/** Ordered, side-aware opening-plan progress. */
export function getOpeningPlanScore(position: Position, side: Side, style: string, castle: string): number {
  const styleScore = style === 'おまかせ' || style === 'その他' ? 0 : scorePlan(position, side, strategyPlan(style));
  const castleScore = castle === 'おまかせ' || castle === 'その他' ? 0 : scorePlan(position, side, castlePlan(castle));
  return styleScore + castleScore;
}

const MATERIAL_VALUE: Record<string, number> = {
  飛: 1000, 竜: 1050, 角: 900, 馬: 950, 金: 600, 銀: 500, 全: 600,
  桂: 350, 圭: 600, 香: 300, 杏: 600, 歩: 100, と: 600,
};
function materialBalance(position: Position, side: Side): number {
  let balance = 0;
  for (const row of position.board) for (const piece of row) {
    if (!piece || piece.kind === '王') continue;
    const value = MATERIAL_VALUE[piece.kind] ?? 0;
    balance += piece.side === side ? value : -value;
  }
  for (const handSide of ['先手', '後手'] as Side[]) {
    for (const [kind, count] of Object.entries(position.hands[handSide])) {
      const value = (MATERIAL_VALUE[kind] ?? 0) * count;
      balance += handSide === side ? value : -value;
    }
  }
  return balance;
}

/**
 * Compare legal PVs by the progress they make through the selected ordered plans.
 * Every replayed move is checked against the local rules before it is applied.
 */
export function getOpeningPlanSequenceBonus(position: Position, moves: Move[], style: string, castle: string): number {
  if (!moves.length || position.moveNumber >= 60) return 0;
  let current = position;
  let accumulated = 0;
  let ownIndex = 0;
  const first = moves[0];
  const firstIsLegal = legalMoves(position).some(candidate =>
    candidate.to[0] === first.to[0] && candidate.to[1] === first.to[1]
    && candidate.promote === first.promote && candidate.drop === first.drop
    && ((!candidate.from && !first.from) || (!!candidate.from && !!first.from
      && candidate.from[0] === first.from[0] && candidate.from[1] === first.from[1]))
  );
  if (!firstIsLegal) return 0;
  // App.tsx parses every PV ply with parseLegalUsiMove before passing it here.
  // Validate the root once more as a defensive boundary, then avoid regenerating
  // all legal moves for every ply (important on slower mobile devices).
  for (const move of moves.slice(0, 20)) {
    const movingSide = current.turn;
    const before = movingSide === position.turn ? getOpeningPlanScore(current, position.turn, style, castle) : 0;
    current = applyMove(current, move);
    if (movingSide === position.turn) {
      const after = getOpeningPlanScore(current, position.turn, style, castle);
      accumulated += (after - before) * Math.pow(0.76, ownIndex);
      ownIndex++;
    }
  }
  // A formation bonus must never rescue a line that simply drops material.
  // Compare after the opponent's reply (and our next reply when present), so
  // ordinary exchanges and immediate recaptures are not mistaken for blunders.
  if (moves.length >= 2) {
    let safetyPosition = position;
    for (const move of moves.slice(0, 3)) safetyPosition = applyMove(safetyPosition, move);
    if (materialBalance(safetyPosition, position.turn) - materialBalance(position, position.turn) <= -300) return 0;
  }
  // moveNumber advances on every ply, so keep the plan active through 30 full moves.
  const fade = position.moveNumber <= 24 ? 1 : Math.max(0, (60 - position.moveNumber) / 36);
  return Math.round(Math.max(-520, Math.min(520, accumulated * 1.8 * fade)));
}
