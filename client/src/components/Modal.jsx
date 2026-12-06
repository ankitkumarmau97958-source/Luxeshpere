import { useEffect, useRef } from 'react';
import { FiX } from 'react-icons/fi';

export default function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  // Keep the latest onClose in a ref. Parents usually pass a new arrow function on every
  // render; if the effect below depended on it, it would re-run on every keystroke and its
  // cleanup would move focus out of the input being typed in.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.activeElement;
    const onKey = (e) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" ref={ref}>
        <div className="row between mb-2">
          <h2 id="modal-title" className="mb-0">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><FiX /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
