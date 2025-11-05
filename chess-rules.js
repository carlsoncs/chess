// Define piece types and colors
const PIECES = {
  WHITE_PAWN: '♙',
  WHITE_ROOK: '♖',
  WHITE_KNIGHT: '♘',
  WHITE_BISHOP: '♗',
  WHITE_QUEEN: '♕',
  WHITE_KING: '♔',
  BLACK_PAWN: '♟',
  BLACK_ROOK: '♜',
  BLACK_KNIGHT: '♞',
  BLACK_BISHOP: '♝',
  BLACK_QUEEN: '♛',
  BLACK_KING: '♚'
};

const WHITE_PIECES = [PIECES.WHITE_PAWN, PIECES.WHITE_ROOK, PIECES.WHITE_KNIGHT, 
                      PIECES.WHITE_BISHOP, PIECES.WHITE_QUEEN, PIECES.WHITE_KING];
const BLACK_PIECES = [PIECES.BLACK_PAWN, PIECES.BLACK_ROOK, PIECES.BLACK_KNIGHT, 
                      PIECES.BLACK_BISHOP, PIECES.BLACK_QUEEN, PIECES.BLACK_KING];

function isWhitePiece(piece) {
  return WHITE_PIECES.includes(piece);
}

function isBlackPiece(piece) {
  return BLACK_PIECES.includes(piece);
}

function getPieceColor(piece) {
  if (isWhitePiece(piece)) return 'white';
  if (isBlackPiece(piece)) return 'black';
  return null;
}

function getPieceType(piece) {
  if (piece === PIECES.WHITE_PAWN || piece === PIECES.BLACK_PAWN) return 'pawn';
  if (piece === PIECES.WHITE_ROOK || piece === PIECES.BLACK_ROOK) return 'rook';
  if (piece === PIECES.WHITE_KNIGHT || piece === PIECES.BLACK_KNIGHT) return 'knight';
  if (piece === PIECES.WHITE_BISHOP || piece === PIECES.BLACK_BISHOP) return 'bishop';
  if (piece === PIECES.WHITE_QUEEN || piece === PIECES.BLACK_QUEEN) return 'queen';
  if (piece === PIECES.WHITE_KING || piece === PIECES.BLACK_KING) return 'king';
  return null;
}

// Find the king's position for a given color
function findKing(board, color) {
  const kingPiece = color === 'white' ? PIECES.WHITE_KING : PIECES.BLACK_KING;
  
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (board[row][col] === kingPiece) {
        return { row, col };
      }
    }
  }
  return null;
}

// Check if a square is under attack by the opponent
function isSquareUnderAttack(board, row, col, byColor) {
  // Check all opponent pieces to see if any can attack this square
  for (let fromRow = 0; fromRow < 8; fromRow++) {
    for (let fromCol = 0; fromCol < 8; fromCol++) {
      const piece = board[fromRow][fromCol];
      if (piece && getPieceColor(piece) === byColor) {
        // Check if this piece can move to the target square
        if (isValidMoveIgnoringCheck(board, fromRow, fromCol, row, col)) {
          return true;
        }
      }
    }
  }
  return false;
}

// Check if the king of a given color is in check
function isKingInCheck(board, color) {
  const kingPos = findKing(board, color);
  if (!kingPos) return false;
  
  const opponentColor = color === 'white' ? 'black' : 'white';
  return isSquareUnderAttack(board, kingPos.row, kingPos.col, opponentColor);
}

// Simulate a move and check if it leaves the king in check
function wouldMovePutKingInCheck(board, fromRow, fromCol, toRow, toCol) {
  // Make a copy of the board
  const boardCopy = board.map(row => [...row]);
  const movingPiece = boardCopy[fromRow][fromCol];
  const pieceColor = getPieceColor(movingPiece);
  
  // Simulate the move
  boardCopy[toRow][toCol] = movingPiece;
  boardCopy[fromRow][fromCol] = '';
  
  // Check if king is in check after this move
  return isKingInCheck(boardCopy, pieceColor);
}

