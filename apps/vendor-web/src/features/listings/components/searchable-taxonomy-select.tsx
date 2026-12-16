'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { useWorkflowMessages } from '@/i18n/workflow-messages';
import { useReferenceLabel } from '@/i18n/reference-label';

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder,
  inputClassName,
  disabled = false,
  invalid = false,
  errorId,
  translateOptions = false,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputClassName?: string;
  disabled?: boolean;
  invalid?: boolean;
  errorId?: string;
  translateOptions?: boolean;
}) {
  const vt = useWorkflowMessages();
  const referenceLabel = useReferenceLabel();
  const display = (original: string) =>
    translateOptions ? referenceLabel(original) : original;

  const id = useId(),
    list = useRef<HTMLDivElement>(null),
    container = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(''),
    [highlight, setHighlight] = useState(0);
  const filtered = options.filter(
    (o) =>
      o.toLowerCase().includes(query.trim().toLowerCase()) ||
      display(o).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const expanded = open && !disabled;
  const close = () => {
    setOpen(false);
    setQuery('');
    setHighlight(0);
  };
  const show = () => {
    if (!open) {
      setQuery('');
      setHighlight(0);
      setOpen(true);
    }
  };
  const select = (next: string) => {
    onChange(next);
    close();
  };
  useEffect(() => {
    if (expanded)
      list.current
        ?.querySelector<HTMLElement>('[aria-selected="true"]')
        ?.scrollIntoView?.({ block: 'nearest' });
  }, [highlight, query, expanded]);
  useEffect(() => {
    if (!expanded) return;
    const outside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
        setHighlight(0);
      }
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [expanded]);
  return (
    <div
      ref={container}
      className="relative"
      onBlur={(e) => {
        if (!container.current?.contains(e.relatedTarget as Node | null))
          close();
      }}
    >
      <Input
        role="combobox"
        aria-label={placeholder}
        aria-invalid={invalid}
        aria-describedby={errorId}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? `${id}-list` : undefined}
        aria-activedescendant={
          expanded && filtered.length
            ? `${id}-option-${Math.min(highlight, filtered.length - 1)}`
            : undefined
        }
        disabled={disabled}
        value={expanded ? query : display(value)}
        placeholder={placeholder}
        className={inputClassName}
        autoComplete="off"
        onFocus={show}
        onClick={show}
        onChange={(e) => {
          setQuery(e.target.value);
          setHighlight(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!expanded) {
              show();
              return;
            }
            setHighlight((h) =>
              Math.max(
                0,
                Math.min(
                  filtered.length - 1,
                  h + (e.key === 'ArrowDown' ? 1 : -1),
                ),
              ),
            );
          } else if (e.key === 'Home' && expanded) {
            e.preventDefault();
            setHighlight(0);
          } else if (e.key === 'End' && expanded) {
            e.preventDefault();
            setHighlight(Math.max(0, filtered.length - 1));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (expanded && filtered.length)
              select(filtered[Math.min(highlight, filtered.length - 1)]);
          } else if (e.key === 'Escape' && expanded) {
            e.preventDefault();
            e.stopPropagation();
            close();
          } else if (e.key === 'Tab') close();
        }}
      />
      {expanded && (
        <div
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-label={placeholder}
          aria-invalid={invalid}
          aria-describedby={errorId}
          className="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded border border-[#D7E4DC] bg-[#F6F9F7] shadow-md"
        >
          {!filtered.length && (
            <div role="status" className="px-2 py-1.5 text-xs">
              {vt('m2df01a03ff43')}
            </div>
          )}
          {filtered.map((option, index) => (
            <div
              key={option}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === highlight}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(option)}
              className={`cursor-pointer px-2 py-1.5 font-mono text-xs ${index === highlight ? 'bg-[#D7E4DC] text-[#112218]' : 'text-[#112218] hover:bg-[#F5E6E0]'}`}
            >
              {display(option)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
