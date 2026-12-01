import { Component, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { translateUi } from '../i18n';
import { useClipboardStore } from '../store/useClipboardStore';
import { captureException } from '../sentry';
import uiStyles from '../shared/ui.module.css';
import styles from './ErrorBoundary.module.css';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  crashed: boolean;
}

/**
 * Catches a render-time crash below it and shows a fallback instead of a
 * blank window. Reload is the only recovery offered: the renderer's own
 * state is what crashed, so nothing short of remounting it can be trusted.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { crashed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { crashed: true };
  }

  componentDidCatch(error: unknown): void {
    console.error('[copycat] renderer crashed:', error);
    captureException(error);
  }

  render(): ReactNode {
    if (!this.state.crashed) return this.props.children;
    const language = useClipboardStore.getState().settings?.language === 'ru' ? 'ru' : 'en';
    const t = (value: string) => translateUi(value, language);
    return (
      <div className={styles.fallback}>
        <p>{t('Что-то пошло не так.')}</p>
        <button
          className={clsx(uiStyles.button, uiStyles.primary)}
          onClick={() => window.location.reload()}
        >
          {t('Перезагрузить')}
        </button>
      </div>
    );
  }
}
