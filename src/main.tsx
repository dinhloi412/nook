import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './usability.css';
import './focus.css';
import './scrollbars.css';
import './workflows.css';
import './photos.css';
import './inventory.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
