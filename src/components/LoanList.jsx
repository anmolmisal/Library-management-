export default function LoanList({ loans, onReturn }) {
  if (!loans.length) return <p className="empty">No active book issues.</p>;
  return <div className="loans">{loans.map(loan => <div className="loan" key={loan.id}><i>▥</i><span><b>{loan.book_title}</b><small>Issued to {loan.member_name}</small></span><em>Due {loan.due_date}</em><button onClick={() => onReturn(loan.id)}>Return</button></div>)}</div>;
}
