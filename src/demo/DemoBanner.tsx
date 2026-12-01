import styles from './DemoBanner.module.css';

/** Only rendered in the browser demo build — makes clear up front that this
 * is a showcase with seeded data, not a working clipboard manager. */
export function DemoBanner() {
  return (
    <div className={styles.banner}>
      Демо-версия с примерами карточек. Буфер обмена и файлы ОС здесь недоступны — для реальной
      работы нужно{' '}
      <a href="https://github.com/murpiano/copycat/releases" target="_blank" rel="noreferrer">
        desktop-приложение
      </a>
      .
    </div>
  );
}
