/**
 * @jest-environment jsdom
 */
import { render, fireEvent } from '@testing-library/react';
import { useFocusTrap } from '../../../src/renderer/useFocusTrap';

function Harness({ onUnmount }: { onUnmount?: () => void } = {}) {
  const ref = useFocusTrap<HTMLDivElement>();
  return (
    <div>
      <button data-testid="outside">снаружи</button>
      <div ref={ref} data-testid="dialog">
        <button data-testid="first">первая</button>
        <button data-testid="last">последняя</button>
      </div>
    </div>
  );
}

function tab(shiftKey = false) {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(event);
  return event;
}

describe('useFocusTrap', () => {
  it('wraps Tab from the last focusable element back to the first', () => {
    const { getByTestId } = render(<Harness />);
    getByTestId('last').focus();
    tab();
    expect(document.activeElement).toBe(getByTestId('first'));
  });

  it('wraps Shift+Tab from the first focusable element back to the last', () => {
    const { getByTestId } = render(<Harness />);
    getByTestId('first').focus();
    tab(true);
    expect(document.activeElement).toBe(getByTestId('last'));
  });

  it('pulls focus back in when it lands outside the dialog', () => {
    const { getByTestId } = render(<Harness />);
    getByTestId('outside').focus();
    tab();
    expect(document.activeElement).toBe(getByTestId('first'));
  });

  it('restores focus to what was focused before the dialog opened', () => {
    const outer = document.createElement('button');
    document.body.appendChild(outer);
    outer.focus();
    const { unmount, getByTestId } = render(<Harness />);
    getByTestId('first').focus();
    unmount();
    expect(document.activeElement).toBe(outer);
    outer.remove();
  });
});
