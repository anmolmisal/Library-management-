import Card from '../components/Card';

export default function Members({ members, onAdd }) {
  return <><div className="top-row"><p>{members.length} active library members</p><button className="primary" onClick={onAdd}>+ Add member</button></div><Card><table><thead><tr><th>MEMBER</th><th>EMAIL</th><th>JOINED</th></tr></thead><tbody>{members.map(member => <tr key={member.id}><td><b>{member.name}</b></td><td>{member.email}</td><td>{new Date(member.joined_at).toLocaleDateString()}</td></tr>)}</tbody></table></Card></>;
}
