const { pathsToModuleNameMapper } = require('ts-jest');
const { compilerOptions } = require('./tsconfig');

/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  globalSetup: '<rootDir>/__tests__/envs.js',
  verbose: true,
  testEnvironment: 'node',
  injectGlobals: true,
  modulePaths: ['<rootDir>', 'node_modules'],
  collectCoverageFrom: ['<rootDir>/src/**/(*.ts|*.js|*.mjs)', '!<rootDir>/src/__tests__/**'],
  testPathIgnorePatterns: ['/node_modules/'],
  coveragePathIgnorePatterns: ['/node_modules/', '/__tests__/', '/__fixtures__/'],
  coverageDirectory: 'coverage',
  testRegex: ['.*\\.spec\\.ts$', '.*\\.test\\.ts$', '.*\\.integration\\.ts$'],
  roots: ['src'],
  clearMocks: true,
  moduleNameMapper: pathsToModuleNameMapper(compilerOptions.paths, { prefix: '<rootDir>/' }),
  coverageThreshold: {
    global: {
      //   branches: 15,
      //   functions: 20,
      //   lines: 19,
      //   statements: 19,
    },
  },
  transformIgnorePatterns: ['node_modules/(?!.pnpm|@toon-format/toon)'],
  transform: {
    '^.+\\.(ts|tsx|js|mjs)$': [
      'ts-jest',
      {
        tsconfig: 'tsconfig.test.json',
      },
    ],
  },
};
