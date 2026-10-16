import http from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(process.env.LIBRARY_DB_PATH || 'library.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS books (id INTEGER PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL, category TEXT NOT NULL, isbn TEXT, available INTEGER NOT NULL DEFAULT 1, total INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS members (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS loans (id INTEGER PRIMARY KEY, book_id INTEGER NOT NULL, member_id INTEGER NOT NULL, issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, due_date TEXT NOT NULL, returned_at TEXT, FOREIGN KEY(book_id) REFERENCES books(id), FOREIGN KEY(member_id) REFERENCES members(id));
  CREATE TABLE IF NOT EXISTS student_accounts (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT NOT NULL, course TEXT NOT NULL, year TEXT NOT NULL, joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS student_loans (id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL, book_id INTEGER NOT NULL, book_title TEXT NOT NULL, book_author TEXT NOT NULL, issued_at TEXT NOT NULL, due_date TEXT NOT NULL, returned_at TEXT, FOREIGN KEY(student_id) REFERENCES student_accounts(id));
`);

const adminName = (process.env.LIBRARY_ADMIN_NAME || 'Anmol').trim();
const adminUsername = process.env.LIBRARY_ADMIN_USERNAME?.trim();
const adminPassword = process.env.LIBRARY_ADMIN_PASSWORD;
if (!adminUsername || !adminPassword) {
  throw new Error('Set LIBRARY_ADMIN_USERNAME and LIBRARY_ADMIN_PASSWORD in .env before starting the server.');
}
const hashPassword = (password, salt = randomBytes(16).toString('hex')) => ({
  salt,
  hash: scryptSync(password, salt, 64).toString('hex')
});
const adminPasswordHash = hashPassword(adminPassword);
const verifyPassword = (password, storedHash) => {
  const [salt, hash] = storedHash.split(':');
  if (!salt || !hash) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

if (db.prepare('SELECT COUNT(*) AS count FROM books').get().count === 0) {
  const addBook = db.prepare('INSERT INTO books (title, author, category, isbn, available, total) VALUES (?, ?, ?, ?, ?, ?)');
  [['The Midnight Library', 'Matt Haig', 'Fiction', '978-0525559498', 4, 4], ['Atomic Habits', 'James Clear', 'Self-help', '978-0735211292', 3, 3], ['Klara and the Sun', 'Kazuo Ishiguro', 'Fiction', '978-0571364909', 2, 2], ['Clean Code', 'Robert C. Martin', 'Technology', '978-0132350884', 1, 2]].forEach(book => addBook.run(...book));
  const addMember = db.prepare('INSERT INTO members (name, email) VALUES (?, ?)');
  [['Anmol Mehta', 'anmol@example.com'], ['Priya Sharma', 'priya@example.com'], ['Rahul Verma', 'rahul@example.com']].forEach(member => addMember.run(...member));
}

const send = (res, status, data) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(data));
};
const readBody = request => new Promise((resolve, reject) => {
  let body = ''; request.on('data', part => body += part); request.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Invalid JSON')); } });
});

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost:3001');
  try {
    if (request.method === 'POST' && url.pathname === '/api/auth/register') {
      const { name, email, password, course, year } = await readBody(request);
      if (![name, email, password, course, year].every(value => typeof value === 'string' && value.trim())) {
        return send(response, 400, { error: 'Name, email, password, course, and year are required.' });
      }
      const normalizedEmail = email.trim().toLowerCase();
      if (name.trim().length > 120 || normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || password.length < 8 || password.length > 128 || course.trim().length > 120 || year.trim().length > 40) {
        return send(response, 400, { error: 'Enter a valid email and a password between 8 and 128 characters.' });
      }
      if (db.prepare('SELECT id FROM student_accounts WHERE email = ?').get(normalizedEmail)) {
        return send(response, 409, { error: 'An account with this email already exists.' });
      }
      const { salt, hash } = hashPassword(password);
      const result = db.prepare('INSERT INTO student_accounts (name, email, password_hash, course, year) VALUES (?, ?, ?, ?, ?)').run(name.trim(), normalizedEmail, `${salt}:${hash}`, course.trim(), year.trim());
      const student = db.prepare('SELECT id, name, email, course, year FROM student_accounts WHERE id = ?').get(result.lastInsertRowid);
      return send(response, 201, { user: { ...student, id: `NB-${String(student.id).padStart(4, '0')}` } });
    }
    if (request.method === 'POST' && url.pathname === '/api/auth/login') {
      const { email, password, role } = await readBody(request);
      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        return send(response, 400, { error: 'Email and password are required.' });
      }
      const normalizedEmail = email.trim().toLowerCase();
      if (role === 'admin') {
        const { salt, hash } = adminPasswordHash;
        if (normalizedEmail !== adminUsername || !verifyPassword(password, `${salt}:${hash}`)) {
          return send(response, 401, { error: 'Username or password is incorrect.' });
        }
        return send(response, 200, { user: { name: adminName, email: adminUsername } });
      }
      if (role !== 'user') return send(response, 400, { error: 'Choose a valid account type.' });
      const student = db.prepare('SELECT id, name, email, password_hash, course, year FROM student_accounts WHERE email = ?').get(normalizedEmail);
      if (!student || !verifyPassword(password, student.password_hash)) {
        return send(response, 401, { error: 'Email or password is incorrect.' });
      }
      return send(response, 200, { user: { id: `NB-${String(student.id).padStart(4, '0')}`, name: student.name, email: student.email, course: student.course, year: student.year } });
    }
    if (request.method === 'GET' && url.pathname === '/api/admin/student-loans') {
      const students = db.prepare('SELECT id, name, email, course, year, joined_at FROM student_accounts ORDER BY name').all();
      const loans = db.prepare(`SELECT student_loans.id, student_accounts.name AS student_name, student_accounts.email AS student_email, student_accounts.course, student_loans.book_title, student_loans.book_author, student_loans.issued_at, student_loans.due_date FROM student_loans JOIN student_accounts ON student_accounts.id = student_loans.student_id WHERE student_loans.returned_at IS NULL ORDER BY student_loans.issued_at DESC`).all();
      return send(response, 200, { students, loans });
    }
    if (request.method === 'POST' && url.pathname === '/api/student-loans') {
      const { email, bookId, bookTitle, bookAuthor, issuedAt, dueDate } = await readBody(request);
      if (typeof email !== 'string' || !email.trim() || !Number.isInteger(Number(bookId)) || !Number(bookId) || typeof bookTitle !== 'string' || !bookTitle.trim() || typeof bookAuthor !== 'string' || !bookAuthor.trim() || !Number.isFinite(Date.parse(issuedAt)) || !Number.isFinite(Date.parse(dueDate)) || Date.parse(dueDate) <= Date.parse(issuedAt)) {
        return send(response, 400, { error: 'A valid student, book, issue date, and future due date are required.' });
      }
      const student = db.prepare('SELECT id FROM student_accounts WHERE email = ?').get(email.trim().toLowerCase());
      if (!student) return send(response, 404, { error: 'Student account not found.' });
      const result = db.prepare('INSERT INTO student_loans (student_id, book_id, book_title, book_author, issued_at, due_date) VALUES (?, ?, ?, ?, ?, ?)').run(student.id, Number(bookId), bookTitle.trim(), bookAuthor.trim(), issuedAt, dueDate);
      return send(response, 201, { id: Number(result.lastInsertRowid) });
    }
    const studentLoanReturnMatch = url.pathname.match(/^\/api\/student-loans\/(\d+)\/return$/);
    if (request.method === 'PATCH' && studentLoanReturnMatch) {
      const result = db.prepare('UPDATE student_loans SET returned_at = CURRENT_TIMESTAMP WHERE id = ? AND returned_at IS NULL').run(studentLoanReturnMatch[1]);
      if (!result.changes) return send(response, 404, { error: 'Active student loan not found.' });
      return send(response, 200, { ok: true });
    }
    if (request.method === 'GET' && url.pathname === '/api/dashboard') {
      const stats = {
        titles: db.prepare('SELECT COUNT(*) AS count FROM books').get().count,
        copies: db.prepare('SELECT COALESCE(SUM(total), 0) AS count FROM books').get().count,
        members: db.prepare('SELECT COUNT(*) AS count FROM members').get().count,
        activeLoans: db.prepare('SELECT COUNT(*) AS count FROM loans WHERE returned_at IS NULL').get().count
      };
      return send(response, 200, { stats, recentLoans: db.prepare(`SELECT loans.*, books.title AS book_title, members.name AS member_name FROM loans JOIN books ON books.id = loans.book_id JOIN members ON members.id = loans.member_id WHERE returned_at IS NULL ORDER BY loans.issued_at DESC LIMIT 6`).all() });
    }
    if (request.method === 'GET' && url.pathname === '/api/books') {
      const term = `%${url.searchParams.get('search') || ''}%`;
      return send(response, 200, db.prepare('SELECT * FROM books WHERE title LIKE ? OR author LIKE ? OR category LIKE ? ORDER BY title').all(term, term, term));
    }
    if (request.method === 'POST' && url.pathname === '/api/books') {
      const { title, author, category, isbn = '', total = 1 } = await readBody(request);
      if (!title || !author || !category) return send(response, 400, { error: 'Title, author, and category are required.' });
      const result = db.prepare('INSERT INTO books (title, author, category, isbn, available, total) VALUES (?, ?, ?, ?, ?, ?)').run(title.trim(), author.trim(), category.trim(), isbn.trim(), Number(total), Number(total));
      return send(response, 201, db.prepare('SELECT * FROM books WHERE id = ?').get(result.lastInsertRowid));
    }
    if (request.method === 'GET' && url.pathname === '/api/members') return send(response, 200, db.prepare('SELECT * FROM members ORDER BY name').all());
    if (request.method === 'POST' && url.pathname === '/api/members') {
      const { name, email } = await readBody(request); if (!name || !email) return send(response, 400, { error: 'Name and email are required.' });
      const result = db.prepare('INSERT INTO members (name, email) VALUES (?, ?)').run(name.trim(), email.trim()); return send(response, 201, db.prepare('SELECT * FROM members WHERE id = ?').get(result.lastInsertRowid));
    }
    if (request.method === 'POST' && url.pathname === '/api/loans') {
      const { bookId, memberId, dueDate } = await readBody(request); const book = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId);
      if (!book || book.available < 1) return send(response, 400, { error: 'This book is currently unavailable.' });
      const transaction = db.transaction(() => { const result = db.prepare('INSERT INTO loans (book_id, member_id, due_date) VALUES (?, ?, ?)').run(bookId, memberId, dueDate); db.prepare('UPDATE books SET available = available - 1 WHERE id = ?').run(bookId); return result.lastInsertRowid; });
      return send(response, 201, { id: transaction() });
    }
    const returnMatch = url.pathname.match(/^\/api\/loans\/(\d+)\/return$/);
    if (request.method === 'PATCH' && returnMatch) {
      const loan = db.prepare('SELECT * FROM loans WHERE id = ? AND returned_at IS NULL').get(returnMatch[1]); if (!loan) return send(response, 404, { error: 'Active loan not found.' });
      db.transaction(() => { db.prepare("UPDATE loans SET returned_at = CURRENT_TIMESTAMP WHERE id = ?").run(loan.id); db.prepare('UPDATE books SET available = available + 1 WHERE id = ?').run(loan.book_id); })(); return send(response, 200, { ok: true });
    }
    return send(response, 404, { error: 'Route not found.' });
  } catch (error) { return send(response, 500, { error: error.message }); }
});

const port = Number(process.env.LIBRARY_PORT || 3003);
server.listen(port, () => console.log(`Library API running at http://localhost:${port}`));
