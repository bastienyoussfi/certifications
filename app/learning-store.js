import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const hashPassword = promisify(scrypt);
const token = () => randomBytes(32).toString('hex');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const month = 30 * 24 * 60 * 60 * 1000;
const cleanupInterval = 60 * 60 * 1000;
const cleanupBatchSize = 200;
const backlogInterval = 60 * 1000;

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function encodePassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await hashPassword(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return salt + '.' + key.toString('hex');
}

export async function passwordMatches(password, encoded) {
  const [salt, expected] = (encoded || '0'.repeat(32) + '.' + '0'.repeat(128)).split('.');
  const actual = await encodePassword(password, salt);
  return (
    timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(actual.split('.')[1], 'hex')) &&
    Boolean(encoded)
  );
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function correctAnswer(key, answer) {
  if (!Array.isArray(key)) return key === answer;
  return Array.isArray(answer) && key.length === answer.length && key.every(i => answer.includes(i));
}

export function scoring(questions, answers) {
  const domains = {};
  let correct = 0;
  let total = 0;
  questions.forEach((q, i) => {
    if (q.unscored) return;
    total++;
    const row = (domains[q.domain] ??= { correct: 0, total: 0 });
    row.total++;
    if (correctAnswer(q.a, answers[i])) {
      row.correct++;
      correct++;
    }
  });
  return { correct, total, domains };
}

export const schema = `
CREATE TABLE IF NOT EXISTS learners (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE, password TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  key TEXT PRIMARY KEY, learner INTEGER NOT NULL REFERENCES learners ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_learner ON sessions(learner);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS completions (
  learner INTEGER REFERENCES learners ON DELETE CASCADE, course TEXT, module TEXT, PRIMARY KEY(learner,course,module)
);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY, learner INTEGER NOT NULL REFERENCES learners ON DELETE CASCADE,
  course TEXT NOT NULL, kind TEXT NOT NULL, activity TEXT NOT NULL, title TEXT NOT NULL,
  questions TEXT NOT NULL, answers TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
  started INTEGER NOT NULL, deadline INTEGER, finished INTEGER, correct INTEGER, total INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attempt_owner ON attempts(learner,course,kind,activity,started);
CREATE TABLE IF NOT EXISTS auth_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS auth_limit_expiry ON auth_limits(expires);
CREATE TABLE IF NOT EXISTS session_cleanup (id INTEGER PRIMARY KEY CHECK(id=1), next_run INTEGER NOT NULL);
CREATE TRIGGER IF NOT EXISTS remove_guest_after_last_session AFTER DELETE ON sessions
BEGIN
  DELETE FROM learners WHERE id=OLD.learner AND email IS NULL
    AND NOT EXISTS (SELECT 1 FROM sessions WHERE learner=OLD.learner);
END;
`;

