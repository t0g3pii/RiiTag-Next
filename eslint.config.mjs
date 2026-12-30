import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier';
import unicorn from 'eslint-plugin-unicorn';

const config = [
  { ignores: ['.next/**', 'data/**', 'public/**', 'node_modules/**'] },
  ...nextCoreWebVitals,
  unicorn.configs.recommended,
  prettier,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      '@next/next/no-img-element': 'off',
      'no-unused-expressions': ['error', { allowTernary: true }],
      'react/prop-types': 'error',
      // New rules which the existing code doesn't follow yet
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'unicorn/no-array-reverse': 'off',
      'unicorn/no-array-sort': 'off',
      'unicorn/no-static-only-class': 'off',
      'unicorn/filename-case': 'off',
      'unicorn/no-array-for-each': 'off',
      'unicorn/no-array-reduce': 'off',
      'unicorn/no-null': 'off',
      'unicorn/no-useless-promise-resolve-reject': 'off',
      'unicorn/prevent-abbreviations': 'off',
    },
  },
  {
    // Run by Node without a build step
    files: ['*.config.js', 'tests/**'],
    rules: { 'unicorn/prefer-module': 'off' },
  },
];

export default config;
