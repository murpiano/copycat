import { Component, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { translateUi } from '../renderer/i18n';
import { useClipboardStore } from '../renderer/store/useClipboardStore';
import uiStyles from '../renderer/shared/ui.module.css';
import styles from '../renderer/components/ErrorBoundary.module.css';

interface DemoErrorBoundaryProps {
  children: ReactNode;
}

interface DemoErrorBoundaryState {
  crashed: boolean;
}

/** Same fallback as the Electron app's ErrorBoundary, without the Sentry
 * report — the demo build has no monitoring wired up, and pulling in
 * `@sentry/electron/renderer` here would be pointless weight for a page
 * that has no IPC bridge to proxy through in the first place. */
export class DemoErrorBoundary extends Component<DemoErrorBoundaryProps, DemoErrorBoundaryState> {
  state: DemoErrorBoundaryState = { crashed: false };

  static getDerivedStateFromError(): DemoErrorBoundaryState {
    return { crashed: true };
  }

  componentDidCatch(error: unknown): void {
    console.error('[copycat demo] renderer crashed:', error);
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
