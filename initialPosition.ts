import type { Board, Hand, Piece, Position, Side } from './types';
const back: Piece['kind'][] = ['香','桂','銀','金','王','金','銀','桂','香'];
const emptyHand = (): Hand => ({飛:0,角:0,金:0,銀:0,桂:0,香:0,歩:0});
const make = (kind: Piece['kind'], side: Side): Piece => ({kind,side});
export function createInitialPosition(): Position {
  const board: Board = Array.from({length:9},()=>Array.from({length:9},()=>null));
  for(let file=0;file<9;file++) { board[0][file]=make(back[file],'後手'); board[2][file]=make('歩','後手'); board[6][file]=make('歩','先手'); board[8][file]=make(back[file],'先手'); }
  board[1][1]=make('飛','後手'); board[1][7]=make('角','後手'); board[7][1]=make('角','先手'); board[7][7]=make('飛','先手');
  return {board,hands:{先手:emptyHand(),後手:emptyHand()},turn:'先手',moveNumber:1};
}
export const otherSide = (side: Side): Side => side === '先手' ? '後手' : '先手';
