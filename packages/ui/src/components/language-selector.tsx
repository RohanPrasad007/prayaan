'use client';
import { useId } from 'react';
import { useVtMessages } from '@vt/i18n/react';
import { languages, languageNames, resolveLanguage } from '@vt/i18n';
import { NativeSelect, NativeSelectOption } from './native-select';

export function LanguageSelector() {
  const { t, language, saveError, setLanguage } = useVtMessages();
  const id = useId(),
    errorId = `${id}-error`;
  return (
    <div className="space-y-1 font-sans text-sm">
      <label htmlFor={id} className="block font-medium">
        {t('language.label')}
      </label>
      <NativeSelect
        id={id}
        data-testid="vt-language-selector"
        value={language}
        aria-describedby={saveError ? errorId : undefined}
        onChange={(event) => {
          void setLanguage(resolveLanguage(event.target.value));
        }}
      >
        {languages.map((value) => (
          <NativeSelectOption key={value} value={value}>
            {languageNames[value]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {saveError && (
        <p id={errorId} role="alert" className="text-destructive">
          {t('language.saveError')}
        </p>
      )}
    </div>
  );
}
