/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from '../../../../src/renderer/components/ErrorBoundary';

jest.mock('../../../../src/renderer/sentry', () => ({
  captureException: jest.fn(),
}));

import { captureException } from '../../../../src/renderer/sentry';

function Boom(): never {
  throw new Error('boom');
}

describe('ErrorBoundary', () => {
  it('renders its children when nothing has crashed', () => {
    render(
      <ErrorBoundary>
        <p>всё работает</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('всё работает')).toBeInTheDocument();
  });

  it('shows a reload fallback and reports the crash to Sentry', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Something went wrong.')).toBeInTheDocument();
    expect(captureException).toHaveBeenCalledWith(expect.any(Error));
    jest.restoreAllMocks();
  });
});
