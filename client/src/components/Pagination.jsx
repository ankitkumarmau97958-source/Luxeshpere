export default function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  const pages = [];
  const from = Math.max(1, page - 2);
  const to = Math.min(totalPages, page + 2);
  for (let p = from; p <= to; p += 1) pages.push(p);
  return (
    <nav className="pagination" aria-label="Pagination">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page">‹</button>
      {from > 1 && <button type="button" onClick={() => onChange(1)}>1</button>}
      {from > 2 && <span aria-hidden="true">…</span>}
      {pages.map((p) => (
        <button type="button" key={p} onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined}>{p}</button>
      ))}
      {to < totalPages - 1 && <span aria-hidden="true">…</span>}
      {to < totalPages && <button type="button" onClick={() => onChange(totalPages)}>{totalPages}</button>}
      <button type="button" onClick={() => onChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">›</button>
    </nav>
  );
}
