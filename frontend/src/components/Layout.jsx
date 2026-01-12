import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Layout.css';

export default function Layout({ children }) {
    const { user, logout } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const isActive = (path) => location.pathname.startsWith(path);

    return (
        <div className="layout">
            <nav className="main-navbar">
                <div className="container navbar-content">
                    <Link to="/dashboard" className="logo">
                        CMS <span>Catalog</span>
                    </Link>

                    <div className="nav-links">
                        <Link
                            to="/dashboard"
                            className={`nav-link ${isActive('/dashboard') ? 'active' : ''}`}
                        >
                            Dashboard
                        </Link>
                        <Link
                            to="/programs"
                            className={`nav-link ${isActive('/programs') ? 'active' : ''}`}
                        >
                            Programs
                        </Link>

                        <div className="user-profile">
                            <div className="user-info">
                                <span className="user-name">{user?.name || 'User'}</span>
                                <span className="user-role">{user?.role}</span>
                            </div>
                            <button onClick={handleLogout} className="logout-btn">
                                Sign Out
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            <main className="main-content">
                <div className="container animate-fade-in">
                    {children}
                </div>
            </main>
        </div>
    );
}
