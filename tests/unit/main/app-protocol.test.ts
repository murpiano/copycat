import path from 'node:path';
import { pathToFileURL } from 'node:url';

const mockHandle = jest.fn();
const mockRegisterFileProtocol = jest.fn();
const mockFetch = jest.fn();

jest.mock('electron', () => ({
  protocol: {
    registerSchemesAsPrivileged: jest.fn(),
    handle: mockHandle,
    registerFileProtocol: mockRegisterFileProtocol,
  },
  net: { fetch: mockFetch },
}));

const originalVersion = process.versions.electron;
const url = 'local-file://unc/wsl.localhost/Ubuntu-24.04/home/user/Image%20%231.png';
const unc = String.raw`\\wsl.localhost\Ubuntu-24.04\home\user\Image #1.png`;

afterEach(() => {
  Object.defineProperty(process.versions, 'electron', {
    configurable: true,
    value: originalVersion,
  });
  jest.resetAllMocks();
});

describe('registerLocalFileProtocol', () => {
  it('passes WSL network paths intact to the legacy file protocol', () => {
    Object.defineProperty(process.versions, 'electron', {
      configurable: true,
      value: '22.3.27',
    });
    jest.isolateModules(() => {
      const { registerLocalFileProtocol } = require('../../../src/main/app-protocol');
      registerLocalFileProtocol();
    });
    const callback = jest.fn();
    mockRegisterFileProtocol.mock.calls[0][1]({ url }, callback);
    expect(callback).toHaveBeenCalledWith(path.normalize(unc));
    expect(mockHandle).not.toHaveBeenCalled();
  });

  it('fetches the WSL network file rather than a local drive path on modern Electron', () => {
    Object.defineProperty(process.versions, 'electron', {
      configurable: true,
      value: '45.7.0',
    });
    jest.isolateModules(() => {
      const { registerLocalFileProtocol } = require('../../../src/main/app-protocol');
      registerLocalFileProtocol();
    });
    mockHandle.mock.calls[0][1]({ url });
    expect(mockFetch).toHaveBeenCalledWith(pathToFileURL(path.normalize(unc)).toString());
    expect(mockRegisterFileProtocol).not.toHaveBeenCalled();
  });
});
