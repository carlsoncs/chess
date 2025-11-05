// Get canvas and context
const canvas = document.getElementById('chessboard');
canvas.width = 480;
canvas.height = 480;

const ctx = canvas.getContext('2d');
const squareSize = 60;

// Board state - 8x8 grid
const initialBoard = [
  ['♜','♞','♝','♛','♚','♝','♞','♜'],
  ['♟','♟','♟','♟','♟','♟','♟','♟'],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['♙','♙','♙','♙','♙','♙','♙','♙'],
  ['♖','♘','♗','♕','♔','♗','♘','♖']
];

let board = initialBoard.map(row => [...row]);

let selectedSquare = null;
let hoveredSquare = null;
let validMoves = [];
let currentTurn = 'white';
let gameOver = false;
let winner = null;

// Timer variables
let whiteTime = 600; // 10 minutes in seconds
let blackTime = 600;
let timerInterval = null;
let timerEnabled = true;

// Move history
let moveHistory = [];
let currentMoveIndex = -1;
let isViewingHistory = false;

// Captured pieces
let capturedPieces = {
  white: [],
  black: []
};

// Game state tracking for special moves
const gameState = {
  whiteKingMoved: false,
  blackKingMoved: false,
  whiteKingsideRookMoved: false,
  whiteQueensideRookMoved: false,
  blackKingsideRookMoved: false,
  blackQueensideRookMoved: false,
  enPassantTarget: null,
  lastMove: null
};

function deepCopyBoard(board) {
  return board.map(row => [...row]);
}

function deepCopyGameState(state) {
  return {
    whiteKingMoved: state.whiteKingMoved,
    blackKingMoved: state.blackKingMoved,
    whiteKingsideRookMoved: state.whiteKingsideRookMoved,
    whiteQueensideRookMoved: state.whiteQueensideRookMoved,
    blackKingsideRookMoved: state.blackKingsideRookMoved,
    blackQueensideRookMoved: state.blackQueensideRookMoved,
    enPassantTarget: state.enPassantTarget ? {...state.enPassantTarget} : null,
    lastMove: state.lastMove
  };
}

function getSquareName(row, col) {
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
  return files[col] + ranks[row];
}

function getMoveNotation(piece, fromRow, fromCol, toRow, toCol, captured, isCheck, isCheckmate) {
  const pieceType = getPieceType(piece);
  let notation = '';
  
  // Piece symbol (empty for pawns)
  if (pieceType !== 'pawn') {
    const symbols = {
      'king': 'K',
      'queen': 'Q',
      'rook': 'R',
      'bishop': 'B',
      'knight': 'N'
    };
    notation += symbols[pieceType];
  }
  
  // For pawn captures, include the starting file
  if (pieceType === 'pawn' && captured) {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    notation += files[fromCol];
  }
  
  // Capture notation
  if (captured) {
    notation += 'x';
  }
  
  // Destination square
  notation += getSquareName(toRow, toCol);
  
  // Check/Checkmate
  if (isCheckmate) {
    notation += '#';
  } else if (isCheck) {
    notation += '+';
  }
  
  return notation;
}

function addMoveToHistory(piece, fromRow, fromCol, toRow, toCol, capturedPiece, boardBefore, gameStateBefore) {
  // If viewing history, truncate history from current point
  if (isViewingHistory && currentMoveIndex < moveHistory.length - 1) {
    moveHistory = moveHistory.slice(0, currentMoveIndex + 1);
  }
  
  const move = {
    piece: piece,
    from: { row: fromRow, col: fromCol },
    to: { row: toRow, col: toCol },
    captured: capturedPiece,
    boardBefore: deepCopyBoard(boardBefore),
    boardAfter: deepCopyBoard(board),
    gameStateBefore: deepCopyGameState(gameStateBefore),
    gameStateAfter: deepCopyGameState(gameState),
    // Store the player who made this move (the mover). This simplifies display logic
    // so a white move is stored as 'white' and a black move as 'black'.
    turn: currentTurn,
    capturedBefore: {
      white: [...capturedPieces.white],
      black: [...capturedPieces.black]
    }
  };
  
  moveHistory.push(move);
  currentMoveIndex = moveHistory.length - 1;
  isViewingHistory = false;
  
  updateMoveHistoryDisplay();
  updateNavigationButtons();
}

