export default function Empty({ icon: Icon, title, children }) {
  return (
    <div className="empty">
      {Icon && <Icon aria-hidden="true" />}
      <h3>{title}</h3>
      {children}
    </div>
  );
}