// Check if a move is valid (ignoring check - used for attack detection)
function isValidMoveIgnoringCheck(board, fromRow, fromCol, toRow, toCol) {
  const piece = board[fromRow][fromCol];
  const targetPiece = board[toRow][toCol];
  
  // Can't move to a square with your own piece
  if (targetPiece && getPieceColor(piece) === getPieceColor(targetPiece)) {
    return false;
  }
  
  const pieceType = getPieceType(piece);
  
  switch(pieceType) {
    case 'pawn':
      return isValidPawnMove(board, fromRow, fromCol, toRow, toCol, piece);
    case 'rook':
      return isValidRookMove(board, fromRow, fromCol, toRow, toCol);
    case 'knight':
      return isValidKnightMove(fromRow, fromCol, toRow, toCol);
    case 'bishop':
      return isValidBishopMove(board, fromRow, fromCol, toRow, toCol);
    case 'queen':
      return isValidQueenMove(board, fromRow, fromCol, toRow, toCol);
    case 'king':
      return isValidKingMove(fromRow, fromCol, toRow, toCol);
    default:
      return false;
  }
}

// Check if a move is valid (including check validation)
function isValidMove(board, fromRow, fromCol, toRow, toCol, gameState) {
  // First check basic move validity
  if (!isValidMoveIgnoringCheck(board, fromRow, fromCol, toRow, toCol)) {
    return false;
  }
  
  const piece = board[fromRow][fromCol];
  const pieceType = getPieceType(piece);
  const pieceColor = getPieceColor(piece);
  
  // Check for castling
  if (pieceType === 'king' && Math.abs(toCol - fromCol) === 2) {
    return isValidCastling(board, fromRow, fromCol, toRow, toCol, gameState);
  }
  
  // Check for en passant
  if (pieceType === 'pawn' && toCol !== fromCol && !board[toRow][toCol]) {
    // This might be en passant
    if (gameState.enPassantTarget && 
        gameState.enPassantTarget.row === toRow && 
        gameState.enPassantTarget.col === toCol) {
      // Validate en passant doesn't put king in check
      return !wouldMovePutKingInCheck(board, fromRow, fromCol, toRow, toCol);
    }
    return false; // Diagonal pawn move to empty square without en passant
  }
  
  // Check if move would put own king in check
  if (wouldMovePutKingInCheck(board, fromRow, fromCol, toRow, toCol)) {
    return false;
  }
  
  return true;
}

function isValidPawnMove(board, fromRow, fromCol, toRow, toCol, piece) {
  const isWhite = isWhitePiece(piece);
  const direction = isWhite ? -1 : 1;
  const startRow = isWhite ? 6 : 1;
  
  const rowDiff = toRow - fromRow;
  const colDiff = Math.abs(toCol - fromCol);
  
  // Move forward one square
  if (colDiff === 0 && rowDiff === direction && !board[toRow][toCol]) {
    return true;
  }
  
  // Move forward two squares from starting position
  if (colDiff === 0 && rowDiff === 2 * direction && fromRow === startRow && 
      !board[toRow][toCol] && !board[fromRow + direction][fromCol]) {
    return true;
  }
  
  // Capture diagonally
  if (colDiff === 1 && rowDiff === direction && board[toRow][toCol] && 
      getPieceColor(board[toRow][toCol]) !== getPieceColor(piece)) {
    return true;
  }
  
  // En passant is handled in isValidMove
  if (colDiff === 1 && rowDiff === direction && !board[toRow][toCol]) {
    // Allow this for en passant checking (will be validated in isValidMove)
    return true;
  }
  
  return false;
}

function isValidRookMove(board, fromRow, fromCol, toRow, toCol) {
  if (fromRow !== toRow && fromCol !== toCol) {
    return false;
  }
  return isPathClear(board, fromRow, fromCol, toRow, toCol);
}

function isValidKnightMove(fromRow, fromCol, toRow, toCol) {
  const rowDiff = Math.abs(toRow - fromRow);
  const colDiff = Math.abs(toCol - fromCol);
  return (rowDiff === 2 && colDiff === 1) || (rowDiff === 1 && colDiff === 2);
}

function isValidBishopMove(board, fromRow, fromCol, toRow, toCol) {
  const rowDiff = Math.abs(toRow - fromRow);
  const colDiff = Math.abs(toCol - fromCol);
  
  if (rowDiff !== colDiff) {
    return false;
  }
  
  return isPathClear(board, fromRow, fromCol, toRow, toCol);
}

function isValidQueenMove(board, fromRow, fromCol, toRow, toCol) {
  return isValidRookMove(board, fromRow, fromCol, toRow, toCol) || 
         isValidBishopMove(board, fromRow, fromCol, toRow, toCol);
}

