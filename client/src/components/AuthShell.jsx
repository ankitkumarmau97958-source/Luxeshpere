import { Link } from 'react-router-dom';
import logo from '../assets/logo.webp';
import background from '../assets/background.webp';

// Original LuxeSphere auth look: full-screen background image with a centred white card.
export default function AuthShell({ title, children, footer }) {
  return (
    <>
      <img src={background} alt="" className="auth-bg" />
      <main className="auth-section">
        <div className="auth-box">
          <div className="logo">
            <Link to="/" aria-label="Back to LuxeSphere store"><img src={logo} alt="LuxeSphere" /></Link>
            <h1>{title}</h1>
          </div>
          <div className="auth-card">{children}</div>
          {footer}
        </div>
      </main>
    </>
  );
}
