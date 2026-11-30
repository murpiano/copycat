/**
 * @jest-environment jsdom
 */
import { act, render, screen, fireEvent } from '@testing-library/react';
import { ItemCard } from '../../../../src/renderer/components/ItemCard';
import type { ClipboardItem } from '../../../../src/shared/types';
import { useClipboardStore } from '../../../../src/renderer/store/useClipboardStore';

// These tests check Russian-localized labels explicitly; pin the store to
// 'ru' so they stay independent of the app's default language.
let previousSettings: ReturnType<typeof useClipboardStore.getState>['settings'];
beforeEach(() => {
  previousSettings = useClipboardStore.getState().settings;
  useClipboardStore.setState({ settings: { language: 'ru', hotkey: 'CommandOrControl+F1', categoriesExpanded: true, filesExpanded: true, navOrder: ['history', 'starred', 'text', 'files', 'categories'], windowBounds: null } });
});
afterEach(() => {
  act(() => { useClipboardStore.setState({ settings: previousSettings }); });
});

const item: ClipboardItem = {
  id: 1,
  type: 'text',
  title: null,
  content: 'hello world',
  sourceApp: 'notepad',
  createdAt: Date.now(),
  sortOrder: null,
  starred: false,
  pinned: false,
  tags: ['work'],
};

const noopHandlers = {
  reorderMode: false,
  onCopy: () => {},
  onToggleStar: () => {},
  onDelete: () => {},
  onExpand: () => {},
  onEdit: () => {},
  onDragStart: () => {},
  onDragOver: () => {},
  onDrop: () => {},
};

describe('ItemCard', () => {
  it('opens a saved file without expanding its card', async () => {
    const onExpand = jest.fn();
    const openItem = jest.fn().mockResolvedValue(undefined);
    (window as unknown as { copycat: { openItem: typeof openItem } }).copycat = { openItem };
    render(<ItemCard {...noopHandlers} item={{ ...item, type: 'file', kind: 'document', content: '["C:\\\\Docs\\\\report.pdf"]' }} onExpand={onExpand} />);
    fireEvent.click(screen.getByRole('button', { name: 'Открыть' }));
    expect(openItem).toHaveBeenCalledWith(1);
    expect(onExpand).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Скопировать документ' })).toBeInTheDocument();
  });
  it('renders content, tags, and copies the whole item from the badge', () => {
    const onCopy = jest.fn();
    render(<ItemCard {...noopHandlers} item={item} onCopy={onCopy} />);
    expect(screen.getByText('hello world')).toBeInTheDocument();
    expect(screen.getByText('work')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Скопировать содержимое'));
    expect(onCopy).toHaveBeenCalledWith(1);
  });

  it('expands the item when its content is clicked', () => {
    const onExpand = jest.fn();
    render(<ItemCard {...noopHandlers} item={item} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('hello world'));
    expect(onExpand).toHaveBeenCalledWith(1);
  });

  it('ignores the click that finishes picking an excerpt', () => {
    const onExpand = jest.fn();
    // The click that ends a drag still has the excerpt highlighted.
    jest
      .spyOn(window, 'getSelection')
      .mockReturnValue({ toString: () => 'hello' } as unknown as Selection);
    render(<ItemCard {...noopHandlers} item={item} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('hello world'));
    expect(onExpand).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('opens on a later click, once the highlight has been dropped', () => {
    const onExpand = jest.fn();
    // useSelectionDismiss clears the highlight on that press, so by click
    // time the selection is empty again.
    render(<ItemCard {...noopHandlers} item={item} onExpand={onExpand} />);
    fireEvent.click(screen.getByText('hello world'));
    expect(onExpand).toHaveBeenCalledWith(1);
  });

  it('expands from anywhere on the card, not just its text', () => {
    const onExpand = jest.fn();
    const { container } = render(<ItemCard {...noopHandlers} item={item} onExpand={onExpand} />);
    fireEvent.click(container.querySelector('.item-card-tags')!);
    expect(onExpand).toHaveBeenCalledWith(1);
  });

  it('keeps header controls from also expanding the card', () => {
    const onExpand = jest.fn();
    const onCopy = jest.fn();
    render(<ItemCard {...noopHandlers} item={item} onExpand={onExpand} onCopy={onCopy} />);
    fireEvent.click(screen.getByLabelText('Скопировать содержимое'));
    expect(onCopy).toHaveBeenCalledWith(1);
    expect(onExpand).not.toHaveBeenCalled();
  });

  it('shows the custom title instead of the type label when one is set', () => {
    render(<ItemCard {...noopHandlers} item={{ ...item, title: 'Мой блок' }} />);
    expect(screen.getByText('Мой блок')).toBeInTheDocument();
    expect(screen.queryByText('Текст')).not.toBeInTheDocument();
  });

  it('is reachable and operable by keyboard, like a real button', () => {
    const onExpand = jest.fn();
    render(<ItemCard {...noopHandlers} item={item} onExpand={onExpand} />);
    const card = screen.getByRole('button', { name: 'Текст' });
    expect(card).toHaveAttribute('tabIndex', '0');
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onExpand).toHaveBeenCalledWith(1);
  });

  it('opens on Space too, and takes itself out of tab order while reordering', () => {
    const onExpand = jest.fn();
    const { rerender } = render(<ItemCard {...noopHandlers} item={item} onExpand={onExpand} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Текст' }), { key: ' ' });
    expect(onExpand).toHaveBeenCalledWith(1);

    rerender(<ItemCard {...noopHandlers} item={item} onExpand={onExpand} reorderMode />);
    expect(screen.getByRole('button', { name: 'Текст' })).toHaveAttribute('tabIndex', '-1');
  });

  it('does not also expand the card when Enter is pressed on a header button', () => {
    const onExpand = jest.fn();
    const onToggleStar = jest.fn();
    render(
      <ItemCard {...noopHandlers} item={item} onExpand={onExpand} onToggleStar={onToggleStar} />,
    );
    fireEvent.keyDown(screen.getByLabelText('В избранное'), { key: 'Enter' });
    expect(onExpand).not.toHaveBeenCalled();
  });

  it('triggers star, edit, and delete from their buttons', () => {
    const onToggleStar = jest.fn();
    const onDelete = jest.fn();
    const onEdit = jest.fn();
    render(
      <ItemCard
        {...noopHandlers}
        item={item}
        onToggleStar={onToggleStar}
        onDelete={onDelete}
        onEdit={onEdit}
      />,
    );
    fireEvent.click(screen.getByLabelText('В избранное'));
    expect(onToggleStar).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByLabelText('Редактировать'));
    expect(onEdit).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByLabelText('Удалить'));
    expect(onDelete).toHaveBeenCalledWith(1);
  });
});
