export type Side = '先手' | '後手';
export type PieceKind = '王'|'飛'|'角'|'金'|'銀'|'桂'|'香'|'歩'|'竜'|'馬'|'全'|'圭'|'杏'|'と';
export interface Piece { kind: PieceKind; side: Side }
export type Square = Piece | null;
export type Board = Square[][];
export type Hand = Record<'飛'|'角'|'金'|'銀'|'桂'|'香'|'歩', number>;
export type HandPiece = keyof Hand;
export interface Position { board: Board; hands: Record<Side, Hand>; turn: Side; moveNumber: number }
export interface Move { from?: [number,number]; to: [number,number]; drop?: Exclude<PieceKind,'王'|'竜'|'馬'|'全'|'圭'|'杏'|'と'>; promote?: boolean }
export interface PositionSnapshot { position: Position; move: Move; notation: string; gaveCheck: boolean }
export type GameResult = '先手勝ち'|'後手勝ち'|'千日手'|null;
