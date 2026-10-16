import { useEffect, useState } from 'react';
import { api } from './lib/api';
import Sidebar from './components/Sidebar';
import Modal, { Field } from './components/Modal';
import Dashboard from './pages/Dashboard';
import Books from './pages/Books';
import Members from './pages/Members';
import Issues from './pages/Issues';

export default function App() {
  const [page, setPage] = useState('Dashboard');
  const [dashboard, setDashboard] = useState(null);
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = async () => {
    try {
      const [nextDashboard, nextBooks, nextMembers] = await Promise.all([api('/dashboard'), api('/books'), api('/members')]);
      setDashboard(nextDashboard); setBooks(nextBooks); setMembers(nextMembers);
    } catch (error) { setNotice(error.message); }
  };
  useEffect(() => { loadData(); }, []);
  const notify = message => { setNotice(message); window.setTimeout(() => setNotice(''), 3200); };
  const saveForm = async (event, path) => {
    event.preventDefault();
    try { await api(path, { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); setModal(''); await loadData(); notify('Saved successfully.'); }
    catch (error) { notify(error.message); }
  };
  const issueBook = async event => {
    event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget));
    try { await api('/loans', { method: 'POST', body: JSON.stringify({ bookId: Number(values.bookId), memberId: Number(values.memberId), dueDate: values.dueDate }) }); setModal(''); await loadData(); notify('Book issued successfully.'); }
    catch (error) { notify(error.message); }
  };
  const returnBook = async id => { try { await api(`/loans/${id}/return`, { method: 'PATCH' }); await loadData(); notify('Book returned.'); } catch (error) { notify(error.message); } };
  const pages = { Dashboard: <Dashboard dashboard={dashboard} onIssue={() => setModal('issue')} onReturn={returnBook} />, Books: <Books books={books} search={search} setSearch={setSearch} onAdd={() => setModal('book')} />, Members: <Members members={members} onAdd={() => setModal('member')} />, 'Issue & Return': <Issues loans={dashboard?.recentLoans || []} onIssue={() => setModal('issue')} onReturn={returnBook} /> };

  return <div className="app"><Sidebar page={page} setPage={setPage} /><main><header><div><p>MONDAY, AUGUST 31</p><h1>{page === 'Dashboard' ? 'Good morning, Anmol.' : page}</h1></div><button className="bell">♢</button></header>{notice && <div className="notice" onClick={() => setNotice('')}>{notice}</div>}{pages[page]}</main>
    {modal === 'book' && <Modal title="Add a new book" close={() => setModal('')}><form onSubmit={event => saveForm(event, '/books')}><Field label="Book title" name="title" required /><Field label="Author" name="author" required /><Field label="Category" name="category" required /><Field label="ISBN" name="isbn" /><Field label="Number of copies" name="total" type="number" min="1" defaultValue="1" required /><button className="primary full">Save book</button></form></Modal>}
    {modal === 'member' && <Modal title="Add a new member" close={() => setModal('')}><form onSubmit={event => saveForm(event, '/members')}><Field label="Full name" name="name" required /><Field label="Email address" name="email" type="email" required /><button className="primary full">Save member</button></form></Modal>}
    {modal === 'issue' && <Modal title="Issue a book" close={() => setModal('')}><form onSubmit={issueBook}><label>Book<select name="bookId" required><option value="">Choose an available book</option>{books.filter(book => book.available).map(book => <option value={book.id} key={book.id}>{book.title} ({book.available} available)</option>)}</select></label><label>Member<select name="memberId" required><option value="">Choose a member</option>{members.map(member => <option value={member.id} key={member.id}>{member.name}</option>)}</select></label><Field label="Due date" name="dueDate" type="date" required /><button className="primary full">Issue book</button></form></Modal>}
  </div>;
}
