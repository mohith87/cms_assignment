import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { cmsAPI } from '../utils/api';
import Layout from '../components/Layout';
import './Programs.css';

export default function Programs() {
    const [programs, setPrograms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        status: '',
        language: '',
        topic: '',
    });

    useEffect(() => {
        fetchPrograms();
    }, [filters]);

    const fetchPrograms = async () => {
        try {
            setLoading(true);
            const response = await cmsAPI.getPrograms(filters);
            setPrograms(response.data.programs);
        } catch (error) {
            console.error('Failed to fetch programs:', error);
        } finally {
            setLoading(false);
        }
    };

    const getPosterUrl = (program) => {
        const poster = program.assets?.find(a => a.asset_type === 'poster' && a.variant === 'portrait');
        return poster ? poster.url : null;
    };

    return (
        <Layout>
            <div className="programs-container animate-fade-in">
                <div className="page-header">
                    <div>
                        <h1 className="page-title">Programs</h1>
                        <p className="page-subtitle">Manage your educational catalog and curriculum.</p>
                    </div>
                    <Link to="/programs/new" className="btn btn-primary">
                        <span>+</span> Create Program
                    </Link>
                </div>

                <div className="filters-bar">
                    <select
                        className="form-control filter-select"
                        value={filters.status}
                        onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                    >
                        <option value="">All Status</option>
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                    </select>

                    <select
                        className="form-control filter-select"
                        value={filters.language}
                        onChange={(e) => setFilters({ ...filters, language: e.target.value })}
                    >
                        <option value="">All Languages</option>
                        <option value="en">English</option>
                        <option value="te">Telugu</option>
                        <option value="hi">Hindi</option>
                    </select>

                    <input
                        type="text"
                        className="form-control filter-select"
                        placeholder="Search topics..."
                        value={filters.topic}
                        onChange={(e) => setFilters({ ...filters, topic: e.target.value })}
                    />
                </div>

                {loading ? (
                    <div className="loading-container">
                        <div className="spinner"></div>
                    </div>
                ) : programs.length === 0 ? (
                    <div className="empty-state glass">
                        <div className="empty-icon" style={{ fontSize: '3rem', marginBottom: '1rem' }}>📚</div>
                        <h3>No programs found</h3>
                        <p className="text-secondary mb-lg">Create your first program to get started with the curriculum.</p>
                        <Link to="/programs/new" className="btn btn-primary">
                            Create Program
                        </Link>
                    </div>
                ) : (
                    <div className="programs-grid">
                        {programs.map((program) => {
                            const posterUrl = getPosterUrl(program);
                            return (
                                <Link
                                    key={program.id}
                                    to={`/programs/${program.id}`}
                                    className="program-card"
                                >
                                    <div className="card-poster">
                                        {posterUrl ? (
                                            <img src={posterUrl} alt={program.title} />
                                        ) : (
                                            <div className="card-poster-placeholder">
                                                <span>{program.title.charAt(0)}</span>
                                            </div>
                                        )}
                                        <div className="status-badge">
                                            <span className={`badge badge-${program.status}`}>
                                                {program.status}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="card-content">
                                        <h3 className="card-title">{program.title}</h3>
                                        <p className="card-description">
                                            {program.description || 'No description provided.'}
                                        </p>

                                        <div className="card-footer">
                                            <span className="lang-badge">
                                                {program.language_primary === 'en' ? 'English' : program.language_primary}
                                            </span>
                                            <div className="topics-tags">
                                                {program.topics?.slice(0, 2).map((topic) => (
                                                    <span key={topic.id} className="topic-pill">
                                                        {topic.name}
                                                    </span>
                                                ))}
                                                {program.topics?.length > 2 && (
                                                    <span className="topic-pill">+{program.topics.length - 2}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </Layout>
    );
}
