# chess

Interactive static Chess board implemented with plain JavaScript and HTML.

Contents
- `chess.html` – page that loads the app
- `chess.js` – UI, canvas rendering, state, and move history
- `chess-rules.js` – game rules, move validation, check/checkmate detection

Run
- Open `chess.html` in a browser, or run a static server in the project directory, for example:

```powershell
npx http-server .
# or use Live Server in VS Code
```

Notes for contributors
- Rules live in `chess-rules.js`. Edit there for move generation and validation.
- UI/state lives in `chess.js`. Be careful when changing `gameState` access patterns — some functions take `gameState` as an argument while others rely on the global `gameState`.
