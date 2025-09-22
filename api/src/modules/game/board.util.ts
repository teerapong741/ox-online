import { Board, Side } from "src/types/board.type";

export const WIN_LINES: number[][] = [ 
  [0,1,2], [3,4,5], [6,7,8],
  [0,3,6], [1,4,7], [2,5,8],
  [0,4,8], [2,4,6],
];

export function fromState(state: string): Board {
  if (!/^[XO_]{9}$/.test(state)) throw new Error('Invalid board_state');
  return state.split('') as Board;
}

export function toState(board: Board): string {
  if (board.length !== 9) throw new Error('Invalid board length');
  return board.join('');
}

export function other(side: Side): Side {
  return side === 'X' ? 'O' : 'X';
}

export function checkWinner(board: Board): { winner: Side | null; line: number[] | null } {
  for (const line of WIN_LINES) {
    const [a,b,c] = line;
    if (board[a] !== '_' && board[a] === board[b] && board[b] === board[c]) {
      return { winner: board[a] as Side, line };
    }
  }
  return { winner: null, line: null };
}

export function isFull(board: Board): boolean {
  return board.every(cell => cell !== '_');
}

export function applyMove(board: Board, side: Side, cellIndex: number): {
  board: Board; winner: Side | null; draw: boolean;
} {
  if (cellIndex < 0 || cellIndex > 8) throw new Error('Cell out of range');
  if (board[cellIndex] !== '_') throw new Error('Cell already taken');

  const next = board.slice() as Board;
  next[cellIndex] = side;

  const { winner } = checkWinner(next);
  if (winner) return { board: next, winner, draw: false };
  if (isFull(next)) return { board: next, winner: null, draw: true };
  return { board: next, winner: null, draw: false };
}