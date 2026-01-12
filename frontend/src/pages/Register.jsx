import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import './Login.css';

export default function Register() {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { login } = useAuth();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await authAPI.register({ email, password, full_name: fullName });
            // Auto-login after register
            await login(email, password);
            navigate('/programs');
        } catch (err) {
            console.error('Register error:', err);
            setError(err.response?.data?.message || err.message || 'Registration failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="app-background"></div>

            <div className="login-container">
                <div className="login-card card-3d glass">
                    <div className="login-header">
                        <div className="logo-container">
                            <div className="logo-icon">📚</div>
                            <h1 className="logo-text">Create account</h1>
                        </div>
                        <p className="login-subtitle">Join the CMS Catalog</p>
                    </div>

                    <form onSubmit={handleSubmit} className="login-form">
                        {error && (
                            <div className="alert alert-error fade-in">{error}</div>
                        )}

                        <div className="input-group">
                            <label className="input-label">Full name</label>
                            <input className="input" value={fullName} onChange={e => setFullName(e.target.value)} required />
                        </div>

                        <div className="input-group">
                            <label className="input-label">Email Address</label>
                            <input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} required />
                        </div>

                        <div className="input-group">
                            <label className="input-label">Password</label>
                            <input type="password" className="input" value={password} onChange={e => setPassword(e.target.value)} required />
                        </div>

                        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                            {loading ? 'Creating...' : 'Create account'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
