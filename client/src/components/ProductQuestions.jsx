import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiTrash2 } from 'react-icons/fi';
import api, { errorMessage } from '../utils/api';
import { formatDate } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

// Customer questions about a product, answered by the store.
export default function ProductQuestions({ productId, slug }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const [questions, setQuestions] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setQuestions(null);
    api.get(`/products/${productId}/questions`).then((r) => setQuestions(r.data.questions)).catch(() => setQuestions([]));
  }, [productId, user?.id]);

  const ask = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (q.length < 5) return setError('Please write at least 5 characters.');
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post(`/products/${productId}/questions`, { question: q });
      setQuestions((list) => [data.question, ...(list || [])]);
      setText('');
      notify('Question posted. We’ll answer it soon.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (q) => {
    try {
      await api.delete(`/questions/${q._id}`);
      setQuestions((list) => list.filter((x) => x._id !== q._id));
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  return (
    <section id="questions" className="section" aria-labelledby="qa-title">
      <h2 id="qa-title">Questions & answers</h2>
      <div className="card">
        {questions === null && <p className="muted mb-0">Loading questions…</p>}
        {questions?.length === 0 && <p className="muted mb-0">No questions yet. Ask the first one!</p>}
        {questions?.map((q) => (
          <article className="qa" key={q._id}>
            <div className="row between">
              <p className="mb-0"><strong>Q:</strong> {q.question}</p>
              {user && (user.id === q.user || user.role === 'admin') && (
                <button type="button" className="icon-btn danger" aria-label={`Delete question: ${q.question}`} onClick={() => remove(q)}><FiTrash2 /></button>
              )}
            </div>
            {q.answer
              ? <p className="mb-0 mt-1"><strong>A:</strong> {q.answer}</p>
              : <p className="mb-0 mt-1 muted"><em>Awaiting answer from LuxeSphere</em></p>}
            <p className="muted mb-0" style={{ fontSize: 12 }}>Asked by {q.name} · {formatDate(q.createdAt)}</p>
          </article>
        ))}
      </div>
      {user ? (
        <form onSubmit={ask} className="card mt-2" noValidate>
          <div className="field">
            <label htmlFor="qa-text">Your question</label>
            <textarea id="qa-text" className="textarea" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="e.g. Does it come with a warranty?" />
          </div>
          {error && <div className="error-text" role="alert">{error}</div>}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Posting…' : 'Post question'}</button>
        </form>
      ) : (
        <p className="mt-2"><Link to="/login" state={{ from: `/product/${slug}` }}>Sign in</Link> to ask a question.</p>
      )}
    </section>
  );
}
