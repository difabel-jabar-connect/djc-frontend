import { useEffect, useRef, useState } from 'react';
import { CheckIcon } from './icons';

/** Tombol salin teks; hasilnya juga dibacakan pembaca layar. */
export default function CopyButton({ value, label }) {
  const [state, setState] = useState('idle');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
    timer.current = setTimeout(() => setState('idle'), 2500);
  };

  return (
    <>
      <button
        type="button"
        className="btn btn--outline btn--sm"
        onClick={copy}
        aria-label={`Salin ${label}`}
      >
        {state === 'copied' && <CheckIcon size={18} />}
        Salin
      </button>
      <span className="visually-hidden" role="status">
        {state === 'copied' && `${label} tersalin.`}
        {state === 'failed' && `${label} gagal disalin.`}
      </span>
    </>
  );
}
