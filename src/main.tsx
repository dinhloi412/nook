import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/styles.css';
import './styles/usability.css';
import './styles/focus.css';
import './styles/scrollbars.css';
import './styles/workflows.css';
import './styles/photos.css';
import './styles/inventory.css';
import './styles/products.css';
import './styles/overview.css';
import './styles/applications.css';
import './styles/product-sharing.css';
import './styles/collection-chrome.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
