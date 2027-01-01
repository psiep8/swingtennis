// Entry point: imports the styles and starts the game application (src/app/game.ts).
// UI-8: no NES.css, no Press Start 2P; the modern theme and all CSS variables live in src/ui/theme.css.
import './style.css';
import './ui/theme.css';
import { startGame } from './app/game.ts';

void startGame();
