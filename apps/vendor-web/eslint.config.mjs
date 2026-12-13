import { nextWebConfig } from '../../config/eslint/next.mjs';

// Existing vendor workflows need a separate React Compiler cleanup.
export default nextWebConfig({
  'react-hooks/set-state-in-effect': 'off',
  'react-hooks/preserve-manual-memoization': 'off',
  'react-hooks/purity': 'off',
});
