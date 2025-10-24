import { useState, useEffect, useRef, useCallback } from 'react';
import './Game.css';

type Difficulty = 'easy' | 'medium' | 'hard';
type GameState = 'menu' | 'playing' | 'gameover';

interface Obstacle {
  id: number;
  x: number;
  y: number;
  speed: number;
  size: number;
}

interface Star {
  id: number;
  x: number;
  y: number;
  speed: number;
  size: number;
}

const DIFFICULTY_CONFIG = {
  easy: {
    obstacleSpeed: 1,
    obstacleFrequency: 2500,
    obstacleSize: 40,
    name: 'Nivel Fácil',
    color: '#4ade80'
  },
  medium: {
    obstacleSpeed: 1.8,
    obstacleFrequency: 1800,
    obstacleSize: 50,
    name: 'Nivel Medio',
    color: '#fbbf24'
  },
  hard: {
    obstacleSpeed: 3,
    obstacleFrequency: 1200,
    obstacleSize: 60,
    name: 'Nivel Difícil',
    color: '#ef4444'
  }
};

export default function Game() {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [score, setScore] = useState(0);
  const [highScores, setHighScores] = useState<Record<Difficulty, number>>({
    easy: 0,
    medium: 0,
    hard: 0
  });
  const [stars, setStars] = useState<Star[]>([]);

  // Use refs for smooth animation
  const playerXRef = useRef(50);
  const obstaclesRef = useRef<Obstacle[]>([]);
  const keysRef = useRef<Set<string>>(new Set());
  const gameLoopRef = useRef<number | null>(null);
  const lastObstacleTimeRef = useRef(0);
  const obstacleIdRef = useRef(0);
  const starIdRef = useRef(0);
  const scoreRef = useRef(0);

  // For re-rendering
  const [, forceUpdate] = useState({});

  // Initialize stars for background
  useEffect(() => {
    const initialStars: Star[] = [];
    for (let i = 0; i < 50; i++) {
      initialStars.push({
        id: starIdRef.current++,
        x: Math.random() * 100,
        y: Math.random() * 100,
        speed: 0.5 + Math.random() * 1.5,
        size: 1 + Math.random() * 2
      });
    }
    setStars(initialStars);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'a', 'd'].includes(key)) {
        e.preventDefault();
        keysRef.current.add(key);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysRef.current.delete(key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Main game loop using requestAnimationFrame
  const gameLoop = useCallback((timestamp: number) => {
    if (gameState !== 'playing') return;

    const config = DIFFICULTY_CONFIG[difficulty];

    // Move player
    if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) {
      playerXRef.current = Math.max(0, playerXRef.current - 1.5);
    }
    if (keysRef.current.has('arrowright') || keysRef.current.has('d')) {
      playerXRef.current = Math.min(92, playerXRef.current + 1.5);
    }

    // Spawn obstacles
    if (timestamp - lastObstacleTimeRef.current > config.obstacleFrequency) {
      obstaclesRef.current.push({
        id: obstacleIdRef.current++,
        x: Math.random() * 90,
        y: -10,
        speed: config.obstacleSpeed,
        size: config.obstacleSize
      });
      lastObstacleTimeRef.current = timestamp;
    }

    // Move obstacles
    obstaclesRef.current = obstaclesRef.current
      .map(obs => ({ ...obs, y: obs.y + obs.speed }))
      .filter(obs => obs.y < 110);

    // Move stars
    setStars(prevStars => prevStars.map(star => {
      let newY = star.y + star.speed;
      if (newY > 100) {
        newY = -5;
      }
      return { ...star, y: newY };
    }));

    // Check collisions
    const playerSize = 8;
    const playerLeft = playerXRef.current;
    const playerRight = playerXRef.current + playerSize;
    const playerTop = 82;
    const playerBottom = 90;

    const collision = obstaclesRef.current.some(obs => {
      const obsLeft = obs.x;
      const obsRight = obs.x + (obs.size / 10);
      const obsTop = obs.y;
      const obsBottom = obs.y + (obs.size / 10);

      return !(obsRight < playerLeft ||
               obsLeft > playerRight ||
               obsBottom < playerTop ||
               obsTop > playerBottom);
    });

    if (collision) {
      setGameState('gameover');
      if (scoreRef.current > highScores[difficulty]) {
        setHighScores(prev => ({ ...prev, [difficulty]: scoreRef.current }));
      }
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
        gameLoopRef.current = null;
      }
      return;
    }

    // Increment score
    scoreRef.current += 1;
    setScore(scoreRef.current);

    // Force re-render
    forceUpdate({});

    // Continue loop
    gameLoopRef.current = requestAnimationFrame(gameLoop);
  }, [gameState, difficulty, highScores]);

  // Start/stop game loop
  useEffect(() => {
    if (gameState === 'playing') {
      lastObstacleTimeRef.current = performance.now();
      gameLoopRef.current = requestAnimationFrame(gameLoop);
    } else {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
        gameLoopRef.current = null;
      }
    }

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
        gameLoopRef.current = null;
      }
    };
  }, [gameState, gameLoop]);

  const startGame = (diff: Difficulty) => {
    setDifficulty(diff);
    setGameState('playing');
    scoreRef.current = 0;
    setScore(0);
    obstaclesRef.current = [];
    playerXRef.current = 50;
    keysRef.current.clear();
  };

  const backToMenu = () => {
    setGameState('menu');
    obstaclesRef.current = [];
  };

  return (
    <div className="game-container">
      <div className="game-screen">
        {/* Animated background stars */}
        {stars.map(star => (
          <div
            key={star.id}
            className="star"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`
            }}
          />
        ))}

        {/* Menu */}
        {gameState === 'menu' && (
          <div className="menu">
            <h1 className="game-title">🚀 COSMIC DODGE</h1>
            <p className="game-subtitle">Esquiva los asteroides espaciales</p>

            <div className="difficulty-selection">
              <button
                className="difficulty-btn easy"
                onClick={() => startGame('easy')}
              >
                <span className="diff-name">FÁCIL</span>
                <span className="diff-desc">Asteroides lentos</span>
                <span className="high-score">Récord: {highScores.easy}</span>
              </button>

              <button
                className="difficulty-btn medium"
                onClick={() => startGame('medium')}
              >
                <span className="diff-name">MEDIO</span>
                <span className="diff-desc">Velocidad moderada</span>
                <span className="high-score">Récord: {highScores.medium}</span>
              </button>

              <button
                className="difficulty-btn hard"
                onClick={() => startGame('hard')}
              >
                <span className="diff-name">DIFÍCIL</span>
                <span className="diff-desc">¡Modo extremo!</span>
                <span className="high-score">Récord: {highScores.hard}</span>
              </button>
            </div>

            <div className="controls-info">
              <p>Usa las flechas ← → o A/D para moverte</p>
            </div>
          </div>
        )}

        {/* Playing */}
        {gameState === 'playing' && (
          <>
            <div className="hud">
              <div className="score">Puntos: {score}</div>
              <div className="difficulty-indicator" style={{
                color: DIFFICULTY_CONFIG[difficulty].color
              }}>
                {DIFFICULTY_CONFIG[difficulty].name}
              </div>
            </div>

            {/* Player ship */}
            <div
              className="player"
              style={{ left: `${playerXRef.current}%` }}
            >
              🚀
            </div>

            {/* Obstacles */}
            {obstaclesRef.current.map(obs => (
              <div
                key={obs.id}
                className="obstacle"
                style={{
                  left: `${obs.x}%`,
                  top: `${obs.y}%`,
                  width: `${obs.size}px`,
                  height: `${obs.size}px`
                }}
              >
                ☄️
              </div>
            ))}
          </>
        )}

        {/* Game Over */}
        {gameState === 'gameover' && (
          <div className="gameover">
            <h2 className="gameover-title">¡GAME OVER!</h2>
            <div className="final-score">
              <p>Puntuación Final</p>
              <p className="score-number">{score}</p>
            </div>

            {score > highScores[difficulty] && score > 0 && (
              <div className="new-record">
                🏆 ¡NUEVO RÉCORD! 🏆
              </div>
            )}

            <div className="gameover-stats">
              <p>Dificultad: <span style={{
                color: DIFFICULTY_CONFIG[difficulty].color
              }}>{DIFFICULTY_CONFIG[difficulty].name}</span></p>
              <p>Récord anterior: {highScores[difficulty]}</p>
            </div>

            <div className="gameover-buttons">
              <button
                className="retry-btn"
                onClick={() => startGame(difficulty)}
              >
                Reintentar
              </button>
              <button
                className="menu-btn"
                onClick={backToMenu}
              >
                Menú Principal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
