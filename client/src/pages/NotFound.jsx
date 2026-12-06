import { Link } from 'react-router-dom';
import Empty from '../components/Empty';

export default function NotFound() {
  return (
    <div className="container">
      <Empty title="Page not found">
        <p>The page you are looking for doesn’t exist or has moved.</p>
        <Link to="/" className="btn btn-primary">Go to home</Link>
      </Empty>
    </div>
  );
}
