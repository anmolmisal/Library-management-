import Card from '../components/Card';

export default function Books({ books, search, setSearch, onAdd }) {
  const filtered = books.filter(book => `${book.title} ${book.author} ${book.category}`.toLowerCase().includes(search.toLowerCase()));
  return <><div className="top-row"><div className="search">⌕<input placeholder="Search books" value={search} onChange={event => setSearch(event.target.value)} /></div><button className="primary" onClick={onAdd}>+ Add a book</button></div><Card><table><thead><tr><th>BOOK</th><th>CATEGORY</th><th>ISBN</th><th>AVAILABILITY</th></tr></thead><tbody>{filtered.map(book => <tr key={book.id}><td><b>{book.title}</b><small>{book.author}</small></td><td>{book.category}</td><td>{book.isbn || '—'}</td><td><em className={book.available ? 'green' : 'red'}>{book.available} of {book.total} available</em></td></tr>)}</tbody></table>{!filtered.length && <p className="empty">No books found.</p>}</Card></>;
}
