const { setupDB, api, registerUser, createAdmin, auth, makeProduct } = require('./helpers');

setupDB();

describe('Feature 11: Product questions & answers', () => {
  it('lets a signed-in shopper ask a question (guests cannot)', async () => {
    const p = await makeProduct();
    expect((await api().post(`/api/products/${p._id}/questions`).send({ question: 'Is it waterproof?' })).status).toBe(401);
    const { token, user } = await registerUser();
    const res = await api().post(`/api/products/${p._id}/questions`).set(auth(token)).send({ question: '  Is it waterproof?  ' });
    expect(res.status).toBe(201);
    expect(res.body.question).toMatchObject({ question: 'Is it waterproof?', answer: '', name: user.name });
  });

  it('validates the question text and the product', async () => {
    const p = await makeProduct();
    const { token } = await registerUser();
    expect((await api().post(`/api/products/${p._id}/questions`).set(auth(token)).send({ question: 'Hi' })).status).toBe(400);
    expect((await api().post(`/api/products/${p._id}/questions`).set(auth(token)).send({ question: 'x'.repeat(501) })).status).toBe(400);
    expect((await api().post('/api/products/000000000000000000000000/questions').set(auth(token)).send({ question: 'Does it work?' })).status).toBe(404);
  });

  it('lists answered questions publicly; the asker also sees their own pending ones', async () => {
    const p = await makeProduct();
    const admin = await createAdmin();
    const asker = await registerUser();
    const other = await registerUser();
    const q1 = (await api().post(`/api/products/${p._id}/questions`).set(auth(asker.token)).send({ question: 'What is the warranty?' })).body.question;
    await api().post(`/api/products/${p._id}/questions`).set(auth(asker.token)).send({ question: 'Does it come with a charger?' });
    await api().put(`/api/questions/${q1._id}/answer`).set(auth(admin.token)).send({ answer: 'One year.' });

    const guest = await api().get(`/api/products/${p._id}/questions`);
    expect(guest.status).toBe(200);
    expect(guest.body.questions).toHaveLength(1);
    expect(guest.body.questions[0]).toMatchObject({ question: 'What is the warranty?', answer: 'One year.' });

    const mine = await api().get(`/api/products/${p._id}/questions`).set(auth(asker.token));
    expect(mine.body.questions).toHaveLength(2);
    const theirs = await api().get(`/api/products/${p._id}/questions`).set(auth(other.token));
    expect(theirs.body.questions).toHaveLength(1);
  });

  it('only admins can answer; admins list unanswered questions and can delete', async () => {
    const p = await makeProduct({ name: 'Watch' });
    const admin = await createAdmin();
    const user = await registerUser();
    const q = (await api().post(`/api/products/${p._id}/questions`).set(auth(user.token)).send({ question: 'Is the strap leather?' })).body.question;

    expect((await api().put(`/api/questions/${q._id}/answer`).set(auth(user.token)).send({ answer: 'Yes' })).status).toBe(403);
    expect((await api().put(`/api/questions/${q._id}/answer`).set(auth(admin.token)).send({ answer: '  ' })).status).toBe(400);

    const list = await api().get('/api/questions?status=unanswered').set(auth(admin.token));
    expect(list.status).toBe(200);
    expect(list.body.questions).toHaveLength(1);
    expect(list.body.questions[0].product).toMatchObject({ name: 'Watch' });
    expect((await api().get('/api/questions').set(auth(user.token))).status).toBe(403);

    const ans = await api().put(`/api/questions/${q._id}/answer`).set(auth(admin.token)).send({ answer: 'Yes, genuine leather.' });
    expect(ans.status).toBe(200);
    expect(ans.body.question.answeredAt).toBeTruthy();
    expect((await api().get('/api/questions?status=unanswered').set(auth(admin.token))).body.questions).toHaveLength(0);

    expect((await api().delete(`/api/questions/${q._id}`).set(auth(admin.token))).status).toBe(200);
    expect((await api().get(`/api/products/${p._id}/questions`)).body.questions).toHaveLength(0);
  });

  it('lets the asker delete their own question but not someone else\'s', async () => {
    const p = await makeProduct();
    const a = await registerUser();
    const b = await registerUser();
    const q = (await api().post(`/api/products/${p._id}/questions`).set(auth(a.token)).send({ question: 'Which colours exist?' })).body.question;
    expect((await api().delete(`/api/questions/${q._id}`).set(auth(b.token))).status).toBe(403);
    expect((await api().delete(`/api/questions/${q._id}`).set(auth(a.token))).status).toBe(200);
  });
});