function updateMoveHistoryDisplay() {
  const moveList = document.getElementById('move-list');
  moveList.innerHTML = '';
  
  for (let i = 0; i < moveHistory.length; i++) {
    const move = moveHistory[i];
    const moveNumber = Math.floor(i / 2) + 1;
    const isWhiteMove = move.turn === 'white';
    
    // Check if the move resulted in check or checkmate
    const oppositeColor = move.turn === 'white' ? 'black' : 'white';
    const isCheck = isKingInCheck(move.boardAfter, oppositeColor);
    const isCheckmate = isCheck && !hasLegalMoves(move.boardAfter, oppositeColor, move.gameStateAfter);
    
    const notation = getMoveNotation(
      move.piece, 
      move.from.row, 
      move.from.col, 
      move.to.row, 
      move.to.col, 
      move.captured,
      isCheck,
      isCheckmate
    );
    
    let moveText = '';
    if (isWhiteMove) {
      moveText = `${moveNumber}. ${notation}`;
    } else {
      moveText = `${moveNumber}... ${notation}`;
    }
    
    const moveEntry = document.createElement('div');
    moveEntry.className = 'move-entry';
    if (i === currentMoveIndex) {
      moveEntry.classList.add('current');
    }
    moveEntry.textContent = moveText;
    moveEntry.onclick = () => goToMove(i);
    
    moveList.appendChild(moveEntry);
  }
  
  // Scroll to current move
  if (moveList.children[currentMoveIndex]) {
    moveList.children[currentMoveIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function updateCapturedPiecesDisplay() {
  const whiteCaptured = document.getElementById('white-captured');
  const blackCaptured = document.getElementById('black-captured');
  
  whiteCaptured.textContent = capturedPieces.white.join(' ') || '—';
  blackCaptured.textContent = capturedPieces.black.join(' ') || '—';
}

function goToMove(index) {
  if (index < -1 || index >= moveHistory.length) return;
  
  isViewingHistory = true;
  currentMoveIndex = index;
  
  if (index === -1) {
    // Go to initial position
    board = initialBoard.map(row => [...row]);
    capturedPieces = { white: [], black: [] };
    currentTurn = 'white';
    gameState.whiteKingMoved = false;
    gameState.blackKingMoved = false;
    gameState.whiteKingsideRookMoved = false;
    gameState.whiteQueensideRookMoved = false;
    gameState.blackKingsideRookMoved = false;
    gameState.blackQueensideRookMoved = false;
    gameState.enPassantTarget = null;
  } else {
    const move = moveHistory[index];
    board = deepCopyBoard(move.boardAfter);
    Object.assign(gameState, deepCopyGameState(move.gameStateAfter));
    capturedPieces.white = [...move.capturedBefore.white];
    capturedPieces.black = [...move.capturedBefore.black];
    if (move.captured) {
      const capturedColor = getPieceColor(move.captured);
      if (capturedColor === 'white') {
        capturedPieces.white.push(move.captured);
      } else {
        capturedPieces.black.push(move.captured);
      }
    }
    // Set currentTurn to the player to move on this board position.
    // If there is a next move recorded, that next move's `turn` is the
    // player who will move next. Otherwise (we're on the last move), the
    // next player is the opposite of the mover stored in this move.
    if (index < moveHistory.length - 1) {
      currentTurn = moveHistory[index + 1].turn;
    } else {
      currentTurn = move.turn === 'white' ? 'black' : 'white';
    }
  }
  
  selectedSquare = null;
  validMoves = [];
  
  updateMoveHistoryDisplay();
  updateCapturedPiecesDisplay();
  updateNavigationButtons();
  drawBoard();
  updateTurnDisplay();
}

function goToFirstMove() {
  goToMove(-1);
}

function previousMove() {
  if (currentMoveIndex >= 0) {
    goToMove(currentMoveIndex - 1);
  }
}

function nextMove() {
  if (currentMoveIndex < moveHistory.length - 1) {
    goToMove(currentMoveIndex + 1);
  }
}

function goToLastMove() {
  if (moveHistory.length > 0) {
    goToMove(moveHistory.length - 1);
    isViewingHistory = false;
    updateNavigationButtons();
  }
}

function updateNavigationButtons() {
  document.getElementById('first-btn').disabled = currentMoveIndex <= -1;
  document.getElementById('prev-btn').disabled = currentMoveIndex <= -1;
  document.getElementById('next-btn').disabled = currentMoveIndex >= moveHistory.length - 1;
  document.getElementById('last-btn').disabled = !isViewingHistory;
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function updateClockDisplay() {
  document.getElementById('white-time').textContent = formatTime(whiteTime);
  document.getElementById('black-time').textContent = formatTime(blackTime);
  
  // Update active clock highlighting
  const whiteClock = document.getElementById('white-clock');
  const blackClock = document.getElementById('black-clock');
  
  if (!gameOver && !isViewingHistory && timerEnabled) {
    if (currentTurn === 'white') {
      whiteClock.classList.add('active');
      blackClock.classList.remove('active');
    } else {
      blackClock.classList.add('active');
      whiteClock.classList.remove('active');
    }
  } else {
    whiteClock.classList.remove('active');
    blackClock.classList.remove('active');
  }
  
  // Add low time warning (under 20 seconds)
  if (whiteTime <= 20 && whiteTime > 0) {
    whiteClock.classList.add('low-time');
  } else {
    whiteClock.classList.remove('low-time');
  }
  
  if (blackTime <= 20 && blackTime > 0) {
    blackClock.classList.add('low-time');
  } else {
    blackClock.classList.remove('low-time');
  }
}

function startTimer() {
  if (!timerEnabled) return;
  
  stopTimer(); // Clear any existing timer
  
  timerInterval = setInterval(() => {
    if (gameOver || isViewingHistory) {
      return;
    }
    
    if (currentTurn === 'white') {
      whiteTime--;
      if (whiteTime <= 0) {
        whiteTime = 0;
        endGameByTimeout('white');
      }
    } else {
      blackTime--;
      if (blackTime <= 0) {
        blackTime = 0;
        endGameByTimeout('black');
      }
    }
    
    updateClockDisplay();
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

// Restart timer helper: stop any existing timer, refresh clock UI, and start
// the timer only if timers are enabled and the game is active (not over or
// viewing history). Keep clock display up-to-date immediately.
function restartTimer() {
  stopTimer();
  updateClockDisplay();
  if (timerEnabled && !gameOver && !isViewingHistory) {
    startTimer();
  }
}

function endGameByTimeout(loser) {
  gameOver = true;
  winner = loser === 'white' ? 'black' : 'white';
  stopTimer();
  updateTurnDisplay();
  drawBoard();
}

function changeTimeControl() {
  const select = document.getElementById('time-control');
  const seconds = parseInt(select.value);
  
  if (seconds === 0) {
    timerEnabled = false;
    stopTimer();
  } else {
    timerEnabled = true;
    whiteTime = seconds;
    blackTime = seconds;
  }
  
  updateClockDisplay();
}

function drawBoard() {
  // Draw squares
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      // Base color
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f0d9b5' : '#b58863';
      ctx.fillRect(col * squareSize, row * squareSize, squareSize, squareSize);
      
      // Highlight if king is in check
      const piece = board[row][col];
      if (piece === PIECES.WHITE_KING && isKingInCheck(board, 'white')) {
        ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
        ctx.fillRect(col * squareSize, row * squareSize, squareSize, squareSize);
      }
      if (piece === PIECES.BLACK_KING && isKingInCheck(board, 'black')) {
        ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
        ctx.fillRect(col * squareSize, row * squareSize, squareSize, squareSize);
      }
      
      // Highlight valid moves (only if not viewing history)
      if (!isViewingHistory && validMoves.some(move => move.row === row && move.col === col)) {
        ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
        ctx.fillRect(col * squareSize, row * squareSize, squareSize, squareSize);
        
        // Draw a dot in the center of valid move squares
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.arc(
          col * squareSize + squareSize / 2,
          row * squareSize + squareSize / 2,
          10,
          0,
          2 * Math.PI
        );
        ctx.fill();
      }
      
      // Highlight hovered square
      if (!isViewingHistory && hoveredSquare && hoveredSquare.row === row && hoveredSquare.col === col) {
        ctx.fillStyle = 'rgba(255, 255, 0, 0.3)';
        ctx.fillRect(col * squareSize, row * squareSize, squareSize, squareSize);
      }
      
      // Highlight selected square
      if (!isViewingHistory && selectedSquare && selectedSquare.row === row && selectedSquare.col === col) {
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 4;
        ctx.strokeRect(col * squareSize + 2, row * squareSize + 2, squareSize - 4, squareSize - 4);
      }
    }
  }
  
  // Draw pieces
  ctx.font = '45px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (board[row][col]) {
        ctx.fillStyle = '#000';
        ctx.fillText(
          board[row][col], 
          col * squareSize + squareSize / 2, 
          row * squareSize + squareSize / 2
        );
      }
    }
  }
  
  // Draw game over overlay if game is over
  if (gameOver) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.font = 'bold 40px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    
    if (winner) {
      // If the winner won on time, show a time-win message instead of "CHECKMATE!"
      const isTimeoutWin = (winner === 'black' && whiteTime === 0) || (winner === 'white' && blackTime === 0);
      if (isTimeoutWin) {
        ctx.font = 'bold 36px Arial';
        ctx.fillText(`${winner.charAt(0).toUpperCase() + winner.slice(1)} Wins on Time!`, canvas.width / 2, canvas.height / 2 - 10);
      } else {
        ctx.fillText('CHECKMATE!', canvas.width / 2, canvas.height / 2 - 30);
        ctx.font = '30px Arial';
        ctx.fillText(`${winner.charAt(0).toUpperCase() + winner.slice(1)} Wins!`, canvas.width / 2, canvas.height / 2 + 20);
      }
    } else {
      ctx.fillText('STALEMATE!', canvas.width / 2, canvas.height / 2 - 20);
      ctx.font = '25px Arial';
      ctx.fillText("It's a Draw!", canvas.width / 2, canvas.height / 2 + 20);
    }
    
    ctx.font = '18px Arial';
    ctx.fillText('Click "New Game" to play again', canvas.width / 2, canvas.height / 2 + 60);
  }
  
  // Display message if viewing history
  if (isViewingHistory) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, canvas.width, 40);
    ctx.font = 'bold 16px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('Viewing History - Click "⏭" to return to current position', canvas.width / 2, 25);
  }
}

