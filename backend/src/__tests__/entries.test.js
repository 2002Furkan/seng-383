process.env.DB_FILE = ':memory:';
process.env.JWT_SECRET = 'entries-test-secret';

const request = require('supertest');
const app = require('../app');
const db = require('../db');
const { seed, dayOfThisWeek } = require('../seed');

describe('Entries API (TRI-37)', () => {
  let parentToken;
  let linkedSpecialistToken;
  let childToken;
  let unlinkedSpecialistToken;
  let childId;

  async function login(email, password) {
    const response = await request(app).post('/api/auth/login').send({ email, password });
    expect(response.status).toBe(200);
    expect(response.body.token).toBeTruthy();
    return response.body.token;
  }

  function auth(token) {
    return { Authorization: `Bearer ${token}` };
  }

  async function createAsSpecialist(text = 'İlk gözlem notu') {
    return request(app)
      .post(`/api/children/${childId}/entries`)
      .set(auth(linkedSpecialistToken))
      .send({ entryDate: dayOfThisWeek(2), text });
  }

  beforeAll(async () => {
    seed();
    parentToken = await login('parent@example.com', 'Parent123!');
    linkedSpecialistToken = await login('specialist@example.com', 'Specialist123!');
    childToken = await login('child@example.com', 'Child123!');
    unlinkedSpecialistToken = await login('teacher@example.com', 'Teacher123!');
    childId = db.prepare(
      "SELECT id FROM CHILD WHERE user_id = (SELECT id FROM USER WHERE email = 'child@example.com')"
    ).get().id;
  });

  beforeEach(() => db.prepare('DELETE FROM ENTRY').run());

  test('seed inserts three current-week demo entries without duplicating them', () => {
    seed();
    const count = () => db.prepare(
      'SELECT COUNT(*) AS count FROM ENTRY WHERE child_id = ? AND entry_date BETWEEN ? AND ?'
    ).get(childId, dayOfThisWeek(0), dayOfThisWeek(6)).count;

    expect(count()).toBe(3);
    seed();
    expect(count()).toBe(3);
  });
  test('linked specialist can create and list entries', async () => {
    const created = await createAsSpecialist('Yönergeleri takip etti.');
    expect(created.status).toBe(201);
    expect(created.body.entry).toMatchObject({
      childId,
      text: 'Yönergeleri takip etti.',
      edited: false,
    });

    const listed = await request(app)
      .get(`/api/children/${childId}/entries`)
      .set(auth(linkedSpecialistToken));
    expect(listed.status).toBe(200);
    expect(listed.body.entries).toHaveLength(1);
  });

  test('parent can read entries but cannot create or edit', async () => {
    const created = await createAsSpecialist();
    const entryId = created.body.entry.id;

    const listed = await request(app)
      .get(`/api/children/${childId}/entries`)
      .set(auth(parentToken));
    expect(listed.status).toBe(200);
    expect(listed.body.entries).toHaveLength(1);

    const create = await request(app)
      .post(`/api/children/${childId}/entries`)
      .set(auth(parentToken))
      .send({ entryDate: dayOfThisWeek(2), text: 'Veli notu' });
    expect(create.status).toBe(403);

    const edit = await request(app)
      .put(`/api/children/${childId}/entries/${entryId}`)
      .set(auth(parentToken))
      .send({ entryDate: dayOfThisWeek(3), text: 'Veli düzenlemesi' });
    expect(edit.status).toBe(403);
  });

  test('editing by a linked specialist sets edited=true', async () => {
    const created = await createAsSpecialist();
    const updated = await request(app)
      .put(`/api/children/${childId}/entries/${created.body.entry.id}`)
      .set(auth(linkedSpecialistToken))
      .send({ entryDate: dayOfThisWeek(3), text: 'Güncellenmiş gözlem' });

    expect(updated.status).toBe(200);
    expect(updated.body.entry).toMatchObject({
      text: 'Güncellenmiş gözlem',
      entryDate: dayOfThisWeek(3),
      edited: true,
    });
  });

  test('child receives 403 for GET, POST and PUT', async () => {
    const created = await createAsSpecialist();
    const entryId = created.body.entry.id;

    const get = await request(app)
      .get(`/api/children/${childId}/entries`)
      .set(auth(childToken));
    const post = await request(app)
      .post(`/api/children/${childId}/entries`)
      .set(auth(childToken))
      .send({ entryDate: dayOfThisWeek(2), text: 'Çocuk notu' });
    const put = await request(app)
      .put(`/api/children/${childId}/entries/${entryId}`)
      .set(auth(childToken))
      .send({ entryDate: dayOfThisWeek(3), text: 'Çocuk düzenlemesi' });

    expect(get.status).toBe(403);
    expect(post.status).toBe(403);
    expect(put.status).toBe(403);
  });

  test('unlinked specialist receives 403 for GET, POST and PUT', async () => {
    const created = await createAsSpecialist();
    const entryId = created.body.entry.id;

    const get = await request(app)
      .get(`/api/children/${childId}/entries`)
      .set(auth(unlinkedSpecialistToken));
    const post = await request(app)
      .post(`/api/children/${childId}/entries`)
      .set(auth(unlinkedSpecialistToken))
      .send({ entryDate: dayOfThisWeek(2), text: 'Yetkisiz not' });
    const put = await request(app)
      .put(`/api/children/${childId}/entries/${entryId}`)
      .set(auth(unlinkedSpecialistToken))
      .send({ entryDate: dayOfThisWeek(3), text: 'Yetkisiz düzenleme' });

    expect(get.status).toBe(403);
    expect(post.status).toBe(403);
    expect(put.status).toBe(403);
  });

  test('requests without a token receive 401', async () => {
    const response = await request(app).get(`/api/children/${childId}/entries`);
    expect(response.status).toBe(401);
  });

  test('rejects invalid dates, blank text and oversized text', async () => {
    const invalidDate = await request(app)
      .post(`/api/children/${childId}/entries`)
      .set(auth(linkedSpecialistToken))
      .send({ entryDate: '2026-02-30', text: 'Not' });
    const blankText = await request(app)
      .post(`/api/children/${childId}/entries`)
      .set(auth(linkedSpecialistToken))
      .send({ entryDate: dayOfThisWeek(2), text: '   ' });
    const longText = await request(app)
      .post(`/api/children/${childId}/entries`)
      .set(auth(linkedSpecialistToken))
      .send({ entryDate: dayOfThisWeek(2), text: 'x'.repeat(5001) });

    expect(invalidDate.status).toBe(400);
    expect(blankText.status).toBe(400);
    expect(longText.status).toBe(400);
  });

  test('returns 404 when an entry does not belong to the requested child', async () => {
    const response = await request(app)
      .put(`/api/children/${childId}/entries/999999`)
      .set(auth(linkedSpecialistToken))
      .send({ entryDate: dayOfThisWeek(3), text: 'Not' });
    expect(response.status).toBe(404);
  });
});
