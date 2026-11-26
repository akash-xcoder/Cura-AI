import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Tooltip from '@radix-ui/react-tooltip';
import App from './App';
import { AppProvider } from './store/AppContext';
import './align.css';
import './styles.css';

// Always light mode (Stripe DESIGN.md is a light theme)
document.documentElement.dataset.theme = 'light';
document.documentElement.classList.remove('dark');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Tooltip.Provider delayDuration={200}>
      <AppProvider>
        <App />
      </AppProvider>
    </Tooltip.Provider>
  </React.StrictMode>,
);