function updateTurnDisplay() {
  const turnDisplay = document.getElementById('turn-display');
  
  if (isViewingHistory) {
    turnDisplay.textContent = 'Viewing Move History';
    turnDisplay.style.backgroundColor = '#e0e0e0';
    turnDisplay.style.color = '#666';
    return;
  }
  
  if (gameOver) {
    if (winner) {
      // Check if it was a timeout
      if ((winner === 'black' && whiteTime === 0) || (winner === 'white' && blackTime === 0)) {
        turnDisplay.textContent = `Game Over - ${winner.charAt(0).toUpperCase() + winner.slice(1)} Wins on Time!`;
      } else {
        turnDisplay.textContent = `Game Over - ${winner.charAt(0).toUpperCase() + winner.slice(1)} Wins by Checkmate!`;
      }
      turnDisplay.style.backgroundColor = '#90EE90';
    } else {
      turnDisplay.textContent = 'Game Over - Stalemate (Draw)';
      turnDisplay.style.backgroundColor = '#D3D3D3';
    }
    turnDisplay.style.color = '#000';
    return;
  }
  
  const status = getGameStatus(board, currentTurn, gameState);
  let statusText = '';
  
  if (status === 'check') {
    statusText = ' (In Check!)';
    turnDisplay.style.backgroundColor = '#ffcccc';
  } else {
    turnDisplay.style.backgroundColor = '#f0f0f0';
  }
  
  turnDisplay.textContent = `Current Turn: ${currentTurn.charAt(0).toUpperCase() + currentTurn.slice(1)}${statusText}`;
  turnDisplay.style.color = currentTurn === 'white' ? '#333' : '#666';
}

