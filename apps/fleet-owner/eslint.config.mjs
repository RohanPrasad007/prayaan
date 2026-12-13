import { nextWebConfig } from '../../config/eslint/next.mjs';

// Existing state initialization effects and render-time values need separate cleanup.
export default nextWebConfig({
  'react-hooks/set-state-in-effect': 'off',
  'react-hooks/purity': 'off',
});
