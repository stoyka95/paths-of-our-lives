import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { showLanguage, startLanguage } from './i18n/index.ts';
import './app.css';

const root = document.getElementById('root');
if (!root) throw new Error('V index.html chybí prvek #root.');

// Nejdřív slovník, potom stránka: jinak by na okamžik problikla čeština.
void showLanguage(startLanguage()).then(() =>
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