function checkGameOver() {
  const status = getGameStatus(board, currentTurn, gameState);
  
  if (status === 'checkmate') {
    gameOver = true;
    winner = currentTurn === 'white' ? 'black' : 'white';
    return true;
  }
  
  if (status === 'stalemate') {
    gameOver = true;
    winner = null;
    return true;
  }
  
  return false;
}

function resetGame() {
  // Reset board
  board = initialBoard.map(row => [...row]);
  
  // Reset game state
  gameState.whiteKingMoved = false;
  gameState.blackKingMoved = false;
  gameState.whiteKingsideRookMoved = false;
  gameState.whiteQueensideRookMoved = false;
  gameState.blackKingsideRookMoved = false;
  gameState.blackQueensideRookMoved = false;
  gameState.enPassantTarget = null;
  gameState.lastMove = null;
  
  // Reset game variables
  selectedSquare = null;
  hoveredSquare = null;
  validMoves = [];
  currentTurn = 'white';
  gameOver = false;
  winner = null;
  
  // Reset move history
  moveHistory = [];
  currentMoveIndex = -1;
  isViewingHistory = false;
  
  // Reset captured pieces
  capturedPieces = { white: [], black: [] };
  
  // Reset timer
  const select = document.getElementById('time-control');
  const seconds = parseInt(select.value);
  if (seconds > 0) {
    timerEnabled = true;
    whiteTime = seconds;
    blackTime = seconds;
  } else {
    timerEnabled = false;
  }
  stopTimer();
  
  updateMoveHistoryDisplay();
  updateCapturedPiecesDisplay();
  updateNavigationButtons();
  updateClockDisplay();
  drawBoard();
  updateTurnDisplay();
}

