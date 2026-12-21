import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './renderer/App';
import { FocusWindowApp } from './renderer/features/focus/FocusWindowApp';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found');
}

// The focus window loads the same bundle with `#focus` in the URL so both
// windows share preload, theme and timer stores without a second entry point.
const isFocusWindow = window.location.hash === '#focus';

createRoot(rootElement).render(
  <React.StrictMode>
    {isFocusWindow ? <FocusWindowApp /> : <App />}
  </React.StrictMode>,
);
