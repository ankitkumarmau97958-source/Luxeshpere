const STEPS = ['pending', 'processing', 'shipped', 'delivered'];
const LABEL = { pending: 'Placed', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered' };

export default function OrderTimeline({ status }) {
  if (status === 'cancelled') return <p className="badge badge-cancelled">This order was cancelled</p>;
  if (status === 'returned') return <p className="badge badge-returned">This order was returned</p>;
  const reached = STEPS.indexOf(status);
  return (
    <ol className="timeline" aria-label="Order progress" style={{ listStyle: 'none', padding: 0 }}>
      {STEPS.map((s, i) => (
        <li key={s} className={`step ${i <= reached ? 'done' : ''}`} aria-current={i === reached ? 'step' : undefined}>
          {LABEL[s]}
        </li>
      ))}
    </ol>
  );
}
