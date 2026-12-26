import { useEffect, useId, useRef, useState } from 'react';
import { medName } from '../data/medicines';
import { useT } from '../lib/i18n';
import { searchMedicines } from '../lib/match';
import type { Medicine } from '../lib/types';

interface Props {
  id?: string;
  value: string;
  onType: (text: string) => void;
  onPick: (m: Medicine) => void;
  placeholder?: string;
  className?: string;
  label?: string;
  describedBy?: string;
  invalid?: boolean;
}

/** Type a brand, a salt or what it is for. Small spelling mistakes are fine. */
export function MedicineSearch({ id, value, onType, onPick, placeholder, className = '', label, describedBy, invalid }: Props) {
  const { lang } = useT();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const list = useId();
  const box = useRef<HTMLDivElement>(null);
  const found = open ? searchMedicines(value, 7) : [];

  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, []);

  const choose = (m: Medicine) => {
    onPick(m);
    setOpen(false);
  };

  return (
    <div className="combo" ref={box}>
      <input
        id={id}
        className={`input ${className}`}
        role="combobox"
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-expanded={found.length > 0}
        aria-controls={list}
        aria-activedescendant={found.length ? `${list}-${at}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onType(e.target.value);
          setOpen(true);
          setAt(0);
        }}
        onBlur={(e) => {
          if (!box.current?.contains(e.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (!found.length) return;
          if (e.key === 'ArrowDown') setAt((i) => (i + 1) % found.length);
          else if (e.key === 'ArrowUp') setAt((i) => (i - 1 + found.length) % found.length);
          else if (e.key === 'Enter') choose(found[at]);
          else if (e.key === 'Escape') {
            e.stopPropagation();
            setOpen(false);
          } else return;
          e.preventDefault();
        }}
      />
      {found.length > 0 && (
        <ul id={list} role="listbox">
          {found.map((m, i) => (
            <li
              key={m.id}
              id={`${list}-${i}`}
              role="option"
              aria-selected={i === at}
              onPointerEnter={() => setAt(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(m)}
            >
              <span>
                <strong>{medName(m)}</strong>
                <br />
                <span className="small soft">{m.generic}</span>
              </span>
              <span className="small soft">{m.use[lang]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
