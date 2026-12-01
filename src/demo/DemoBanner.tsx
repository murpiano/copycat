import { useT } from '../renderer/i18n';
import styles from './DemoBanner.module.css';

/** Only rendered in the browser demo build — makes clear up front that this
 * is a showcase with seeded data, not a working clipboard manager. Uses the
 * app's own i18n so it follows the Settings language toggle like everything
 * else. */
export function DemoBanner() {
  const t = useT();
  return (
    <div className={styles.banner}>
      {t(
        'Демо-версия с примерами карточек. Буфер обмена и файлы ОС здесь недоступны — для реальной работы нужно',
      )}{' '}
      <a href="https://github.com/murpiano/copycat/releases" target="_blank" rel="noreferrer">
        {t('desktop-приложение')}
      </a>
      .
    </div>
  );
}
