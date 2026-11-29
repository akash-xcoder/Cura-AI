import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Tooltip from '@radix-ui/react-tooltip';
import App from './App';
import { AuthProvider } from './auth/AuthProvider';
import './align.css';
import './styles.css';
import './skin.css';

// Always light mode
document.documentElement.dataset.theme = 'light';
document.documentElement.classList.remove('dark');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <Tooltip.Provider delayDuration={200}>
        {/* AppProvider (clinic data) mounts inside App only once signed in */}
        <App />
      </Tooltip.Provider>
    </AuthProvider>
  </React.StrictMode>,
);
