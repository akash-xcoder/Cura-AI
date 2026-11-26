import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Tooltip from '@radix-ui/react-tooltip';
import App from './App';
import { AppProvider } from './store/AppContext';
import './align.css';
import './styles.css';

// AlignUI themes via a `.dark` class; follow the OS setting
const mq = window.matchMedia('(prefers-color-scheme: dark)');
const syncTheme = () => document.documentElement.classList.toggle('dark', mq.matches);
syncTheme();
mq.addEventListener('change', syncTheme);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Tooltip.Provider delayDuration={200}>
      <AppProvider>
        <App />
      </AppProvider>
    </Tooltip.Provider>
  </React.StrictMode>,
);
