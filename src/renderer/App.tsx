import { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import styles from './App.module.css';
import { useClipboardStore } from './store/useClipboardStore';
import { Sidebar } from './components/Sidebar';
import { SearchBar } from './components/SearchBar';
import { ItemGrid } from './components/ItemGrid';
import { ItemPopup } from './components/ItemPopup';
import { ItemEditDialog } from './components/ItemEditDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { ConfirmDialog } from './components/ConfirmDialog';
import { useSelectionDismiss } from './useSelectionDismiss';
import { useLanguage, useT } from './i18n';
import { itemDisplayTitle } from './components/ItemCard';
import type { ClipboardItem } from '../shared/types';

export function App() {
  const t = useT();
  const language = useLanguage();
  const theme = useClipboardStore((state) =>
    state.settings?.theme === 'light' ? 'light' : 'dark',
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);
  const {
    items,
    search,
    nav,
    navOrder,
    hiddenNavEntries,
    fileSectionOrder,
    categories,
    activeCategory,
    activeFileGroup,
    expandedId,
    editingId,
    composing,
    settingsOpen,
    settings,
    fetchError,
    reorderMode,
    itemOrderDirty,
    navReorderMode,
    navOrderDirty,
    isOrderedView,
    setSearch,
    setNav,
    addCategory,
    deleteCategory,
    selectCategory,
    selectFileGroup,
    expandItem,
    editItem,
    composeItem,
    createItem,
    openSettings,
    loadSettings,
    setHotkey,
    setHotkeyCapture,
    updateSettings,
    startNavReorder,
    moveNav,
    toggleNavVisibility,
    toggleFileSectionVisibility,
    toggleCategoryVisibility,
    moveFileSection,
    moveCategory,
    commitNavOrder,
    cancelNavOrder,
    toggleReorderMode,
    cancelItemReorder,
    moveItem,
    persistOrder,
    fetchItems,
    copyItem,
    toggleStar,
    setTags,
    updateItem,
    deleteItem,
    clearHistory,
    hideWindow,
    subscribeToNewItems,
  } = useClipboardStore();

  const [askNavOrder, setAskNavOrder] = useState(false);
  const [askItemOrder, setAskItemOrder] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ClipboardItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  function requestDelete(id: number) {
    const item = items.find((entry) => entry.id === id);
    if (!item) return;
    if (item.starred || item.tags.length > 0) {
      setDeleteError(false);
      setDeleteTarget(item);
    } else {
      void deleteItem(id);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteItem(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    if (!deleteTarget) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      if (!deleting) setDeleteTarget(null);
    };
    window.addEventListener('keydown', cancel, true);
    return () => window.removeEventListener('keydown', cancel, true);
  }, [deleteTarget, deleting]);

  useSelectionDismiss();

  useEffect(() => {
    void fetchItems();
    void loadSettings();
    return subscribeToNewItems();
  }, []);

  useEffect(
    () =>
      window.copycat.onHotkeyCaptureCanceled?.(() => {
        openSettings(false);
      }),
    [openSettings],
  );

  // Escape unwinds one layer at a time and closes the window only once there
  // is nothing left to undo. Dialogs handle their own Escape, so this skips
  // them; a dialog with unsaved input asks before it lets go.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (expandedId !== null || editingId !== null || composing || settingsOpen) return;
      if (askNavOrder || askItemOrder) return;

      if (navReorderMode) {
        if (navOrderDirty) setAskNavOrder(true);
        else cancelNavOrder();
        return;
      }
      if (reorderMode) {
        // Each drag already wrote its new position to storage, so leaving
        // without a choice would silently keep an accidental rearrangement.
        if (itemOrderDirty) setAskItemOrder(true);
        else toggleReorderMode();
        return;
      }
      void hideWindow();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    expandedId,
    editingId,
    composing,
    settingsOpen,
    navReorderMode,
    navOrderDirty,
    reorderMode,
    itemOrderDirty,
    askNavOrder,
    askItemOrder,
  ]);

  const expanded = items.find((item) => item.id === expandedId) ?? null;
  const editing = items.find((item) => item.id === editingId) ?? null;

  async function saveEdits(
    id: number,
    title: string | null,
    content: string,
    tags: string[],
  ): Promise<void> {
    await updateItem(id, { title, content });
    await setTags(id, tags);
    editItem(null);
  }

  return (
    <div className={clsx(styles.app, navReorderMode && styles.arranging)}>
      <Sidebar
        nav={nav}
        navOrder={navOrder}
        hiddenNavEntries={hiddenNavEntries}
        fileSectionOrder={fileSectionOrder}
        hiddenFileSections={settings?.hiddenFileSections ?? []}
        hiddenCategories={settings?.hiddenCategories ?? []}
        categories={categories}
        activeCategory={activeCategory}
        activeFileGroup={activeFileGroup}
        categoriesExpanded={settings?.categoriesExpanded ?? false}
        filesExpanded={settings?.filesExpanded ?? false}
        reorderMode={navReorderMode}
        onNavChange={setNav}
        onCategorySelect={selectCategory}
        onFileGroupSelect={selectFileGroup}
        onCategoryAdd={addCategory}
        onCategoryDelete={deleteCategory}
        onSettingsOpen={() => openSettings(true)}
        onNavMove={moveNav}
        onNavVisibilityToggle={(key) => void toggleNavVisibility(key)}
        onFileSectionVisibilityToggle={(key) => void toggleFileSectionVisibility(key)}
        onCategoryVisibilityToggle={(name) => void toggleCategoryVisibility(name)}
        onFileSectionMove={moveFileSection}
        onCategoryMove={moveCategory}
        onReorderDone={() => void commitNavOrder()}
        onReorderCancel={cancelNavOrder}
      />
      {/* While the sidebar is being arranged, nothing else accepts input.
          `inert` is not in React 18's typings yet, hence the cast. */}
      <div
        className={styles.main}
        {...((navReorderMode ? { inert: '' } : {}) as Record<string, string>)}
      >
        <div className={styles.topbar}>
          <SearchBar value={search} onChange={setSearch} />
        </div>
        <ItemGrid
          items={items}
          fetchError={fetchError}
          reorderMode={reorderMode}
          // Arranging needs at least a pair to swap, and "Все" keeps its own
          // newest-first order.
          canReorder={isOrderedView() && items.length >= 2}
          onToggleReorder={toggleReorderMode}
          onCancelReorder={() => void cancelItemReorder()}
          onCompose={() => composeItem(true)}
          onCopy={copyItem}
          onToggleStar={toggleStar}
          onDelete={requestDelete}
          onExpand={expandItem}
          onEdit={editItem}
          onMove={moveItem}
          onOrderCommit={() => void persistOrder()}
        />
      </div>

      {expanded && (
        <ItemPopup
          item={expanded}
          onClose={() => expandItem(null)}
          onCopy={copyItem}
          onEdit={(id) => {
            expandItem(null);
            editItem(id);
          }}
        />
      )}

      {editing && (
        <ItemEditDialog
          item={editing}
          categories={categories}
          onClose={() => editItem(null)}
          onSave={(title, content, tags) => saveEdits(editing.id, title, content, tags)}
          onCategoryAdd={addCategory}
        />
      )}

      {composing && (
        <ItemEditDialog
          item={null}
          categories={categories}
          // A card made while a category is open belongs to it by default.
          initialTags={activeCategory ? [activeCategory.toLowerCase()] : []}
          initialStarred={!activeCategory && nav === 'starred'}
          creationGroup={
            activeCategory
              ? null
              : nav === 'files'
                ? (activeFileGroup ?? 'all')
                : nav === 'text'
                  ? 'text'
                  : null
          }
          onClose={() => composeItem(false)}
          onSave={(title, content, tags, creation) =>
            createItem({ title, content, tags, ...creation })
          }
          onCategoryAdd={addCategory}
        />
      )}

      {settingsOpen && (
        <SettingsDialog
          settings={settings}
          onClose={() => openSettings(false)}
          onHotkeyChange={setHotkey}
          onHotkeyCapture={setHotkeyCapture}
          onCategoriesExpandedChange={(categoriesExpanded) =>
            void updateSettings({ categoriesExpanded })
          }
          onFilesExpandedChange={(filesExpanded) => void updateSettings({ filesExpanded })}
          onLanguageChange={(language) => void updateSettings({ language })}
          onThemeChange={(theme) => void updateSettings({ theme })}
          onLaunchAtStartupChange={(launchAtStartup) => void updateSettings({ launchAtStartup })}
          onTelemetryChange={(telemetryEnabled) => void updateSettings({ telemetryEnabled })}
          onNavReorderStart={startNavReorder}
          categories={categories}
          onClearHistory={clearHistory}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={t('Удалить блок?')}
          message={[
            `«${itemDisplayTitle(deleteTarget, language)}».`,
            deleteTarget.starred ? t('Блок добавлен в избранное.') : '',
            deleteTarget.tags.length
              ? `${t('Блок включён в категории:')} ${deleteTarget.tags.join(', ')}.`
              : '',
            t('Блок будет удалён из истории и всех разделов.'),
          ]
            .filter(Boolean)
            .join(' ')}
          confirmLabel={t('Удалить')}
          cancelLabel={t('Отмена')}
          danger
          busy={deleting}
          error={deleteError ? t('Не удалось удалить блок. Попробуйте ещё раз.') : null}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {askNavOrder && (
        <ConfirmDialog
          title={t('Порядок разделов изменён')}
          message={t('Сохранить новый порядок разделов или вернуть прежний?')}
          confirmLabel={t('Сохранить')}
          cancelLabel={t('Отменить изменения')}
          onConfirm={() => {
            setAskNavOrder(false);
            void commitNavOrder();
          }}
          onCancel={() => {
            setAskNavOrder(false);
            cancelNavOrder();
          }}
        />
      )}

      {askItemOrder && (
        <ConfirmDialog
          title={t('Порядок блоков изменён')}
          message={t('Сохранить новый порядок блоков или вернуть прежний?')}
          confirmLabel={t('Сохранить')}
          cancelLabel={t('Отменить изменения')}
          onConfirm={() => {
            setAskItemOrder(false);
            toggleReorderMode();
          }}
          onCancel={() => {
            setAskItemOrder(false);
            void cancelItemReorder();
          }}
        />
      )}
    </div>
  );
}
