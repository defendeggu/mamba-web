import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { applyTheme, rememberedTheme } from './ui/theme';
import './index.css';

// Before the first render, so the page never flashes in the wrong theme.
applyTheme(rememberedTheme());

const root = document.getElementById('root');
if (!root) throw new Error('#root missing from index.html');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
