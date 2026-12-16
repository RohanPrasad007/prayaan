'use client';
import { createTextI18n, indianLocales, getTranslator } from '@vt/i18n';
import { useOptionalVtLanguage, useVtLanguageReader } from '@vt/i18n/react';
import { workflowResources, workflowSourceKeys } from './workflows';
// Immutable resource engine and fixed translators: never changeLanguage or read
// request/session/business data. The existing root provider owns preference.
const engine = createTextI18n('en', workflowResources);
const bound = {
  en: engine.getFixedT('en', 'vtVendorWorkflows'),
  hi: engine.getFixedT('hi', 'vtVendorWorkflows'),
  kn: engine.getFixedT('kn', 'vtVendorWorkflows'),
};
export function useWorkflowMessages() {
  return bound[useOptionalVtLanguage().language];
}
const escaped = (value: string) =>
  [...value]
    .map((char) =>
      '. * + ? ^ $ { } ( ) | [ ]'.split(' ').includes(char) ||
      char.charCodeAt(0) === 92
        ? String.fromCharCode(92) + char
        : char,
    )
    .join('');
const templates = Object.entries(workflowSourceKeys)
  .filter(([source]) => source.includes('{{'))
  .map(([source, key]) => {
    const names: string[] = [];
    let pattern = '^',
      start = 0;
    for (const match of source.matchAll(/\{\{(\w+)\}\}/g)) {
      pattern += escaped(source.slice(start, match.index)) + '([\\s\\S]*?)';
      names.push(match[1]);
      start = match.index! + match[0].length;
    }
    return {
      key,
      names,
      pattern: new RegExp(pattern + escaped(source.slice(start)) + '$', 'u'),
    };
  });
/** Only explicit app-owned labels/errors. Never pass business/source records. */
export function useWorkflowPresentation() {
  const readLanguage = useVtLanguageReader();
  useOptionalVtLanguage();
  return (source: string) => {
    const t = bound[readLanguage().language];
    // Validated reverse-template parameters, recovered only from registered copy.
    const renderTemplate = t as unknown as (
      key: (typeof workflowSourceKeys)[string],
      values: Record<string, string>,
    ) => string;
    const key = Object.prototype.hasOwnProperty.call(workflowSourceKeys, source)
      ? workflowSourceKeys[source]
      : undefined;
    if (key) return renderTemplate(key, {});
    for (const template of templates) {
      const match = template.pattern.exec(source);
      if (!match) continue;
      const values: Record<string, string> = {};
      let valid = true;
      template.names.forEach((name, index) => {
        if (name in values && values[name] !== match[index + 1]) valid = false;
        values[name] = match[index + 1];
      });
      if (valid) return renderTemplate(template.key, values);
    }
    return source;
  };
}

/** Errors are technical feedback, never original human-authored record text. */
export function useWorkflowError() {
  const readLanguage = useVtLanguageReader();
  const text = useWorkflowPresentation();
  return (value: unknown) => {
    const { language } = readLanguage();
    const message =
      typeof value === 'string'
        ? value
        : value &&
            typeof value === 'object' &&
            'message' in value &&
            typeof value.message === 'string'
          ? value.message
          : '';
    if (!message) return '';
    const key = Object.prototype.hasOwnProperty.call(
      workflowSourceKeys,
      message,
    )
      ? workflowSourceKeys[message]
      : undefined;
    const translated = text(message);
    if (key || language === 'en' || translated !== message) return translated;
    const code =
      value &&
      typeof value === 'object' &&
      'code' in value &&
      typeof value.code === 'string' &&
      /^[A-Z][A-Z0-9_]{2,80}$/.test(value.code)
        ? value.code
        : undefined;
    const recovery = getTranslator(language)('recovery.failed');
    return `${recovery} (${code ?? 'VT_WORKFLOW_ACTION_FAILED'})`;
  };
}

export function useWorkflowLocale() {
  return indianLocales[useOptionalVtLanguage().language];
}
