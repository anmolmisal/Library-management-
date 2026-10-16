export function Field({ label, ...props }) {
  return <label>{label}<input {...props} /></label>;
}

export default function Modal({ title, close, children }) {
  return <div className="backdrop"><div className="modal"><button className="close" onClick={close}>×</button><h2>{title}</h2>{children}</div></div>;
}
