import { NavLink, Route, Routes } from 'react-router-dom';
import Library from './pages/Library';
import Versions from './pages/Versions';
import Composer from './pages/Composer';
import Applications from './pages/Applications';
import ProfilePage from './pages/Profile';

export default function App() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          Resume<span>Studio</span>
        </div>
        <nav className="mainnav">
          <NavLink to="/" end>
            Library
          </NavLink>
          <NavLink to="/versions">Versions</NavLink>
          <NavLink to="/applications">Applications</NavLink>
          <NavLink to="/profile">Profile</NavLink>
        </nav>
      </header>
      <main className="content">
        <Routes>
          <Route path="/" element={<Library />} />
          <Route path="/versions" element={<Versions />} />
          <Route path="/versions/:id" element={<Composer />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </main>
    </div>
  );
}