export function createLearningStore({ run, one, all, transaction }) {
  function issue(learner) {
    const secret = token();
    run('INSERT INTO sessions VALUES (?,?,?)', digest(secret), learner, Date.now() + month);
    return secret;
  }
  function getSession(secret) {
    if (!/^[a-f0-9]{64}$/.test(secret ?? '')) return null;
    const account = one(
      'SELECT l.id, l.email FROM sessions s JOIN learners l ON s.learner=l.id WHERE s.key=? AND expires>?',
      digest(secret),
      Date.now(),
    );
    return (
      account && { ...account, csrf: createHmac('sha256', secret).update('form').digest('hex') }
    );
  }
  function readAttempt(id, learner) {
    const row = one('SELECT * FROM attempts WHERE id=? AND learner=?', id, learner);
    if (!row) throw new Problem(404, 'This attempt could not be found.');
    return { ...row, questions: JSON.parse(row.questions), answers: JSON.parse(row.answers) };
  }
  function finish(attempt, now) {
    attempt.finished = now;
    attempt.correct = scoring(attempt.questions, attempt.answers).correct;
    run('UPDATE attempts SET finished=?, correct=? WHERE id=?', now, attempt.correct, attempt.id);
  }
  function expire(learner, now) {
    for (const { id } of all(
      'SELECT id FROM attempts WHERE learner=? AND finished IS NULL AND deadline<=?',
      learner,
      now,
    )) {
      const attempt = readAttempt(id, learner);
      finish(attempt, attempt.deadline);
    }
  }
  let nextCleanup = 0;
  return {
    cleanup() {
      const now = Date.now();
      if (now < nextCleanup) return;
      nextCleanup = transaction(() => {
        const schedule = one('SELECT next_run FROM session_cleanup WHERE id=1');
        if (schedule && now < schedule.next_run) return schedule.next_run;
        if (!schedule) {
          // Reconcile guests orphaned before the session-deletion trigger was installed.
          run(`DELETE FROM learners WHERE email IS NULL
            AND NOT EXISTS (SELECT 1 FROM sessions WHERE learner=learners.id)`);
        }
        const sessions = all(`DELETE FROM sessions WHERE rowid IN
          (SELECT rowid FROM sessions WHERE expires<=? ORDER BY expires LIMIT ?) RETURNING 1`, now, cleanupBatchSize);
        const limits = all(`DELETE FROM auth_limits WHERE rowid IN
          (SELECT rowid FROM auth_limits WHERE expires<=? ORDER BY expires LIMIT ?) RETURNING 1`, now, cleanupBatchSize);
        const fullBatch = sessions.length === cleanupBatchSize || limits.length === cleanupBatchSize;
        const nextRun = now + (fullBatch ? backlogInterval : cleanupInterval);
        run(`INSERT INTO session_cleanup (id,next_run) VALUES (1,?)
          ON CONFLICT(id) DO UPDATE SET next_run=excluded.next_run`, nextRun);
        return nextRun;
      });
    },
    guest: () =>
      transaction(() => issue(one('INSERT INTO learners DEFAULT VALUES RETURNING id').id)),
    getSession,
    findAccount: (email) => one('SELECT id,password FROM learners WHERE email=?', email),
    register(guest, email, password, secret) {
      return transaction(() => {
        if (one('SELECT id FROM learners WHERE email=?', email))
          throw new Problem(409, 'An account already uses that email. Try signing in.');
        if (
          !one(
            'UPDATE learners SET email=?,password=? WHERE id=? AND email IS NULL RETURNING id',
            email,
            password,
            guest,
          )
        )
          throw new Problem(409, 'Please reload and sign in again.');
        run('DELETE FROM sessions WHERE key=?', digest(secret));
        return issue(guest);
      });
    },
    login(guest, account, secret) {
      return transaction(() => {
        const current = one('SELECT email FROM learners WHERE id=?', guest);
        if (!current || current.email !== null)
          throw new Problem(409, 'Please reload and sign in again.');
        run(
          'INSERT OR IGNORE INTO completions SELECT ?,course,module FROM completions WHERE learner=?',
          account,
          guest,
        );
        run('UPDATE attempts SET learner=? WHERE learner=?', account, guest);
        run('DELETE FROM sessions WHERE key=?', digest(secret));
        run('DELETE FROM learners WHERE id=?', guest);
        return issue(account);
      });
    },
    logout: (secret) => run('DELETE FROM sessions WHERE key=?', digest(secret)),
    limit(key) {
      const now = Date.now();
      const row = one(
        `INSERT INTO auth_limits VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET
        count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,
        expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count`,
        digest(key),
        now + 15 * 60 * 1000,
        now,
        now,
      );
      if (row.count > 30) throw new Problem(429, 'Too many attempts. Try again in 15 minutes.');
    },
    complete(learner, course, mod, onFirst) {
      const insert = () => run('INSERT OR IGNORE INTO completions VALUES (?,?,?)', learner, course, mod);
      if (!onFirst) { insert(); return; }
      const first = transaction(() => {
        const previous = one('SELECT 1 FROM completions WHERE learner=? AND course=? LIMIT 1', learner, course);
        insert();
        return !previous;
      });
      if (first) onFirst();
    },
    progress(learner) {
      return transaction(() => {
        expire(learner, Date.now());
        const completions = all('SELECT course,module FROM completions WHERE learner=?', learner);
        const attempts = all(
          `SELECT id,course,kind,activity,title,started,deadline,finished,correct,total
          FROM attempts WHERE learner=? ORDER BY started DESC, rowid DESC`,
          learner,
        );
        return { completions, attempts };
      });
    },
    start(learner, course, kind, entry, onCreate) {
      let created = false;
      const attemptId = transaction(() => {
        const now = Date.now();
        expire(learner, now);
        const ongoing = one(
          'SELECT id FROM attempts WHERE learner=? AND course=? AND kind=? AND activity=? AND finished IS NULL ORDER BY started DESC LIMIT 1',
          learner,
          course.id,
          kind,
          entry.id,
        );
        if (ongoing) return ongoing.id;
        const questions = entry.questions.map((item) => {
          const options = shuffle(item.o);
          const remap = index => options.indexOf(item.o[index]);
          return {
            ...item,
            o: options,
            a: Array.isArray(item.a) ? item.a.map(remap).sort((a, b) => a - b) : remap(item.a),
            domain: item.domain ?? entry.domain,
          };
        });
        const id = randomBytes(16).toString('hex');
        run(
          `INSERT INTO attempts(id,learner,course,kind,activity,title,questions,answers,started,deadline,total)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
          id,
          learner,
          course.id,
          kind,
          entry.id,
          entry.title,
          JSON.stringify(questions),
          JSON.stringify(questions.map(() => null)),
          now,
          kind === 'exam' ? now + entry.minutes * 60000 : null,
          questions.filter(question => !question.unscored).length,
        );
        created = true;
        return id;
      });
      if (created) onCreate?.();
      return attemptId;
    },
    attempt(id, learner, change) {
      return transaction(() => {
        const attempt = readAttempt(id, learner);
        if (attempt.finished) return attempt;
        const now = Date.now();
        if (attempt.deadline && attempt.deadline <= now) {
          finish(attempt, attempt.deadline);
          return attempt;
        }
        if (!change) return attempt;
        const { index, answer, goto, submit } = change;
        const question = attempt.questions[index];
        if (
          !Number.isInteger(index) ||
          !question ||
          !Number.isInteger(goto) ||
          !attempt.questions[goto]
        )
          throw new Problem(400, 'Invalid question.');
        if (answer !== null) {
          const indices = [answer].flat();
          if (Array.isArray(answer) !== Array.isArray(question.a) ||
              new Set(indices).size !== indices.length ||
              indices.some(i => !Number.isInteger(i) || i < 0 || i >= question.o.length))
            throw new Problem(400, 'Choose a valid answer.');
          if (attempt.kind === 'quiz' && Array.isArray(answer) && answer.length !== question.a.length)
            throw new Problem(400, 'Select ' + question.a.length + ' answers before checking.');
        }
        if (change.saveOnly && attempt.kind !== 'exam')
          throw new Problem(400, 'Use Check answer to save a quiz response.');
        if (attempt.kind === 'quiz' && answer !== null && attempt.answers[index] !== null)
          throw new Problem(409, 'This answer has already been checked. Reload to continue.');
        if (answer !== null) attempt.answers[index] = Array.isArray(answer) && !answer.length ? null : answer;
        if (submit && attempt.kind === 'quiz' && attempt.answers.includes(null))
          throw new Problem(400, 'Answer each question before finishing the quiz.');
        const position = change.saveOnly ? attempt.position : goto;
        run(
          'UPDATE attempts SET answers=?,position=? WHERE id=?',
          JSON.stringify(attempt.answers),
          position,
          id,
        );
        attempt.position = position;
        if (submit) finish(attempt, now);
        return attempt;
      });
    },
  };
}
