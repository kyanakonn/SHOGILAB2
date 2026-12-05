import type { Board, Hand, Move, PieceKind, Position, Side } from './types';
import { otherSide } from './initialPosition';

const promoteMap: Partial<Record<PieceKind,PieceKind>> = {飛:'竜',角:'馬',銀:'全',桂:'圭',香:'杏',歩:'と'};
const unpromoteMap: Partial<Record<PieceKind,PieceKind>> = {竜:'飛',馬:'角',全:'銀',圭:'桂',杏:'香',と:'歩'};
const handKinds = ['飛','角','金','銀','桂','香','歩'] as const;
const goldSteps: [number,number][] = [[1,-1],[1,0],[1,1],[0,-1],[0,1],[-1,0]];
const inside = (r:number,c:number) => r>=0&&r<9&&c>=0&&c<9;
const forward = (side:Side) => side==='先手' ? -1 : 1;
const baseKind = (k:PieceKind): PieceKind => unpromoteMap[k] ?? k;
const zone = (side:Side,r:number) => side==='先手' ? r<=2 : r>=6;
const deadRank = (kind:PieceKind,side:Side,r:number) => (kind==='歩'||kind==='香') && (side==='先手'?r===0:r===8) || kind==='桂' && (side==='先手'?r<=1:r>=7);
function attacksFrom(board:Board,r:number,c:number): [number,number][] {
  const p=board[r][c]; if(!p) return [];
  const f=forward(p.side), k=p.kind; const out:[number,number][]=[];
  const step=(dr:number,dc:number)=>{const nr=r+dr,nc=c+dc;if(inside(nr,nc))out.push([nr,nc]);};
  const ray=(dr:number,dc:number)=>{let nr=r+dr,nc=c+dc;while(inside(nr,nc)){out.push([nr,nc]);if(board[nr][nc])break;nr+=dr;nc+=dc;}};
  if(k==='王'){for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(dr||dc)step(dr,dc);return out;}
  if(k==='金'||['全','圭','杏','と'].includes(k)){for(const [dr,dc] of goldSteps)step(dr*f,dc);return out;}
  if(k==='銀'){for(const [dr,dc] of [[1,-1],[1,0],[1,1],[-1,-1],[-1,1]] as [number,number][])step(dr*f,dc);return out;}
  if(k==='桂'){step(2*f,-1);step(2*f,1);return out;}
  if(k==='歩'){step(f,0);return out;}
  if(k==='香'){ray(f,0);return out;}
  if(k==='飛'||k==='竜'){ray(-1,0);ray(1,0);ray(0,-1);ray(0,1);if(k==='竜'){step(-1,-1);step(-1,1);step(1,-1);step(1,1);}return out;}
  if(k==='角'||k==='馬'){ray(-1,-1);ray(-1,1);ray(1,-1);ray(1,1);if(k==='馬'){step(-1,0);step(1,0);step(0,-1);step(0,1);}return out;}
  return out;
}
export function isSquareAttacked(board:Board,r:number,c:number,by:Side):boolean {
  for(let sr=0;sr<9;sr++)for(let sc=0;sc<9;sc++){const p=board[sr][sc];if(p?.side===by&&attacksFrom(board,sr,sc).some(([ar,ac])=>ar===r&&ac===c))return true;}return false;
}
export function isInCheck(position:Position,side:Side=position.turn):boolean {
  let king:[number,number]|null=null;
  for(let r=0;r<9;r++)for(let c=0;c<9;c++){const p=position.board[r][c];if(p?.side===side&&p.kind==='王')king=[r,c];}
  return king ? isSquareAttacked(position.board,king[0],king[1],otherSide(side)) : true;
}
function pseudoMoves(position:Position,side:Side):Move[]{
  const {board,hands}=position;const moves:Move[]=[];
  for(let r=0;r<9;r++)for(let c=0;c<9;c++){
    const p=board[r][c];if(!p||p.side!==side)continue;
    for(const [nr,nc] of attacksFrom(board,r,c)){const target=board[nr][nc];if(target?.side===side||target?.kind==='王')continue;
      const canPromote=!!promoteMap[p.kind]&&(zone(side,r)||zone(side,nr));
      const mandatory=deadRank(p.kind,side,nr);
      if(canPromote)moves.push({from:[r,c],to:[nr,nc],promote:true});
      if(!mandatory)moves.push({from:[r,c],to:[nr,nc],promote:false});
    }
  }
  for(const kind of handKinds){if(hands[side][kind]<=0)continue;for(let r=0;r<9;r++)for(let c=0;c<9;c++){
    if(board[r][c]||deadRank(kind,side,r))continue;
    if(kind==='歩'&&board.some(row=>row[c]?.side===side&&row[c]?.kind==='歩'))continue;
    moves.push({to:[r,c],drop:kind});
  }}
  return moves;
}
export function applyMove(position:Position,move:Move):Position {
  const board=position.board.map(row=>row.map(p=>p?{...p}:null));
  const hands={先手:{...position.hands.先手},後手:{...position.hands.後手}};
  if(move.drop){hands[position.turn][move.drop]--;board[move.to[0]][move.to[1]]={kind:move.drop,side:position.turn};}
  else if(move.from){const [fr,fc]=move.from;const piece=board[fr][fc];if(!piece)throw new Error('移動元に駒がありません');const captured=board[move.to[0]][move.to[1]];if(captured){const base=baseKind(captured.kind);if(base!=='王'&&handKinds.includes(base as typeof handKinds[number]))hands[position.turn][base as keyof Hand]++;}
    board[fr][fc]=null;board[move.to[0]][move.to[1]]={kind:move.promote?(promoteMap[piece.kind]??piece.kind):piece.kind,side:piece.side};
  }
  return {board,hands,turn:otherSide(position.turn),moveNumber:position.moveNumber+1};
}
function legalMovesInternal(position:Position,includePawnMate:boolean):Move[]{
  const side=position.turn;const candidates=pseudoMoves(position,side);
  return candidates.filter(m=>{
    const next=applyMove(position,m);if(isInCheck(next,side))return false;
    if(includePawnMate&&m.drop==='歩'&&isInCheck(next,next.turn)&&legalMovesInternal(next,false).length===0)return false;
    return true;
  });
}
export function legalMoves(position:Position):Move[]{return legalMovesInternal(position,true);}
export function legalMovesFrom(position:Position,r:number,c:number):Move[]{return legalMoves(position).filter(m=>m.from?.[0]===r&&m.from?.[1]===c);}
export function legalDrops(position:Position,kind:Move['drop']):Move[]{return legalMoves(position).filter(m=>m.drop===kind);}
export function moveToUsi(move:Move,side:Side):string {
  const sq=([r,c]:[number,number])=>`${9-c}${'abcdefghi'[r]}`;
  if(move.drop){const code=move.drop==='歩'?'P':move.drop==='香'?'L':move.drop==='桂'?'N':move.drop==='銀'?'S':move.drop==='金'?'G':move.drop==='角'?'B':'R';return `${code}*${sq(move.to)}`;}
  return `${sq(move.from!)}${sq(move.to)}${move.promote?'+':''}`;
}

