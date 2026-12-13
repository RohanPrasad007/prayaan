// A real native storage bridge is unavailable in Jest. Individual suites may
// override this standard adapter to exercise failure/race cases explicitly.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
