// Legacy builds deliberately contain no diagnostics SDK or network transport.
export function initSentry(_getConsent: () => boolean): void {}
export function initRendererSentry(): void {}
export function captureException(_error: unknown): void {}
