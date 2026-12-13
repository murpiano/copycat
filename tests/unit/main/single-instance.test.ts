import { app, type BrowserWindow } from 'electron';
import { createSingleInstanceGuard } from '../../../src/main/single-instance';
import { showWindow } from '../../../src/main/window';

jest.mock('electron', () => ({
  app: { requestSingleInstanceLock: jest.fn(), quit: jest.fn(), on: jest.fn() },
}));
jest.mock('../../../src/main/window', () => ({ showWindow: jest.fn() }));

const handlers = new Map<string, () => void>();
const makeWindow = () =>
  ({
    isDestroyed: jest.fn(() => false),
    isMinimized: jest.fn(() => false),
    restore: jest.fn(),
  }) as unknown as BrowserWindow;

beforeEach(() => {
  jest.clearAllMocks();
  handlers.clear();
  jest.mocked(app.requestSingleInstanceLock).mockReturnValue(true);
  jest.mocked(app.on).mockImplementation((event: string, handler: () => void) => {
    handlers.set(event, handler);
    return app;
  });
});

describe('createSingleInstanceGuard', () => {
  it('quits a duplicate without registering activation handlers or allowing startup', () => {
    jest.mocked(app.requestSingleInstanceLock).mockReturnValue(false);
    expect(createSingleInstanceGuard()).toBeNull();
    expect(app.quit).toHaveBeenCalledTimes(1);
    expect(app.on).not.toHaveBeenCalled();
  });

  it('keeps the first launch hidden until requested', () => {
    createSingleInstanceGuard()!.setWindow(makeWindow());
    expect(app.quit).not.toHaveBeenCalled();
    expect(showWindow).not.toHaveBeenCalled();
  });

  it.each(['second-instance', 'activate'])('opens the existing window on %s', (event) => {
    const window = makeWindow();
    createSingleInstanceGuard()!.setWindow(window);
    handlers.get(event)!();
    expect(showWindow).toHaveBeenCalledWith(window);
    expect(window.restore).not.toHaveBeenCalled();
  });

  it('restores a minimized window before showing it', () => {
    const window = makeWindow();
    jest.mocked(window.isMinimized).mockReturnValue(true);
    createSingleInstanceGuard()!.setWindow(window);
    handlers.get('second-instance')!();
    expect(window.restore).toHaveBeenCalledTimes(1);
    expect(jest.mocked(window.restore).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(showWindow).mock.invocationCallOrder[0],
    );
  });

  it('retains a repeat launch received before the window is created', () => {
    const guard = createSingleInstanceGuard()!;
    handlers.get('second-instance')!();
    handlers.get('second-instance')!();
    expect(showWindow).not.toHaveBeenCalled();
    const window = makeWindow();
    guard.setWindow(window);
    expect(showWindow).toHaveBeenCalledTimes(1);
    expect(showWindow).toHaveBeenCalledWith(window);
  });

  it('ignores a destroyed window during shutdown', () => {
    const window = makeWindow();
    jest.mocked(window.isDestroyed).mockReturnValue(true);
    createSingleInstanceGuard()!.setWindow(window);
    handlers.get('second-instance')!();
    expect(showWindow).not.toHaveBeenCalled();
    expect(window.restore).not.toHaveBeenCalled();
  });
});
