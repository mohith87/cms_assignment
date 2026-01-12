import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cmsAPI, authAPI } from '../utils/api';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import './Dashboard.css';

export default function Dashboard() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [stats, setStats] = useState({
        programs: 0,
        lessons: 0,
        publishedPrograms: 0
    });
    const [loading, setLoading] = useState(true);
    const [pageMessage, setPageMessage] = useState('');

    const showMessage = (msg) => {
        setPageMessage(msg);
        setTimeout(() => setPageMessage(''), 4000);
    };

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            // We'll compute basic stats from the programs endpoint since we don't have a dedicated stats endpoint
            const response = await cmsAPI.getPrograms({});
            const programs = response.data.programs;

            let lessonCount = 0;
            programs.forEach(p => {
                p.terms?.forEach(t => {
                    lessonCount += t.lessons?.length || 0;
                });
            });

            setStats({
                programs: programs.length,
                publishedPrograms: programs.filter(p => p.status === 'published').length,
                lessons: lessonCount
            });
        } catch (error) {
            console.error('Failed to fetch stats:', error);
        } finally {
            setLoading(false);
        }
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 18) return 'Good afternoon';
        return 'Good evening';
    };

    return (
        <Layout>
            <div className="dashboard-container">
                <div className="welcome-section">
                    <h1 className="welcome-title">{getGreeting()}, {user?.name?.split(' ')[0] || 'Editor'}</h1>
                    <p className="welcome-subtitle">Here's what's happening in your academy today.</p>
                </div>

                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-glow" style={{ background: '#6366f1' }}></div>
                        <div className="stat-icon">📚</div>
                        <div className="stat-value">{stats.programs}</div>
                        <div className="stat-label">Total Programs</div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-glow" style={{ background: '#10b981' }}></div>
                        <div className="stat-icon">✨</div>
                        <div className="stat-value">{stats.publishedPrograms}</div>
                        <div className="stat-label">Published Active</div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-glow" style={{ background: '#f59e0b' }}></div>
                        <div className="stat-icon">🎓</div>
                        <div className="stat-value">{stats.lessons}</div>
                        <div className="stat-label">Total Lessons</div>
                    </div>
                </div>

                <div className="quick-actions-section">
                    <h3 className="section-title">⚡ Quick Actions</h3>
                    <div className="actions-grid">
                        <Link to="/programs/new" className="action-card">
                            <span className="action-icon">➕</span>
                            <span>Create Program</span>
                        </Link>

                        <Link to="/programs" className="action-card">
                            <span className="action-icon">📝</span>
                            <span>Manage Content</span>
                        </Link>

                        {/* 'View Public API' quick-action removed per request */}

                        <div onClick={() => showMessage('Support system is active. Use the chat widget!')} className="action-card">
                            <span className="action-icon">💬</span>
                            <span>Get Support</span>
                        </div>
                    </div>
                </div>
                {pageMessage && <div className="page-message-banner">{pageMessage}</div>}
            </div>
        </Layout>
    );
}
