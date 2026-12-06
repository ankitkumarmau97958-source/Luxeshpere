import { useRef } from 'react';

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// A 3D "stage": the content floats on a glowing gold pedestal inside a rotating ring,
// and the whole scene tilts toward the mouse pointer.
export default function Stage3D({ children, overlay, className = '', max = 12 }) {
  const inner = useRef(null);

  const onMove = (e) => {
    if (!inner.current || reducedMotion()) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    inner.current.style.transform = `rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
  };
  const reset = () => { if (inner.current) inner.current.style.transform = ''; };

  return (
    <div className={`lx-stage ${className}`} onMouseMove={onMove} onMouseLeave={reset}>
      <div className="lx-stage-inner" ref={inner}>
        <div className="halo" aria-hidden="true" />
        <div className="ring" aria-hidden="true" />
        <div className="lx-pedestal" aria-hidden="true" />
        {children}
      </div>
      {overlay}
    </div>
  );
}
