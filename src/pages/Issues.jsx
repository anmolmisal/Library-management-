import Card from '../components/Card';
import LoanList from '../components/LoanList';

export default function Issues({ loans, onIssue, onReturn }) {
  return <><div className="top-row"><p>Manage every active book issue from one place.</p><button className="primary" onClick={onIssue}>+ Issue a book</button></div><Card title="Active issues"><LoanList loans={loans} onReturn={onReturn} /></Card></>;
}
