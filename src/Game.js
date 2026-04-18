import React, { useEffect, useMemo, useState } from "react";

const GRID_SIZE = 16;
const EMPTY_GRID = Array(GRID_SIZE).fill(null);

function randomTile() {
  const values = [2, 3, 4, 5, 6, 8, 9, 10, 12, 15];
  return values[Math.floor(Math.random() * values.length)];
}

function createQueue() {
  return [randomTile(), randomTile(), randomTile()];
}

function getTileImage(value) {
  const colors = [
    "/assets/blue.png",
    "/assets/orange.png",
    "/assets/pink.png",
    "/assets/purple.png",
    "/assets/red.png",
  ];
  return colors[value % colors.length];
}

function getNeighbors(index) {
  const row = Math.floor(index / 4);
  const col = index % 4;
  const neighbors = [];

  if (row > 0) neighbors.push(index - 4);
  if (row < 3) neighbors.push(index + 4);
  if (col > 0) neighbors.push(index - 1);
  if (col < 3) neighbors.push(index + 1);

  return neighbors;
}

function canMerge(a, b) {
  if (a == null || b == null) return false;
  if (a === b) return true;
  const bigger = Math.max(a, b);
  const smaller = Math.min(a, b);
  return bigger % smaller === 0;
}

function resolvePlacement(grid, placedIndex) {
  let nextGrid = [...grid];
  let scoreGain = 0;
  let changed = true;

  while (changed && nextGrid[placedIndex] != null) {
    changed = false;
    const current = nextGrid[placedIndex];
    const neighbors = getNeighbors(placedIndex);

    for (let n of neighbors) {
      const neighborVal = nextGrid[n];
      if (neighborVal == null) continue;

      if (current === neighborVal) {
        nextGrid[placedIndex] = null;
        nextGrid[n] = null;
        scoreGain += 2;
        changed = true;
        break;
      }

      const bigger = Math.max(current, neighborVal);
      const smaller = Math.min(current, neighborVal);

      if (bigger % smaller === 0) {
        const result = bigger / smaller;

        if (current >= neighborVal) {
          nextGrid[n] = null;
          nextGrid[placedIndex] = result === 1 ? null : result;
        } else {
          nextGrid[placedIndex] = null;
          nextGrid[n] = result === 1 ? null : result;
        }

        scoreGain += 1;
        changed = true;
        break;
      }
    }
  }

  return { grid: nextGrid, scoreGain };
}

function hasAnyPossibleMerge(grid) {
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] == null) continue;
    for (let n of getNeighbors(i)) {
      if (grid[n] == null) continue;
      if (canMerge(grid[i], grid[n])) return true;
    }
  }
  return false;
}

function Tile({ value, draggable = false, onDragStart }) {
  return (
    <div
      className="tile"
      draggable={draggable}
      onDragStart={onDragStart}
      style={{
        backgroundImage: `url(${getTileImage(value)})`,
      }}
    >
      {value}
    </div>
  );
}

