import type { Move, Position, Side } from './types';
import { applyMove } from './rules';
type Square=[number,number];
const defenders=['金','銀','全','圭','杏','と'];
const other=(side:Side):Side=>side==='先手'?'後手':'先手';
const locate=(p:Position,s:Side,k:string[])=>{for(let r=0;r<9;r++)for(let c=0;c<9;c++){const x=p.board[r][c];if(x?.side===s&&k.includes(x.kind))return {r,c};}return null;};
const at=(p:Position,s:Side,q:Square,k:string[])=>{const x=p.board[q[0]]?.[q[1]];return !!x&&x.side===s&&k.includes(x.kind);};
const dist=(a:Square,b:Square)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
function guards(p:Position,s:Side,r:number,c:number){let n=0;for(let y=Math.max(0,r-2);y<=Math.min(8,r+2);y++)for(let x=Math.max(0,c-2);x<=Math.min(8,c+2);x++){if(y===r&&x===c)continue;const z=p.board[y][x];if(z?.side===s&&defenders.includes(z.kind))n++;}return n;}
function rookScore(p:Position,s:Side,style:string){const rook=locate(p,s,['飛','竜']);if(!rook)return 0;const home=s==='先手'?7:1;if(style==='居飛車')return 180-Math.abs(rook.c-home)*45;const files:Record<string,number>={'四間飛車':4,'三間飛車':3,'中飛車':5,'向かい飛車':8};if(style==='振り飛車')return Math.min(180,Math.abs(rook.c-home)*42);return files[style]!==undefined?190-Math.abs(rook.c-(9-files[style]))*48:0;}
function castleScore(p:Position,s:Side,castle:string){
 const king=locate(p,s,['王']);if(!king)return 0;const home=s==='先手'?8:0,forward=s==='先手'?-1:1,wing=s==='先手'?1:7,outer=s==='先手'?0:8,opposite=s==='先手'?7:1;
 const targets:Record<string,Square>={'居玉':[home,4],'美濃囲い':[home+forward,wing],'高美濃囲い':[home+forward,wing],'銀冠':[home+2*forward,wing],'穴熊':[home,outer],'矢倉囲い':[home+forward,s==='先手'?2:6],'船囲い':[home+forward,opposite],'左美濃':[home+forward,3]};
 const target=targets[castle];if(!target)return 0;let score=Math.max(0,240-dist([king.r,king.c],target)*52)+Math.min(72,guards(p,s,king.r,king.c)*18);
 const gold=['金','全'],silver=['銀','全'],wingStep=s==='先手'?1:-1;
 const shell:Record<string,{q:Square;k:string[]}[]>={
 '美濃囲い':[{q:[home+forward,wing+wingStep],k:gold},{q:[home+2*forward,wing],k:silver}],
 '高美濃囲い':[{q:[home+forward,wing+wingStep],k:gold},{q:[home+2*forward,wing],k:silver},{q:[home+2*forward,wing+wingStep],k:gold}],
 '銀冠':[{q:[home+forward,wing+wingStep],k:gold},{q:[home+2*forward,wing],k:silver},{q:[home+3*forward,wing],k:silver}],
 '穴熊':[{q:[home+forward,outer===0?1:7],k:gold},{q:[home+forward,outer],k:silver}],
 '矢倉囲い':[{q:[home+forward,s==='先手'?3:5],k:gold},{q:[home+2*forward,s==='先手'?2:6],k:silver}],
 '船囲い':[{q:[home+forward,opposite+(s==='先手'?-1:1)],k:gold},{q:[home+2*forward,opposite],k:silver}],
 '左美濃':[{q:[home+forward,4],k:gold},{q:[home+2*forward,3],k:silver}]};
 for(const item of shell[castle]??[]){if(at(p,s,item.q,item.k)){score+=46;continue;}let nearest=3;for(let r=Math.max(0,item.q[0]-1);r<=Math.min(8,item.q[0]+1);r++)for(let c=Math.max(0,item.q[1]-1);c<=Math.min(8,item.q[1]+1);c++){const x=p.board[r][c];if(x?.side===s&&item.k.includes(x.kind))nearest=Math.min(nearest,Math.abs(r-item.q[0])+Math.abs(c-item.q[1]));}score+=Math.max(0,18-nearest*7);}
 return score;
}
function styleScore(p:Position,s:Side,style:string){const king=locate(p,s,['王']),home=s==='先手'?8:0,forward=s==='先手'?-1:1;
 if((style==='矢倉'||style==='雁木')&&king){const yagura=style==='矢倉',target:Square=yagura?[home+forward,s==='先手'?2:6]:[home,4],gold:Square=[home+forward,s==='先手'?3:5],second:Square=[home+(yagura?2:1)*forward,yagura?(s==='先手'?2:6):(s==='先手'?5:3)];return Math.max(0,(yagura?180:140)-dist([king.r,king.c],target)*(yagura?36:30))+Math.min(72,guards(p,s,king.r,king.c)*18)+(at(p,s,gold,yagura?['金','全']:['銀','全'])?50:0)+(at(p,s,second,yagura?['銀','全']:['金','全'])?42:0);}
 if(style==='角換わり')return p.hands[s].角>0&&p.hands[other(s)].角>0?160:0;
 if(style==='相掛かり'){let n=0;for(let r=0;r<9;r++)for(let c=2;c<=6;c++){const x=p.board[r][c];if(x?.side===s&&x.kind==='歩')n+=Math.max(0,Math.min(5,s==='先手'?6-r:r-2))*8;}return Math.min(180,n);}
 if(['居飛車','振り飛車','四間飛車','三間飛車','中飛車','向かい飛車'].includes(style))return rookScore(p,s,style);return 0;
}
function total(p:Position,s:Side,style:string,castle:string){return (style==='おまかせ'||style==='その他'?0:styleScore(p,s,style))+(castle==='おまかせ'||castle==='その他'?0:castleScore(p,s,castle));}
/** Softly promotes engine candidates that advance the selected opening plan. */
export function getMovePreferenceBonus(position:Position,move:Move,style:string,castle:string){if((style==='おまかせ'||style==='その他')&&(castle==='おまかせ'||castle==='その他'))return 0;const after=applyMove(position,move),progress=total(after,position.turn,style,castle)-total(position,position.turn,style,castle);return Math.max(-900,Math.min(900,progress*9));}
