export default function Card({ title, tag, children }) {
  return <section className="card">
    {title && <div className="card-title"><div><p>AT A GLANCE</p><h2>{title}</h2></div>{tag && <span className="tag">{tag}</span>}</div>}
    {children}
  </section>;
}
