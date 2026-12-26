import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installSiennaA11y } from './lib/siennaA11y';
import './styles/global.css';

// Widget aksesibilitas Sienna dimuat terpisah dari index.html; perbaiki label & keyboard-nya.
installSiennaA11y();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
