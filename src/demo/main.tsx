import React from 'react';
import { createRoot } from 'react-dom/client';
// Must run before `../renderer/App` is imported below: that pulls in
// useClipboardStore, which reads the sidebar's category list from
// localStorage at module-eval time.
import './seed-categories';
import { App } from '../renderer/App';
import { DemoErrorBoundary } from './DemoErrorBoundary';
import { DemoBanner } from './DemoBanner';
import { createMockApi } from './mock-api';
import styles from './DemoRoot.module.css';
import '../renderer/global.css';

window.copycat = createMockApi();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <div className={styles.root}>
      <DemoBanner />
      <div className={styles.appSlot}>
        <DemoErrorBoundary>
          <App />
        </DemoErrorBoundary>
      </div>
    </div>
  </React.StrictMode>,
);