function showPromotionDialog(row, col, callback) {
  const color = currentTurn;
  const pieces = color === 'white' 
    ? [PIECES.WHITE_QUEEN, PIECES.WHITE_ROOK, PIECES.WHITE_BISHOP, PIECES.WHITE_KNIGHT]
    : [PIECES.BLACK_QUEEN, PIECES.BLACK_ROOK, PIECES.BLACK_BISHOP, PIECES.BLACK_KNIGHT];
  const names = ['Queen', 'Rook', 'Bishop', 'Knight'];
  
  let choice = prompt(`Pawn promotion! Choose piece:\n1. ${names[0]}\n2. ${names[1]}\n3. ${names[2]}\n4. ${names[3]}\n\nEnter 1-4 (default: Queen):`);
  
  let index = 0;
  if (choice === '2') index = 1;
  else if (choice === '3') index = 2;
  else if (choice === '4') index = 3;
  
  callback(pieces[index]);
}

// Add hover effect
canvas.addEventListener('mousemove', (e) => {
  if (isViewingHistory) return;
  
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  
  const col = Math.floor(x / squareSize);
  const row = Math.floor(y / squareSize);
  
  if (row >= 0 && row < 8 && col >= 0 && col < 8) {
    hoveredSquare = { row, col };
  } else {
    hoveredSquare = null;
  }
  
  drawBoard();
});

// Handle clicks
canvas.addEventListener('click', (e) => {
  if (gameOver || isViewingHistory) return;
  
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  
  const col = Math.floor(x / squareSize);
  const row = Math.floor(y / squareSize);
  
  if (selectedSquare === null) {
    // Select a piece
    if (board[row][col]) {
      const pieceColor = getPieceColor(board[row][col]);
      
      if (pieceColor === currentTurn) {
        selectedSquare = { row, col };
        validMoves = getValidMoves(board, row, col, gameState);
      }
    }
  } else {
    // Check if clicking the same square (deselect)
    if (selectedSquare.row === row && selectedSquare.col === col) {
      selectedSquare = null;
      validMoves = [];
    } else {
      // Try to move the piece
      if (isValidMove(board, selectedSquare.row, selectedSquare.col, row, col, gameState)) {
        const piece = board[selectedSquare.row][selectedSquare.col];
        const pieceType = getPieceType(piece);
        const fromRow = selectedSquare.row;
        const fromCol = selectedSquare.col;
        
        // Save board and game state before move
        const boardBefore = deepCopyBoard(board);
        const gameStateBefore = deepCopyGameState(gameState);
        
        // Track captured piece
        let capturedPiece = board[row][col];
        
        // Handle en passant capture
        if (pieceType === 'pawn' && col !== fromCol && !board[row][col]) {
          const capturedPawnRow = currentTurn === 'white' ? row + 1 : row - 1;
          capturedPiece = board[capturedPawnRow][col];
          board[capturedPawnRow][col] = '';
        }
        
        // Add captured piece to list
        if (capturedPiece) {
          const capturedColor = getPieceColor(capturedPiece);
          if (capturedColor === 'white') {
            capturedPieces.white.push(capturedPiece);
          } else {
            capturedPieces.black.push(capturedPiece);
          }
        }
        
        // Handle castling
        if (pieceType === 'king' && Math.abs(col - fromCol) === 2) {
          const isKingside = col > fromCol;
          const rookFromCol = isKingside ? 7 : 0;
          const rookToCol = isKingside ? col - 1 : col + 1;
          board[row][rookToCol] = board[row][rookFromCol];
          board[row][rookFromCol] = '';
        }
        
        // Make the move
        board[row][col] = piece;
        board[fromRow][fromCol] = '';
        
        // Update game state for castling rights
        if (pieceType === 'king') {
          if (currentTurn === 'white') {
            gameState.whiteKingMoved = true;
          } else {
            gameState.blackKingMoved = true;
          }
        }
        
        if (pieceType === 'rook') {
          if (currentTurn === 'white') {
            if (fromRow === 7 && fromCol === 0) gameState.whiteQueensideRookMoved = true;
            if (fromRow === 7 && fromCol === 7) gameState.whiteKingsideRookMoved = true;
          } else {
            if (fromRow === 0 && fromCol === 0) gameState.blackQueensideRookMoved = true;
            if (fromRow === 0 && fromCol === 7) gameState.blackKingsideRookMoved = true;
          }
        }
        
        // Set en passant target if pawn moved two squares
        gameState.enPassantTarget = null;
        if (pieceType === 'pawn' && Math.abs(row - fromRow) === 2) {
          const enPassantRow = currentTurn === 'white' ? row + 1 : row - 1;
          gameState.enPassantTarget = { row: enPassantRow, col: col };
        }
        
        // Handle pawn promotion
        if (pieceType === 'pawn' && (row === 0 || row === 7)) {
          showPromotionDialog(row, col, (promotedPiece) => {
            board[row][col] = promotedPiece;
            
            // Add move to history after promotion
            addMoveToHistory(piece, fromRow, fromCol, row, col, capturedPiece, boardBefore, gameStateBefore);
            updateCapturedPiecesDisplay();
            drawBoard();
            // Update clock UI immediately after promotion dialog completes
            updateClockDisplay();
              // Enable Analyze button once there's at least one move
              const analyzeBtn = document.getElementById('analyze-btn');
              if (analyzeBtn) analyzeBtn.disabled = false;
          });
        } else {
          // Add move to history
          addMoveToHistory(piece, fromRow, fromCol, row, col, capturedPiece, boardBefore, gameStateBefore);
          updateCapturedPiecesDisplay();
          // Enable Analyze button once there's at least one move
          const analyzeBtn = document.getElementById('analyze-btn');
          if (analyzeBtn) analyzeBtn.disabled = false;
        }
        
        // Switch turns
        currentTurn = currentTurn === 'white' ? 'black' : 'white';
        
        // Check for game over
        if (!checkGameOver()) {
          updateTurnDisplay();
        } else {
          updateTurnDisplay();
          drawBoard();
        }
        // Restart timer for the next player (if timers are enabled and game active)
        restartTimer();
      }
      selectedSquare = null;
      validMoves = [];
    }
  }
  
  drawBoard();
});

