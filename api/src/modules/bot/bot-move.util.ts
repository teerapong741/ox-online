import { Board, Side } from "src/types/board.type";
import { other, checkWinner, isFull } from "../game/board.util";

export function availableCells(board: Board): number[] {
  const out: number[] = [];
  for (let i = 0; i < 9; i++) if (board[i] === '_') out.push(i);
  return out;
}

/* -------------------------- EASY: สุ่มจากช่องว่าง ------------------------- */
export function pickEasy(board: Board): number {
  const avail = availableCells(board);
  return avail[Math.floor(Math.random() * avail.length)];
}

/* ------------- MEDIUM: ชนะให้ไว, กันคู่แข่ง, กลาง > มุม > ขอบ ------------- */
export function pickMedium(board: Board, me: Side): number {
  const opp = other(me);
  const avail = availableCells(board);

  for (const c of avail) {
    const b = board.slice();
    b[c] = me;
    if (checkWinner(b).winner === me) return c;
  }
  for (const c of avail) {
    const b = board.slice();
    b[c] = opp;
    if (checkWinner(b).winner === opp) return c;
  }
  if (board[4] === '_') return 4;
  const corners = [0, 2, 6, 8].filter(i => board[i] === '_');
  if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
  const edges = [1, 3, 5, 7].filter(i => board[i] === '_');
  return edges[Math.floor(Math.random() * edges.length)];
}

/* ------------- HARD: Minimax + depth bonus (เล่นได้สมบูรณ์แบบ) ------------ */
export function scoreTerminal(board: Board, me: Side, depth: number): number | null {
  const w = checkWinner(board).winner;
  if (w === me) return 10 - depth;
  if (w === other(me)) return depth - 10;
  if (isFull(board)) return 0;
  return null;
}

export function minimax(board: Board, turn: Side, me: Side, depth: number): { score: number; move: number | null } {
  const term = scoreTerminal(board, me, depth);
  if (term !== null) return { score: term, move: null };

  const moves = availableCells(board);
  let bestMove: number | null = null;

  if (turn === me) {
    let best = -Infinity;
    for (const m of moves) {
      const b = board.slice();
      b[m] = turn;
      const { score } = minimax(b, other(turn), me, depth + 1);
      if (score > best) { best = score; bestMove = m; }
    }
    return { score: best, move: bestMove };
  } else {
    let best = +Infinity;
    for (const m of moves) {
      const b = board.slice();
      b[m] = turn;
      const { score } = minimax(b, other(turn), me, depth + 1);
      if (score < best) { best = score; bestMove = m; }
    }
    return { score: best, move: bestMove };
  }
}

export function pickHard(board: Board, me: Side): number {
  const { move } = minimax(board, me, me, 0);
  return move ?? pickMedium(board, me);
}