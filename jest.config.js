module.exports = {
  projects: [
    {
      displayName: 'node',
      modulePathIgnorePatterns: ['<rootDir>/build/'],
      preset: 'ts-jest',
      testEnvironment: 'node',
      testMatch: [
        '**/tests/unit/storage/**/*.test.ts',
        '**/tests/unit/clipboard/**/*.test.ts',
        '**/tests/unit/ipc/**/*.test.ts',
        '**/tests/unit/main/**/*.test.ts',
        '**/tests/unit/shared/**/*.test.ts',
      ],
    },
    {
      displayName: 'jsdom',
      modulePathIgnorePatterns: ['<rootDir>/build/'],
      preset: 'ts-jest',
      testEnvironment: 'jsdom',
      testMatch: ['**/tests/unit/renderer/**/*.test.{ts,tsx}'],
      setupFilesAfterEnv: ['@testing-library/jest-dom'],
      moduleNameMapper: {
        '\\.module\\.css$': '<rootDir>/tests/unit/__mocks__/styleMock.js',
        '\\.(png|svg)$': '<rootDir>/tests/unit/__mocks__/fileMock.js',
      },
    },
  ],
};
