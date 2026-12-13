import { useEffect } from 'react';
import { useDriverLanguage } from './driverLanguage';
import { driverMessages } from './messages';
export function useDriverMessages() {
  const language = useDriverLanguage((s) => s.language);
  const hydrate = useDriverLanguage((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  return { language, messages: driverMessages(language) };
}