/** Convert an engine USI move only when it matches a legal move in this position. */
export function parseLegalUsiMove(position:Position, usi:string):Move|null {
  const normalized=usi.trim().replace(/^([plnsgbr])\\*/i,(_match,piece:string)=>`${piece.toUpperCase()}*`);
  if(!/^(?:[PLNSGBRKplnsgbrk]\*[1-9][a-i]|[1-9][a-i][1-9][a-i]\+?)$/.test(normalized))return null;
  return legalMoves(position).find(move=>moveToUsi(move,position.turn)===normalized)??null;
}
export function toSfen(position:Position):string {
  const map:Record<PieceKind,string>={王:'K',飛:'R',角:'B',金:'G',銀:'S',桂:'N',香:'L',歩:'P',竜:'+R',馬:'+B',全:'+S',圭:'+N',杏:'+L',と:'+P'};
  const rows=position.board.map(row=>{let s='',empty=0;for(const p of row){if(!p){empty++;continue;}if(empty){s+=empty;empty=0;}const v=map[p.kind];s+=p.side==='先手'?v:v.toLowerCase();}if(empty)s+=empty;return s;}).join('/');
  let hand='';for(const side of ['先手','後手'] as Side[])for(const k of ['飛','角','金','銀','桂','香','歩'] as const){const n=position.hands[side][k];if(n)hand+=(n>1?n:'')+(side==='先手'?map[k]:map[k].toLowerCase());}
  return `${rows} ${position.turn==='先手'?'b':'w'} ${hand||'-'} ${position.moveNumber}`;
}
export function formatMove(move:Move,positionBefore:Position):string {
  const file=['１','２','３','４','５','６','７','８','９'];const rank=['一','二','三','四','五','六','七','八','九'];
  const label=move.drop?move.drop+'打':(positionBefore.board[move.from![0]][move.from![1]]?.kind??'')+(move.promote?'成':'');
  return `${file[8-move.to[1]]}${rank[move.to[0]]}${label}`;
}
export function positionKey(p:Position):string{return toSfen({...p,moveNumber:1});}
export function getGameStatus(p:Position,keys:string[]):'対局中'|'詰み'|'合法手なし'|'千日手'{if(legalMoves(p).length===0)return isInCheck(p)?'詰み':'合法手なし';const key=positionKey(p);if(keys.filter(k=>k===key).length>=4)return '千日手';return '対局中';}
export function moveGivesCheck(before:Position,move:Move):boolean{return isInCheck(applyMove(before,move));}
