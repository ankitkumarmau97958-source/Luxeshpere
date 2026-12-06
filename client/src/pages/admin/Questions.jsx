import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiTrash2 } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { formatDate } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/Spinner';

function AnswerForm({ q, onSaved }) {
  const [answer, setAnswer] = useState(q.answer || '');
  const [busy, setBusy] = useState(false);
  const { notify } = useToast();
  const submit = async (e) => {
    e.preventDefault();
    if (!answer.trim()) return notify('Write an answer first', 'error');
    setBusy(true);
    try {
      await api.put(`/questions/${q._id}/answer`, { answer: answer.trim() });
      notify('Answer posted');
      onSaved();
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="mt-1">
      <label htmlFor={`ans-${q._id}`} className="sr-only">Answer to: {q.question}</label>
      <textarea id={`ans-${q._id}`} className="textarea" rows={2} value={answer} maxLength={2000} onChange={(e) => setAnswer(e.target.value)} placeholder="Write the answer customers will see…" />
      <button className="btn btn-primary btn-sm mt-1" disabled={busy}>{busy ? 'Saving…' : q.answer ? 'Update answer' : 'Post answer'}</button>
    </form>
  );
}

export default function Questions() {
  const { notify } = useToast();
  const [status, setStatus] = useState('unanswered');
  const [list, setList] = useState(null);

  const load = () => {
    api.get(`/questions?status=${status}`).then((r) => setList(r.data.questions)).catch((e) => notify(errorMessage(e), 'error'));
  };
  useEffect(() => { document.title = 'Questions | LuxeSphere Admin'; }, []);
  useEffect(() => { setList(null); load(); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (q) => {
    if (!window.confirm('Delete this question?')) return;
    try { await api.delete(`/questions/${q._id}`); notify('Question deleted'); load(); } catch (e) { notify(errorMessage(e), 'error'); }
  };

  return (
    <>
      <div className="page-title">
        <h1>Customer questions</h1>
        <div className="row" role="group" aria-label="Filter questions">
          {['unanswered', 'answered'].map((s) => (
            <button key={s} type="button" className={`btn btn-sm ${status === s ? 'btn-primary' : 'btn-outline'}`} aria-pressed={status === s} onClick={() => setStatus(s)} style={{ textTransform: 'capitalize' }}>{s}</button>
          ))}
        </div>
      </div>
      {!list ? <Spinner /> : list.length === 0 ? (
        <div className="card muted">{status === 'unanswered' ? 'All caught up — no questions waiting for an answer.' : 'No answered questions yet.'}</div>
      ) : list.map((q) => (
        <div className="card" key={q._id}>
          <div className="row between">
            <div>
              {q.product ? <Link to={`/product/${q.product.slug}`}>{q.product.name}</Link> : <span className="muted">Deleted product</span>}
              <div className="muted" style={{ fontSize: 12 }}>{q.name} · {formatDate(q.createdAt, true)}</div>
            </div>
            <button type="button" className="icon-btn danger" aria-label={`Delete question: ${q.question}`} onClick={() => remove(q)}><FiTrash2 /></button>
          </div>
          <p className="mt-1 mb-0"><strong>Q:</strong> {q.question}</p>
          <AnswerForm key={q.answer} q={q} onSaved={load} />
        </div>
      ))}
    </>
  );
}
