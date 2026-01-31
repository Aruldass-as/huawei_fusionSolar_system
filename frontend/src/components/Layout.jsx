import { Link } from 'react-router-dom';

export default function Layout({ children }) {
  return (
    <div className="layout">
      <header className="header">
        <Link to="/" className="logo">
          PV Heating Rules
        </Link>
        <nav>
          <Link to="/">Rules</Link>
          <Link to="/rules/new">Add rule</Link>
        </nav>
      </header>
      <main className="main">{children}</main>
    </div>
  );
}