// -- Analysis integration --------------------------------------------------
// Minimal UI + wrapper for the ChessAnalysis class (defined in chess-analysis.js)
let analysisEngine = null;
let analysisInitialized = false;

async function initAnalysisEngine() {
  if (!analysisEngine) analysisEngine = new ChessAnalysis();
  if (!analysisInitialized) {
    try {
      await analysisEngine.initialize();
      analysisInitialized = true;
    } catch (err) {
      console.error('Failed to initialize analysis engine:', err);
      throw err;
    }
  }
}

function showAnalysisPanel() {
  const panel = document.getElementById('analysis-panel');
  if (panel) panel.style.display = 'block';
}

function appendAnalysisResult(result) {
  const container = document.getElementById('analysis-results');
  if (!container) return;
  const entry = document.createElement('div');
  entry.className = 'analysis-entry';
  entry.textContent = `${Math.floor(result.moveIndex/2)+1}. ${result.quality} — eval before: ${result.evalBefore} after: ${result.evalAfter}`;
  container.appendChild(entry);
}

function updateAnalysisProgress(done, total) {
  const fill = document.getElementById('analysis-progress-fill');
  const status = document.getElementById('analysis-status');
  if (fill) fill.style.width = `${Math.round((done/total)*100)}%`;
  if (status) status.textContent = `Analyzed ${done} / ${total}`;
}

async function analyzeGame() {
  if (moveHistory.length === 0) {
    alert('No moves to analyze');
    return;
  }

  const btn = document.getElementById('analyze-btn');
  if (btn) btn.disabled = true;

  showAnalysisPanel();
  const progress = document.getElementById('analysis-progress');
  if (progress) progress.style.display = 'block';
  const resultsContainer = document.getElementById('analysis-results');
  if (resultsContainer) resultsContainer.innerHTML = '';

  try {
    await initAnalysisEngine();
    await analysisEngine.analyzeGame(moveHistory, (done, total, result) => {
      updateAnalysisProgress(done, total);
      appendAnalysisResult(result);
    });
  } catch (err) {
    alert('Analysis failed: ' + (err && err.message ? err.message : err));
    console.error(err);
  } finally {
    if (btn) btn.disabled = false;
  }
}

// Initial draw
drawBoard();
updateTurnDisplay();
updateCapturedPiecesDisplay();
updateNavigationButtons();