function Game() {
  const [grid, setGrid] = useState(EMPTY_GRID);
  const [queue, setQueue] = useState(createQueue());
  const [keepVal, setKeepVal] = useState(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    return Number(localStorage.getItem("just-divide-best")) || 0;
  });
  const [level, setLevel] = useState(1);
  const [trashCount, setTrashCount] = useState(3);
  const [hintsEnabled, setHintsEnabled] = useState(true);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [undoStack, setUndoStack] = useState([]);
  const [gameOver, setGameOver] = useState(false);

  const activeTile = queue[0];

  useEffect(() => {
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      localStorage.setItem("just-divide-best", String(score));
    }
  }, [score, bestScore]);

  useEffect(() => {
    const newLevel = Math.floor(score / 10) + 1;
    if (newLevel !== level) {
      setLevel(newLevel);
      setTrashCount((prev) => prev + 2);
    }
  }, [score, level]);

  useEffect(() => {
    const full = grid.every((cell) => cell !== null);
    if (full && !hasAnyPossibleMerge(grid)) {
      setGameOver(true);
    } else {
      setGameOver(false);
    }
  }, [grid]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key.toLowerCase() === "g") {
        setHintsEnabled((prev) => !prev);
      }

      if (e.key.toLowerCase() === "r") {
        restartGame();
      }

      if (e.key.toLowerCase() === "z") {
        undoMove();
      }

      if (e.key === "1") {
        setQueue([2, 3, 4]);
      }

      if (e.key === "2") {
        setQueue([4, 6, 8]);
      }

      if (e.key === "3") {
        setQueue([9, 10, 12]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const hintCells = useMemo(() => {
    if (!hintsEnabled || activeTile == null) return [];

    const result = [];

    for (let i = 0; i < grid.length; i++) {
      if (grid[i] !== null) continue;

      const neighbors = getNeighbors(i);
      const canCreateImmediateMerge = neighbors.some((n) =>
        canMerge(activeTile, grid[n])
      );

      if (canCreateImmediateMerge) result.push(i);
    }

    return result;
  }, [grid, activeTile, hintsEnabled]);

  function saveUndo() {
    const snapshot = {
      grid: [...grid],
      queue: [...queue],
      keepVal,
      score,
      bestScore,
      level,
      trashCount,
      timerSeconds,
      gameOver,
    };

    setUndoStack((prev) => {
      const next = [...prev, snapshot];
      return next.slice(-10);
    });
  }

  function advanceQueue() {
    setQueue((prev) => [prev[1], prev[2], randomTile()]);
  }

  function placeTile(index) {
    if (gameOver) return;
    if (grid[index] !== null) return;
    if (activeTile == null) return;

    saveUndo();

    const nextGrid = [...grid];
    nextGrid[index] = activeTile;

    const resolved = resolvePlacement(nextGrid, index);

    setGrid(resolved.grid);
    setScore((prev) => prev + resolved.scoreGain);
    advanceQueue();
  }

  function keepTile() {
    if (gameOver) return;
    if (activeTile == null) return;

    saveUndo();

    if (keepVal == null) {
      setKeepVal(activeTile);
      advanceQueue();
    } else {
      const currentActive = activeTile;
      setQueue((prev) => [keepVal, prev[1], prev[2]]);
      setKeepVal(currentActive);
    }
  }

  function trashTile() {
    if (gameOver) return;
    if (activeTile == null) return;
    if (trashCount <= 0) return;

    saveUndo();
    setTrashCount((prev) => prev - 1);
    advanceQueue();
  }

  function undoMove() {
    if (undoStack.length === 0) return;

    const previous = undoStack[undoStack.length - 1];

    setGrid(previous.grid);
    setQueue(previous.queue);
    setKeepVal(previous.keepVal);
    setScore(previous.score);
    setBestScore(previous.bestScore);
    setLevel(previous.level);
    setTrashCount(previous.trashCount);
    setTimerSeconds(previous.timerSeconds);
    setGameOver(previous.gameOver);

    setUndoStack((prev) => prev.slice(0, -1));
  }

  function restartGame() {
    setGrid(EMPTY_GRID);
    setQueue(createQueue());
    setKeepVal(null);
    setScore(0);
    setLevel(1);
    setTrashCount(3);
    setHintsEnabled(true);
    setTimerSeconds(0);
    setUndoStack([]);
    setGameOver(false);
  }

  function handleDragStart(e, value, source) {
    e.dataTransfer.setData("tileValue", String(value));
    e.dataTransfer.setData("source", source);
  }

  function handleDragOver(e) {
    e.preventDefault();
  }

  function handleDropOnGrid(e, index) {
    e.preventDefault();
    const source = e.dataTransfer.getData("source");
    if (source !== "queue") return;
    placeTile(index);
  }

  function handleDropOnKeep(e) {
    e.preventDefault();
    const source = e.dataTransfer.getData("source");
    if (source !== "queue") return;
    keepTile();
  }

  function handleDropOnTrash(e) {
    e.preventDefault();
    const source = e.dataTransfer.getData("source");
    if (source !== "queue") return;
    trashTile();
  }

  const minutes = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const seconds = String(timerSeconds % 60).padStart(2, "0");

  return (
    <>
      <img src="/assets/bg.png" alt="" className="bg-wallpaper" />

      <div className="game-shell">
        <header className="game-header">
          <div className="game-header-left">
            <div className="game-title">JUST DIVIDE</div>
            <div className="game-subtitle">
              Solve rows and columns by dividing numbers and clearing the board.
            </div>
          </div>

          <div className="game-timer">
            Time: {minutes}:{seconds}
          </div>
        </header>

        <div className="game-main">
          <div className="left-column">
            <div className="cat-badges-row">
              <div className="badge">
                <img src="/assets/badge.png" alt="Level badge" />
                <div className="badge-label">Level</div>
                <div className="badge-value">{level}</div>
              </div>

              <img src="/assets/cat.png" alt="Cat mascot" className="cat-image" />

              <div className="badge">
                <img src="/assets/badge.png" alt="Score badge" />
                <div className="badge-label">Score</div>
                <div className="badge-value">{score}</div>
              </div>
            </div>

            <div className="grid-wrapper">
              {grid.map((value, index) => (
                <div
                  key={index}
                  className={`grid-cell ${
                    hintCells.includes(index) ? "hint-cell" : ""
                  }`}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDropOnGrid(e, index)}
                >
                  <img
                    src="/assets/box.png"
                    alt=""
                    className="grid-box-image"
                  />

                  {value !== null && <Tile value={value} />}
                </div>
              ))}
            </div>
          </div>

          <aside className="right-panel">
            <div className="panel-card">
              <div className="panel-row">
                <div>
                  <div className="panel-section-title">Keep / Trash</div>
                  <div className="panel-small-text">
                    Keep stores one tile. Trash removes the active tile.
                  </div>
                </div>

                <div className="keep-trash-wrap">
                  <div
                    className="slot"
                    onDragOver={handleDragOver}
                    onDrop={handleDropOnKeep}
                  >
                    {keepVal !== null && <Tile value={keepVal} />}
                    <div className="slot-label-overlay">Keep</div>
                  </div>

                  <div
                    className="slot"
                    onDragOver={handleDragOver}
                    onDrop={handleDropOnTrash}
                  >
                    <div className="slot-label-overlay">
                      Trash ({trashCount})
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="panel-card queue">
              <div className="panel-section-title">Upcoming Tiles</div>

              <div className="queue-slots">
                {queue.map((value, index) => (
                  <div
                    key={index}
                    className={`queue-slot ${
                      index === 0 ? "active-queue" : ""
                    }`}
                  >
                    <Tile
                      value={value}
                      draggable={index === 0}
                      onDragStart={(e) =>
                        index === 0 && handleDragStart(e, value, "queue")
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="panel-small-text">
                Drag the top tile into the grid, Keep, or Trash.
              </div>
            </div>

            <div className="panel-card">
              <div className="panel-section-title">Session</div>
              <div className="panel-small-text">Best Score: {bestScore}</div>
              <div className="panel-small-text">
                Undo Left: {undoStack.length}/10 saved
              </div>
            </div>

            <div className="bottom-controls">
              <label className="hint-toggle">
                <input
                  type="checkbox"
                  checked={hintsEnabled}
                  onChange={() => setHintsEnabled((prev) => !prev)}
                />
                Show hints
              </label>

              <div className="key-hints">
                Z = Undo
                <br />
                R = Restart
                <br />
                1, 2, 3 = Difficulty shortcut
                <br />
                G = Toggle hints
              </div>

              {gameOver && (
                <div className="game-over-box">
                  Game Over
                  <br />
                  Score: {score}
                  <br />
                  Best: {bestScore}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

export default Game;