const links = ['Dashboard', 'Books', 'Members', 'Issue & Return'];
const icons = { Dashboard: '▦', Books: '▤', Members: '♙', 'Issue & Return': '↗' };

export default function Sidebar({ page, setPage }) {
  return <aside><a className="logo"><span>l</span>leafline</a><p className="side-label">LIBRARY WORKSPACE</p>
    {links.map(link => <button className={page === link ? 'active' : ''} onClick={() => setPage(link)} key={link}>{icons[link]} {link}</button>)}
    <div className="support"><b>Need a hand?</b><span>Everything you need to run your library.</span><a>Contact support →</a></div>
    <div className="user"><i>AM</i><span><b>Anmol Mehta</b><small>Librarian</small></span></div>
  </aside>;
}
