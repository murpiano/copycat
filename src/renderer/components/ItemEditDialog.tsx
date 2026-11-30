import { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import type { ClipboardItem, CreateItemInput, PickedObject } from '../../shared/types';
import { fileGroupOf, type FileGroup } from '../../shared/file-kind';
import { KIND_LABEL, fileIcon } from './ItemCard';
import styles from './ItemEditDialog.module.css';
import popupStyles from '../shared/popup.module.css';
import formStyles from '../shared/form.module.css';
import uiStyles from '../shared/ui.module.css';
import cardStyles from './ItemCard.module.css';
import {
  AudioIcon,
  BoxIcon,
  CloseIcon,
  FileIcon,
  FolderIcon,
  ImageIcon,
  PlusIcon,
  StarIcon,
  TextDocumentIcon,
  VideoIcon,
} from './icons';
import { Overlay } from './Overlay';
import { ConfirmDialog } from './ConfirmDialog';
import { useFocusTrap } from '../useFocusTrap';
import { useT } from '../i18n';

interface ItemEditDialogProps {
  /** The card being edited, or null while composing a new one. */
  item: ClipboardItem | null;
  /** Category names from the sidebar, offered as checkboxes. */
  categories: string[];
  /** Pre-ticked on a new card, so a category fills up without extra clicks. */
  initialTags?: string[];
  /** null allows text/object choice; text and file groups lock the creator. */
  creationGroup?: FileGroup | 'all' | 'text' | null;
  initialStarred?: boolean;
  onClose: () => void;
  onSave: (
    title: string | null,
    content: string,
    tags: string[],
    creation?: Pick<CreateItemInput, 'type' | 'starred' | 'expectedGroup'>,
  ) => Promise<void>;
  onCategoryAdd: (name: string) => void;
}

export function ItemEditDialog({
  item,
  categories,
  initialTags = [],
  creationGroup = null,
  initialStarred = false,
  onClose,
  onSave,
  onCategoryAdd,
}: ItemEditDialogProps) {
  const t = useT();
  const [title, setTitle] = useState(item?.title ?? '');
  const [content, setContent] = useState(item?.content ?? '');
  const [mode, setMode] = useState<'text' | 'object'>(
    creationGroup && creationGroup !== 'text' ? 'object' : 'text',
  );
  const [picked, setPicked] = useState<PickedObject | null>(null);
  const [starred, setStarred] = useState(initialStarred);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>(item ? item.tags : initialTags);
  const [draft, setDraft] = useState('');
  const [asking, setAsking] = useState(false);
  const dialogRef = useFocusTrap<HTMLDivElement>();

  const dirty = item
    ? title !== (item.title ?? '') ||
      content !== item.content ||
      tags.join('\u0000') !== item.tags.join('\u0000')
    : Boolean(title.trim() || content.trim() || picked || draft.trim());

  async function save() {
    if (busy) return;
    if (!item && (mode === 'text' ? !content.trim() : !picked)) {
      setAsking(false);
      setSaveError(t(mode === 'text' ? 'Введите текст блока.' : 'Выберите объект.'));
      return;
    }
    setBusy(true);
    setSaveError(null);
    try {
      const objectType = picked?.kind === 'image' ? 'image' : 'file';
      await onSave(
        title.trim() || null,
        item || mode === 'text' ? content : (picked?.path ?? ''),
        tags,
        item
          ? undefined
          : {
              type: mode === 'text' ? 'text' : objectType,
              starred,
              expectedGroup:
                creationGroup && creationGroup !== 'all' && creationGroup !== 'text'
                  ? creationGroup
                  : undefined,
            },
      );
    } catch {
      setAsking(false);
      setSaveError(t('Не удалось создать блок. Проверьте выбранный объект.'));
    } finally {
      setBusy(false);
    }
  }

  async function chooseObject(selection: 'file' | 'folder') {
    setSaveError(null);
    try {
      const result = await window.copycat.pickObject(
        selection,
        creationGroup && creationGroup !== 'all' && creationGroup !== 'text'
          ? creationGroup
          : undefined,
      );
      if (!result) return;
      const group = fileGroupOf({
        type: result.kind === 'image' ? 'image' : 'file',
        kind: result.kind,
        content: result.path,
      });
      if (
        creationGroup &&
        creationGroup !== 'all' &&
        creationGroup !== 'text' &&
        group !== creationGroup
      ) {
        setPicked(null);
        setSaveError(t('Выбранный объект не относится к этому разделу.'));
        return;
      }
      setPicked(result);
      setTitle(result.path.split(/[\\/]/).pop() ?? '');
    } catch {
      setSaveError(t('Не удалось выбрать объект.'));
    }
  }

  // Leaving with edits in hand asks first, so a stray Escape cannot drop them.
  function requestClose() {
    if (busy) return;
    if (dirty) setAsking(true);
    else onClose();
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (asking) return;
      requestClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // The sidebar's categories plus any tag this item already carries, so a tag
  // added elsewhere never silently disappears when the dialog saves.
  const options = [...new Set([...categories.map((c) => c.toLowerCase()), ...tags])];
  const contentLabel = t(item?.type === 'image' ? 'Путь к файлу' : 'Содержимое');
  const groupLabels: Record<FileGroup | 'all', string> = {
    all: 'Файлы',
    documents: 'Документы',
    images: 'Изображения',
    audio: 'Аудио',
    video: 'Видео',
    files: 'Файлы',
    folders: 'Папки',
  };
  const fixedLabel = t(
    creationGroup && creationGroup !== 'text' ? groupLabels[creationGroup] : 'Текст',
  );
  const fixedIcon =
    creationGroup === 'images' ? (
      <ImageIcon size={18} />
    ) : creationGroup === 'audio' ? (
      <AudioIcon size={18} />
    ) : creationGroup === 'video' ? (
      <VideoIcon size={18} />
    ) : creationGroup === 'documents' ? (
      <TextDocumentIcon size={18} />
    ) : creationGroup === 'folders' ? (
      <FolderIcon size={18} />
    ) : creationGroup === 'files' ? (
      <BoxIcon size={18} />
    ) : null;
  const headerIcon = item ? null : mode === 'text' ? (
    <FileIcon size={18} />
  ) : (
    (fixedIcon ??
    (picked?.kind === 'image' ? (
      <ImageIcon size={18} />
    ) : picked?.kind === 'folder' ? (
      <FolderIcon size={18} />
    ) : picked?.kind === 'audio' ? (
      <AudioIcon size={18} />
    ) : picked?.kind === 'video' ? (
      <VideoIcon size={18} />
    ) : picked?.kind === 'document' ? (
      fileIcon({ content: picked.path, kind: picked.kind }, 18)
    ) : (
      <BoxIcon size={18} />
    )))
  );

  function toggleTag(tag: string) {
    setTags((current) =>
      current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag],
    );
  }

  function addDraft() {
    const name = draft.trim();
    if (!name) return;
    onCategoryAdd(name);
    const normalized = name.toLowerCase();
    setTags((current) => (current.includes(normalized) ? current : [...current, normalized]));
    setDraft('');
  }

  if (asking) {
    return (
      <ConfirmDialog
        title={t('Изменения не сохранены')}
        message={t('Сохранить изменения в блоке или закрыть без сохранения?')}
        confirmLabel={t('Сохранить')}
        cancelLabel={t('Закрыть без сохранения')}
        onConfirm={() => void save()}
        onCancel={onClose}
      />
    );
  }

  return (
    <Overlay onClose={requestClose} dismissOnBackdrop={false}>
      <div
        ref={dialogRef}
        className={clsx(popupStyles.popup, styles.editDialog)}
        role="dialog"
        aria-modal="true"
        aria-label={t(item ? 'Редактирование' : 'Новый блок')}
      >
        <div className={popupStyles.popupHead}>
          <div className={clsx(popupStyles.popupTitle, styles.editDialogTitle)}>
            {headerIcon}
            {t(item ? 'Редактирование' : 'Новый блок')}
          </div>
          {!item && (
            <div className={styles.creationTypes}>
              {creationGroup === null ? (
                <>
                  <button
                    type="button"
                    className={clsx(
                      uiStyles.button,
                      uiStyles.settingsChoice,
                      mode === 'text' && uiStyles.active,
                    )}
                    aria-pressed={mode === 'text'}
                    onClick={() => setMode('text')}
                  >
                    {t('Текст')}
                  </button>
                  <button
                    type="button"
                    className={clsx(
                      uiStyles.button,
                      uiStyles.settingsChoice,
                      mode === 'object' && uiStyles.active,
                    )}
                    aria-pressed={mode === 'object'}
                    onClick={() => setMode('object')}
                  >
                    {t('Объект')}
                  </button>
                </>
              ) : (
                <span
                  className={clsx(
                    uiStyles.button,
                    uiStyles.settingsChoice,
                    uiStyles.active,
                    styles.creationTypeFixed,
                  )}
                >
                  {fixedLabel}
                </span>
              )}
            </div>
          )}
          {!item && (
            <button
              type="button"
              className={clsx(cardStyles.itemCardAction, starred && cardStyles.starred)}
              aria-label={t(starred ? 'Убрать из избранного' : 'В избранное')}
              aria-pressed={starred}
              title={t('Избранное')}
              onClick={() => setStarred((value) => !value)}
            >
              <StarIcon size={17} filled={starred} />
            </button>
          )}
          <button
            className={cardStyles.itemCardAction}
            aria-label={t('Закрыть')}
            title={t('Закрыть')}
            onClick={requestClose}
          >
            <CloseIcon size={15} />
          </button>
        </div>

        <label className={formStyles.field}>
          <span className={formStyles.fieldLabel}>{t('Название')}</span>
          <input
            className={styles.fieldInput}
            autoFocus={item !== null}
            value={title}
            disabled={!item && mode === 'object' && !picked}
            placeholder={t(
              item
                ? KIND_LABEL[item.type]
                : mode === 'object'
                  ? 'Название объекта'
                  : KIND_LABEL.text,
            )}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        {item || mode === 'text' ? (
          <label className={clsx(formStyles.field, formStyles.fieldGrow)}>
            <span className={formStyles.fieldLabel}>{contentLabel}</span>
            <textarea
              className={clsx(styles.fieldInput, formStyles.fieldTextarea, styles.resizeNone)}
              autoFocus={item === null}
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </label>
        ) : (
          <div className={clsx(formStyles.field, formStyles.fieldGrow)}>
            <span className={formStyles.fieldLabel}>{t('Содержимое')}</span>
            <div className={styles.objectPicker}>
              <button
                type="button"
                className={clsx(
                  uiStyles.button,
                  picked &&
                    (creationGroup === 'folders'
                      ? picked.kind === 'folder'
                      : picked.kind !== 'folder')
                    ? clsx(uiStyles.settingsChoice, uiStyles.active)
                    : undefined,
                )}
                aria-pressed={Boolean(
                  picked &&
                  (creationGroup === 'folders'
                    ? picked.kind === 'folder'
                    : picked.kind !== 'folder'),
                )}
                onClick={() => void chooseObject(creationGroup === 'folders' ? 'folder' : 'file')}
              >
                {t(
                  'Выбрать ' +
                    (creationGroup === 'folders'
                      ? 'папку'
                      : creationGroup === 'audio'
                        ? 'аудио'
                        : creationGroup === 'video'
                          ? 'видео'
                          : creationGroup === 'images'
                            ? 'изображение'
                            : creationGroup === 'documents'
                              ? 'документ'
                              : 'объект'),
                )}
              </button>
              {(creationGroup === null || creationGroup === 'all') && (
                <button
                  type="button"
                  className={clsx(
                    uiStyles.button,
                    picked?.kind === 'folder' && clsx(uiStyles.settingsChoice, uiStyles.active),
                  )}
                  aria-pressed={picked?.kind === 'folder'}
                  onClick={() => void chooseObject('folder')}
                >
                  {t('Выбрать папку')}
                </button>
              )}
            </div>
            {picked && (
              <input
                className={clsx(styles.fieldInput, styles.objectPath)}
                aria-label={t('Путь к объекту')}
                readOnly
                value={picked.path}
                title={picked.path}
              />
            )}
          </div>
        )}

        <div className={formStyles.field}>
          <span className={formStyles.fieldLabel}>{t('Категории')}</span>
          <div className={styles.categoryPicker}>
            {options.map((tag) => (
              <button
                key={tag}
                type="button"
                className={clsx(
                  cardStyles.tagChip,
                  cardStyles.selectable,
                  tags.includes(tag) && cardStyles.on,
                )}
                aria-pressed={tags.includes(tag)}
                onClick={() => toggleTag(tag)}
              >
                {tag}
              </button>
            ))}
            <span className={styles.categoryNew}>
              <input
                className={styles.fieldInput}
                value={draft}
                placeholder={t('Новая категория')}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addDraft();
                }}
              />
              <button
                type="button"
                className={cardStyles.itemCardAction}
                aria-label={t('Добавить')}
                onClick={addDraft}
              >
                <PlusIcon size={14} />
              </button>
            </span>
          </div>
        </div>

        {saveError && (
          <div className={formStyles.fieldHint} role="alert">
            {saveError}
          </div>
        )}
        <div className={formStyles.dialogActions}>
          <button
            type="button"
            className={clsx(uiStyles.button, uiStyles.ghost)}
            onClick={requestClose}
          >
            {t('Отмена')}
          </button>
          <button
            type="button"
            className={clsx(uiStyles.button, uiStyles.primary)}
            disabled={busy || (!item && (mode === 'text' ? !content.trim() : !picked))}
            onClick={() => void save()}
          >
            {t(item ? 'Сохранить' : 'Создать')}
          </button>
        </div>
      </div>
    </Overlay>
  );
}
