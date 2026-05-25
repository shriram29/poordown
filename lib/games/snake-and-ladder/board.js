export const BOARD_LADDERS = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
export const BOARD_SNAKES = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };

// Map a cell number to the PIXEL coords of its center on a 10x10 board.
// Boustrophedon: cell 1 bottom-left, row 1 (1-10) L->R, row 2 (11-20) R->L,
// alternating; cell 100 ends top-left. y is measured from the top (screen coords).
//
// row = floor((cell-1)/10), counted from the bottom.
// Even rows (0,2,4...) run left->right; odd rows run right->left.
//
// cell 0 = off-board start. We place it just left of cell 1 (one cell-width to
// the left, same row as cell 1) so a token can sit in a "start" gutter area.
export function cellToXY(cell, cellSize) {
  if (cell <= 0) {
    return { x: -cellSize / 2, y: 9.5 * cellSize };
  }

  const n = Math.min(cell, 100);
  const row = Math.floor((n - 1) / 10); // 0-based from bottom
  const idxInRow = (n - 1) % 10; // 0-based position within the row, L->R order

  const col = row % 2 === 0 ? idxInRow : 9 - idxInRow;

  const x = col * cellSize + cellSize / 2;
  const y = (9 - row) * cellSize + cellSize / 2; // row 0 is the bottom row

  return { x, y };
}
