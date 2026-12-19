import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { monthOptions, yearOptions } from '../utils/submissionDates';

interface Props {
  label: 'Year' | 'Month';
  value: string;
  onChange: (value: string) => void;
}

export function DateCombobox({ label, value, onChange }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [typing, setTyping] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const isYear = label === 'Year';
  const placeholder = isYear ? 'All years' : 'All months';
  const options = (isYear ? yearOptions : monthOptions)(typing ? value : '');

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active, open, value]);

  function select(option: string) {
    onChange(option === placeholder ? '' : option);
    setTyping(false);
    setActive(0);
    setOpen(false);
  }

  return (
    <div className="relative min-w-0">
      <label htmlFor={listId + '-input'} className="block text-[11px] text-zinc-400 mb-1">{label}</label>
      <input
        id={listId + '-input'}
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? listId + '-' + active : undefined}
        inputMode={isYear ? 'numeric' : 'text'}
        placeholder={placeholder}
        value={value}
        onFocus={event => {
          event.target.select();
          setActive(Math.max(0, options.indexOf(value)));
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setTyping(false);
          setOpen(false);
        }}
        onChange={event => {
          onChange(event.target.value);
          setTyping(true);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation();
            setOpen(false);
          } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (isYear && typing && options.length === 1) setOpen(false);
            else select(options[active]);
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((active + step + options.length) % options.length);
            setOpen(true);
          }
        }}
        className="w-full rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 px-2.5 pr-7 py-2 text-xs focus:border-amber-400 outline-none"
      />
      <ChevronDown className="absolute bottom-2.5 right-2 w-3.5 h-3.5 pointer-events-none text-zinc-400" />
      {open && (
        <ul ref={list} id={listId} role="listbox" aria-label={label + 's'}
          className="absolute z-20 mt-1 w-full max-h-52 overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-900 shadow-xl">
          {options.map((option, index) => (
            <li key={option} id={listId + '-' + index} role="option"
              aria-selected={option === (value || placeholder)}
              onMouseDown={event => event.preventDefault()}
              onClick={() => select(option)}
              className={`cursor-pointer px-2.5 py-2 text-xs hover:bg-zinc-700 ${
                index === active ? 'bg-zinc-800 text-amber-400' : 'text-zinc-200'
              }`}>
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
