import { Overlay } from './Overlay';
import { useId } from 'react';
import { clsx } from 'clsx';
import { useFocusTrap } from '../useFocusTrap';
import styles from './ConfirmDialog.module.css';
import popupStyles from '../shared/popup.module.css';
import formStyles from '../shared/form.module.css';
import uiStyles from '../shared/ui.module.css';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
}

/**
 * Asked before unsaved work is thrown away. It has no backdrop dismissal of
 * its own: leaving by a stray click is exactly what this guards against, so
 * the answer has to be one of the two buttons.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger = false,
  busy = false,
  error,
}: ConfirmDialogProps) {
  const dialogRef = useFocusTrap<HTMLDivElement>();
  const messageId = useId();
  return (
    <Overlay onClose={() => {}}>
      <div
        ref={dialogRef}
        className={clsx(popupStyles.popup, styles.confirmDialog)}
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        aria-describedby={messageId}
        aria-busy={busy}
      >
        <div className={popupStyles.popupHead}>
          <div className={popupStyles.popupTitle}>{title}</div>
        </div>
        <p id={messageId} className={styles.confirmMessage}>
          {message}
        </p>
        {error && (
          <p className={formStyles.fieldHint} role="alert">
            {error}
          </p>
        )}
        <div className={formStyles.dialogActions}>
          <button
            type="button"
            className={clsx(uiStyles.button, uiStyles.ghost)}
            onClick={onCancel}
            disabled={busy}
            autoFocus
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={clsx(uiStyles.button, danger ? uiStyles.danger : uiStyles.primary)}
            onClick={onConfirm}
            disabled={busy}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Overlay>
  );
}
