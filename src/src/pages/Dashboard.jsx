import Card from '../components/Card';
import LoanList from '../components/LoanList';

export default function Dashboard({ dashboard, onIssue, onReturn }) {
  const stats = dashboard?.stats || {};
  const cards = [['▤', stats.titles, 'Book titles'], ['▥', stats.copies, 'Total copies'], ['♙', stats.members, 'Active members'], ['↗', stats.activeLoans, 'Books issued']];
  const loans = dashboard?.recentLoans || [];
  return <><div className="top-row"><p>Here’s what’s happening in your library today.</p><button className="primary" onClick={onIssue}>+ Issue a book</button></div><div className="stats">{cards.map(([icon, value, title]) => <div className="stat" key={title}><i>{icon}</i><b>{value ?? '—'}</b><span>{title}</span></div>)}</div><Card title="Recently issued" tag={`${loans.length} active`}><LoanList loans={loans} onReturn={onReturn} /></Card></>;
}
