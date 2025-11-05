// Chess Analysis Engine using Stockfish
class ChessAnalysis {
  constructor() {
    this.stockfish = null;
    this.isReady = false;
    this.currentCallback = null;
    this.analysisResults = [];
  }
  
  // Initialize Stockfish engine
  initialize() {
    return new Promise((resolve, reject) => {
      try {
        // Try to load Stockfish from CDN
        this.stockfish = new Worker('stockfish.js');
        
        this.stockfish.onmessage = (event) => {
          const message = event.data;
          
          if (message === 'readyok') {
            this.isReady = true;
            resolve();
          } else if (this.currentCallback) {
            this.currentCallback(message);
          }
        };
        
        this.stockfish.onerror = (error) => {
          reject(error);
        };
        
        // Initialize UCI mode
        this.stockfish.postMessage('uci');
        this.stockfish.postMessage('isready');
        
      } catch (error) {
        reject(error);
      }
    });
  }
  
  // Convert our board to FEN notation
  boardToFEN(board, turn, gameState) {
    let fen = '';
    
    // Board position
    for (let row = 0; row < 8; row++) {
      let emptyCount = 0;
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece === '') {
          emptyCount++;
        } else {
          if (emptyCount > 0) {
            fen += emptyCount;
            emptyCount = 0;
          }
          // Convert Unicode pieces to FEN notation
          const fenPiece = this.pieceToFEN(piece);
          fen += fenPiece;
        }
      }
      if (emptyCount > 0) {
        fen += emptyCount;
      }
      if (row < 7) {
        fen += '/';
      }
    }
    
    // Active color
    fen += ' ' + (turn === 'white' ? 'w' : 'b');
    
    // Castling rights
    let castling = '';
    if (!gameState.whiteKingMoved) {
      if (!gameState.whiteKingsideRookMoved) castling += 'K';
      if (!gameState.whiteQueensideRookMoved) castling += 'Q';
    }
    if (!gameState.blackKingMoved) {
      if (!gameState.blackKingsideRookMoved) castling += 'k';
      if (!gameState.blackQueensideRookMoved) castling += 'q';
    }
    if (castling === '') castling = '-';
    fen += ' ' + castling;
    
    // En passant target
    if (gameState.enPassantTarget) {
      const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
      fen += ' ' + files[gameState.enPassantTarget.col] + ranks[gameState.enPassantTarget.row];
    } else {
      fen += ' -';
    }
    
    // Halfmove clock and fullmove number (simplified)
    fen += ' 0 1';
    
    return fen;
  }
  
  pieceToFEN(piece) {
    const mapping = {
      '♙': 'P', '♖': 'R', '♘': 'N', '♗': 'B', '♕': 'Q', '♔': 'K',
      '♟': 'p', '♜': 'r', '♞': 'n', '♝': 'b', '♛': 'q', '♚': 'k'
    };
    return mapping[piece] || '';
  }
  
  // Analyze a single position
  analyzePosition(board, turn, gameState, depth = 15) {
    return new Promise((resolve, reject) => {
      if (!this.isReady) {
        reject(new Error('Stockfish not ready'));
        return;
      }
      
      const fen = this.boardToFEN(board, turn, gameState);
      let bestMove = null;
      let evaluation = null;
      let principalVariation = [];
      
      this.currentCallback = (message) => {
        // Parse info messages for evaluation
        if (message.startsWith('info depth')) {
          const scoreMatch = message.match(/score (cp|mate) (-?\d+)/);
          if (scoreMatch) {
            if (scoreMatch[1] === 'cp') {
              // Centipawns (1 pawn = 100 centipawns)
              evaluation = parseInt(scoreMatch[2]) / 100;
            } else {
              // Mate in X moves
              evaluation = scoreMatch[2] > 0 ? 'M' + scoreMatch[2] : '-M' + Math.abs(scoreMatch[2]);
            }
          }
          
          // Parse principal variation (best line)
          const pvMatch = message.match(/pv (.+)/);
          if (pvMatch) {
            principalVariation = pvMatch[1].split(' ');
          }
        }
        
        // Best move found
        if (message.startsWith('bestmove')) {
          const parts = message.split(' ');
          bestMove = parts[1];
          
          this.currentCallback = null;
          resolve({
            bestMove: bestMove,
            evaluation: evaluation,
            principalVariation: principalVariation,
            fen: fen
          });
        }
      };
      
      // Send position and analyze
      this.stockfish.postMessage('position fen ' + fen);
      this.stockfish.postMessage('go depth ' + depth);
    });
  }
  
  // Analyze entire game
  async analyzeGame(moveHistory, updateCallback) {
    this.analysisResults = [];
    
    for (let i = 0; i < moveHistory.length; i++) {
      const move = moveHistory[i];
      
      // Analyze position before the move
      const positionBefore = await this.analyzePosition(
        move.boardBefore,
        move.turn,
        move.gameStateBefore,
        12 // Lower depth for faster analysis of whole game
      );
      
      // Analyze position after the move
      const positionAfter = await this.analyzePosition(
        move.boardAfter,
        move.turn === 'white' ? 'black' : 'white',
        move.gameStateAfter,
        12
      );
      
      // Compare evaluations to determine move quality
      const evalBefore = this.normalizeEval(positionBefore.evaluation, move.turn);
      const evalAfter = this.normalizeEval(positionAfter.evaluation, move.turn === 'white' ? 'black' : 'white');
      const evalChange = evalAfter - evalBefore;
      
      // Determine move quality
      let quality = 'Good';
      if (Math.abs(evalChange) < 0.1) {
        quality = 'Best';
      } else if (evalChange < -0.1 && evalChange >= -0.5) {
        quality = 'Inaccuracy';
      } else if (evalChange < -0.5 && evalChange >= -1.5) {
        quality = 'Mistake';
      } else if (evalChange < -1.5) {
        quality = 'Blunder';
      }
      
      const result = {
        moveIndex: i,
        move: move,
        evalBefore: positionBefore.evaluation,
        evalAfter: positionAfter.evaluation,
        evalChange: evalChange,
        bestMove: positionBefore.bestMove,
        quality: quality,
        principalVariation: positionBefore.principalVariation
      };
      
      this.analysisResults.push(result);
      
      // Update progress
      if (updateCallback) {
        updateCallback(i + 1, moveHistory.length, result);
      }
    }
    
    return this.analysisResults;
  }
  
  // Normalize evaluation to always be from the perspective of the player to move
  normalizeEval(evaluation, forPlayer) {
    if (typeof evaluation === 'string') {
      // Mate score
      return evaluation.startsWith('M') ? 100 : -100;
    }
    // Positive evaluation = advantage for white
    return forPlayer === 'white' ? evaluation : -evaluation;
  }
  
  // Get move notation from Stockfish format (e.g., "e2e4" -> board coordinates)
  parseMoveNotation(moveStr) {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const fromCol = files.indexOf(moveStr[0]);
    const fromRow = 8 - parseInt(moveStr[1]);
    const toCol = files.indexOf(moveStr[2]);
    const toRow = 8 - parseInt(moveStr[3]);
    
    return {
      from: { row: fromRow, col: fromCol },
      to: { row: toRow, col: toCol }
    };
  }
  
  // Clean up
  terminate() {
    if (this.stockfish) {
      this.stockfish.terminate();
      this.stockfish = null;
      this.isReady = false;
    }
  }
}