function isValidKingMove(fromRow, fromCol, toRow, toCol) {
  const rowDiff = Math.abs(toRow - fromRow);
  const colDiff = Math.abs(toCol - fromCol);
  
  // Normal king move (one square in any direction)
  if (rowDiff <= 1 && colDiff <= 1) {
    return true;
  }
  
  // Castling (two squares horizontally) - detailed validation in isValidCastling
  if (rowDiff === 0 && colDiff === 2) {
    return true;
  }
  
  return false;
}

function isValidCastling(board, fromRow, fromCol, toRow, toCol, gameState) {
  const piece = board[fromRow][fromCol];
  const color = getPieceColor(piece);
  
  // Can only castle if king hasn't moved
  if ((color === 'white' && gameState.whiteKingMoved) || 
      (color === 'black' && gameState.blackKingMoved)) {
    return false;
  }
  
  // Can't castle out of check
  if (isKingInCheck(board, color)) {
    return false;
  }
  
  const isKingside = toCol > fromCol;
  const rookCol = isKingside ? 7 : 0;
  
  // Check if rook has moved
  if (isKingside) {
    if ((color === 'white' && gameState.whiteKingsideRookMoved) || 
        (color === 'black' && gameState.blackKingsideRookMoved)) {
      return false;
    }
  } else {
    if ((color === 'white' && gameState.whiteQueensideRookMoved) || 
        (color === 'black' && gameState.blackQueensideRookMoved)) {
      return false;
    }
  }
  
  // Check if rook is in the correct position
  const expectedRook = color === 'white' ? PIECES.WHITE_ROOK : PIECES.BLACK_ROOK;
  if (board[fromRow][rookCol] !== expectedRook) {
    return false;
  }
  
  // Check if path is clear
  const direction = isKingside ? 1 : -1;
  const squaresToCheck = isKingside ? 2 : 3;
  
  for (let i = 1; i <= squaresToCheck; i++) {
    if (board[fromRow][fromCol + i * direction]) {
      return false;
    }
  }
  
  // Check if king passes through or ends on a square under attack
  const opponentColor = color === 'white' ? 'black' : 'white';
  for (let i = 0; i <= 2; i++) {
    if (isSquareUnderAttack(board, fromRow, fromCol + i * direction, opponentColor)) {
      return false;
    }
  }
  
  return true;
}

function isPathClear(board, fromRow, fromCol, toRow, toCol) {
  const rowStep = toRow > fromRow ? 1 : (toRow < fromRow ? -1 : 0);
  const colStep = toCol > fromCol ? 1 : (toCol < fromCol ? -1 : 0);
  
  let currentRow = fromRow + rowStep;
  let currentCol = fromCol + colStep;
  
  while (currentRow !== toRow || currentCol !== toCol) {
    if (board[currentRow][currentCol]) {
      return false;
    }
    currentRow += rowStep;
    currentCol += colStep;
  }
  
  return true;
}

// Get all valid moves for a piece at a given position
function getValidMoves(board, row, col, gameState) {
  const validMoves = [];
  
  for (let toRow = 0; toRow < 8; toRow++) {
    for (let toCol = 0; toCol < 8; toCol++) {
      if (isValidMove(board, row, col, toRow, toCol, gameState)) {
        validMoves.push({ row: toRow, col: toCol });
      }
    }
  }
  
  return validMoves;
}

// Check if a player has any legal moves
function hasLegalMoves(board, color, gameState) {
  for (let fromRow = 0; fromRow < 8; fromRow++) {
    for (let fromCol = 0; fromCol < 8; fromCol++) {
      const piece = board[fromRow][fromCol];
      if (piece && getPieceColor(piece) === color) {
        // Check if this piece has any valid moves
        for (let toRow = 0; toRow < 8; toRow++) {
          for (let toCol = 0; toCol < 8; toCol++) {
            if (isValidMove(board, fromRow, fromCol, toRow, toCol, gameState)) {
              return true; // Found a legal move
            }
          }
        }
      }
    }
  }
  return false; // No legal moves found
}

// Check for checkmate
function isCheckmate(board, color, gameState) {
  return isKingInCheck(board, color) && !hasLegalMoves(board, color, gameState);
}

// Check for stalemate
function isStalemate(board, color, gameState) {
  return !isKingInCheck(board, color) && !hasLegalMoves(board, color, gameState);
}

// Get game status
function getGameStatus(board, color, gameState) {
  if (isCheckmate(board, color, gameState)) {
    return 'checkmate';
  }
  if (isStalemate(board, color, gameState)) {
    return 'stalemate';
  }
  if (isKingInCheck(board, color)) {
    return 'check';
  }
  return 'ongoing';
}