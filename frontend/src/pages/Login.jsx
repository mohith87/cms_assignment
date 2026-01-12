import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Login.css';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await login(email, password);
            navigate('/programs');
        } catch (err) {
            console.error('Login error details:', err);
            const errorMessage = err.response?.data?.message || err.message || 'Login failed';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const quickLogin = (role) => {
        const credentials = {
            admin: { email: 'admin@cms.com', password: 'admin123' },
            editor: { email: 'editor@cms.com', password: 'editor123' },
            viewer: { email: 'viewer@cms.com', password: 'viewer123' },
        };

        const cred = credentials[role];
        setEmail(cred.email);
        setPassword(cred.password);
    };

    return (
        <div className="login-page">
            <div className="app-background"></div>

            <div className="login-container">
                <div className="login-card card-3d glass">
                    <div className="login-header">
                        <div className="logo-container">
                            <div className="logo-icon">📚</div>
                            <h1 className="logo-text">CMS Catalog</h1>
                        </div>
                        <p className="login-subtitle">Admin Content Management System</p>
                    </div>

                    <form onSubmit={handleSubmit} className="login-form">
                        {error && (
                            <div className="alert alert-error fade-in">
                                {error}
                            </div>
                        )}

                        <div className="input-group">
                            <label className="input-label" htmlFor="email">
                                Email Address
                            </label>
                            <input
                                id="email"
                                type="email"
                                className="input"
                                placeholder="admin@cms.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>

                        <div className="input-group">
                            <label className="input-label" htmlFor="password">
                                Password
                            </label>
                            <input
                                id="password"
                                type="password"
                                className="input"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary btn-block"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <div className="spinner-sm"></div>
                                    Signing in...
                                </>
                            ) : (
                                'Sign In'
                            )}
                        </button>
                    </form>

                    <div className="quick-login">
                        <p className="quick-login-label">Quick Login</p>
                        <div className="quick-login-buttons role-buttons">
                            <button
                                type="button"
                                className="role-btn admin"
                                onClick={() => quickLogin('admin')}
                            >
                                Admin
                            </button>
                            <button
                                type="button"
                                className="role-btn editor"
                                onClick={() => quickLogin('editor')}
                            >
                                Editor
                            </button>
                            <button
                                type="button"
                                className="role-btn viewer"
                                onClick={() => quickLogin('viewer')}
                            >
                                Viewer
                            </button>
                        </div>
                    </div>

                    <div className="login-footer">
                        <p className="text-sm text-muted">
                            Demo credentials are pre-filled. Click a role button to auto-fill.
                        </p>
                    </div>
                </div>

                {/* Removed feature cards per request; show clearer role buttons and signup */}
                <div className="side-cta">
                    <div className="signup-cta">
                        <p className="signup-text">New here?</p>
                        <button className="btn btn-outline signup-btn" onClick={() => navigate('/register')}>Create an account</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
