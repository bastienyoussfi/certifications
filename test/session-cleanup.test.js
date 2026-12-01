import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { openStore } from '../app/store.js';

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'session-cleanup-'));
  const file = join(directory, 'learning.sqlite');
  let store = openStore(file);
  const db = new DatabaseSync(file);
  t.after(() => {
    store.close();
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  return {
    db, get store() { return store; },
    restart() { store.close(); store = openStore(file); },
  };
}

test('upgrading cleans expired sessions and preserves active guests, accounts and their saved work', t => {
  const f = fixture(t);
  const { db, store } = f;
  // Start with the pre-upgrade schema and an orphan left by the old logout path.
  db.exec(`DROP TRIGGER remove_guest_after_last_session; DROP TABLE session_cleanup;
    DROP INDEX session_expiry; DROP INDEX auth_limit_expiry;`);
  const orphanCookie = store.guest();
  const orphan = store.getSession(orphanCookie).id;
  store.logout(orphanCookie);

  const activeCookie = store.guest();
  const active = store.getSession(activeCookie).id;
  store.complete(active, 'course', 'lesson');
  const quiz = store.start(active, { id: 'course' }, 'quiz', {
    id: 'quiz', title: 'Practice', questions: [{ o: ['A', 'B'], a: 0 }],
  });
  store.attempt(quiz, active, { index: 0, answer: 1, goto: 0 });
  db.prepare("INSERT INTO sessions VALUES ('old-device', ?, 0)").run(active);

  const expiredCookie = store.guest();
  const expired = store.getSession(expiredCookie).id;
  store.complete(expired, 'course', 'lesson');
  const newCookie = store.guest();
  const account = store.getSession(newCookie).id;
  const accountCookie = store.register(account, 'learner@example.test', 'stored-hash', newCookie);
  store.complete(account, 'course', 'lesson');
  db.prepare('UPDATE sessions SET expires=0 WHERE learner IN (?, ?)').run(expired, account);
  db.prepare('INSERT INTO auth_limits VALUES (?,1,0),(?,1,?)').run('expired', 'active', Date.now() + 60000);

  f.restart();
  f.store.cleanup();
  assert.equal(f.store.getSession(activeCookie).id, active);
  assert.equal(f.store.getSession(expiredCookie), undefined);
  assert.equal(f.store.getSession(accountCookie), undefined);
  assert.equal(f.store.findAccount('learner@example.test').id, account);
  assert.equal(f.store.attempt(quiz, active).answers[0], 1);
  for (const id of [active, account]) assert.equal(f.store.progress(id).completions[0].module, 'lesson');
  assert.equal(db.prepare('SELECT count(*) AS n FROM learners WHERE id IN (?, ?)').get(orphan, expired).n, 0);
  assert.equal(f.store.progress(expired).completions.length, 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n, 1);
  assert.deepEqual(db.prepare('SELECT key FROM auth_limits').all().map(row => row.key), ['active']);
});

test('a restart keeps the committed schedule and a failed cleanup can retry immediately', t => {
  const f = fixture(t);
  const { db } = f;
  const now = Date.now();
  t.mock.timers.enable({ apis: ['Date'], now });
  f.store.cleanup();
  const cookie = f.store.guest();
  const guest = f.store.getSession(cookie).id;
  db.prepare('UPDATE sessions SET expires=? WHERE learner=?').run(now + 1000, guest);
  const scheduled = db.prepare('SELECT next_run FROM session_cleanup WHERE id=1').get().next_run;
  t.mock.timers.setTime(now + 2000);
  f.restart();
  f.store.cleanup();
  assert.equal(f.store.getSession(cookie), undefined);
  const count = () => db.prepare('SELECT count(*) AS n FROM sessions WHERE learner=?').get(guest).n;
  assert.equal(count(), 1);

  t.mock.timers.setTime(scheduled);
  db.exec("CREATE TRIGGER fail_cleanup BEFORE UPDATE ON session_cleanup BEGIN SELECT RAISE(ABORT,'retry'); END;");
  assert.throws(() => f.store.cleanup(), /retry/);
  assert.equal(count(), 1);
  db.exec('DROP TRIGGER fail_cleanup');
  f.store.cleanup();
  assert.equal(count(), 0);
  assert.ok(db.prepare('SELECT next_run FROM session_cleanup WHERE id=1').get().next_run > scheduled);
});

test('a backlog drains in bounded batches across restarts', t => {
  const f = fixture(t);
  const { db } = f;
  const now = Date.now();
  t.mock.timers.enable({ apis: ['Date'], now });
  const cookie = f.store.guest();
  const guest = f.store.getSession(cookie).id;
  db.prepare(`WITH RECURSIVE seq(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM seq WHERE n<250)
    INSERT INTO sessions SELECT 'expired-'||n, ?, 0 FROM seq`).run(guest);
  f.store.cleanup();
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions WHERE expires=0').get().n, 50);
  t.mock.timers.setTime(now + 60000);
  f.restart();
  f.store.cleanup();
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions WHERE expires=0').get().n, 0);
  assert.equal(f.store.getSession(cookie).id, guest);
});
