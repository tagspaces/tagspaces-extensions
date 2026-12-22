import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import { MUIThemeProvider } from '../../common/extension-ui';
import App from './App';

const theme = new URLSearchParams(window.location.search).get('theme');
// MUIThemeProvider picks its light or dark mode from window.theme
if (theme) {
  (window as any).theme = theme;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MUIThemeProvider>
      <App />
    </MUIThemeProvider>
  </StrictMode>,
);
