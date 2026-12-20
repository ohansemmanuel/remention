const dotenv = require('dotenv');
const nextJest = require('next/jest');

const createJestConfig = nextJest({
  dir: './',
});

dotenv.config({ path: '.env.local' });

const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    // Mirrors compilerOptions.paths in tsconfig.json
    '^@app/constants/(.*)$': '<rootDir>/constants/$1',
    '^@app/constants$': '<rootDir>/constants',
    '^@app/utils/(.*)$': '<rootDir>/utils/$1',
    '^@app/utils$': '<rootDir>/utils',
    '^@app/ui-lib/(.*)$': '<rootDir>/ui-lib/$1',
    '^@app/ui-lib$': '<rootDir>/ui-lib',
    '^@app/server/(.*)$': '<rootDir>/server/$1',
    '^@app/server$': '<rootDir>/server',
    '^@app/components/(.*)$': '<rootDir>/components/$1',
    '^@app/components$': '<rootDir>/components',
    '^@app/theme/(.*)$': '<rootDir>/theme/$1',
    '^@app/theme$': '<rootDir>/theme',
    '^@app/domains/(.*)$': '<rootDir>/domains/$1',
    '^@app/domains$': '<rootDir>/domains',
    '^@app/middleware/(.*)$': '<rootDir>/middleware/$1',
    '^@app/middleware$': '<rootDir>/middleware',
    '^@app/workflows/(.*)$': '<rootDir>/workflows/$1',
    '^@app/workflows$': '<rootDir>/workflows',
    '^@app/types/(.*)$': '<rootDir>/types/$1',
    '^@app/types$': '<rootDir>/types',
    '^@app/prompts/(.*)$': '<rootDir>/prompts/$1',
    '^@app/prompts$': '<rootDir>/prompts',
  },
  testEnvironment: 'jest-environment-jsdom',
};

module.exports = createJestConfig(customJestConfig);
