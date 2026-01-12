import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { cmsAPI, uploadsAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/Layout';
import { format } from 'date-fns';
import './ProgramDetail.css';

export default function ProgramDetail() {
    const { id } = useParams();
    const { isEditor } = useAuth();
    const navigate = useNavigate();
    const [program, setProgram] = useState(null);
    const [loading, setLoading] = useState(true);

    // Editing state
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});

    // Asset Management
    const [newAssetUrl, setNewAssetUrl] = useState('');
    const [newAssetLang, setNewAssetLang] = useState('');
    const [newAssetVariant, setNewAssetVariant] = useState('portrait');

    // Create Term
    const [newTermNumber, setNewTermNumber] = useState('');
    const [newTermTitle, setNewTermTitle] = useState('');
    // Page level messages
    const [pageError, setPageError] = useState('');
    const [pageSuccess, setPageSuccess] = useState('');

    const showError = (msg) => {
        setPageError(msg);
        setTimeout(() => setPageError(''), 5000);
    };
    const showSuccess = (msg) => {
        setPageSuccess(msg);
        setTimeout(() => setPageSuccess(''), 4000);
    };

    useEffect(() => {
        fetchProgram();
    }, [id]);

    const fetchProgram = async () => {
        try {
            setLoading(true);
            const response = await cmsAPI.getProgram(id);
            setProgram(response.data);
            setEditForm({
                title: response.data.title,
                description: response.data.description,
                language_primary: response.data.language_primary,
                languages_available: response.data.languages_available,
                topics: response.data.topics?.map(t => t.name) || []
            });
            if (response.data.language_primary) {
                setNewAssetLang(response.data.language_primary);
            }
        } catch (error) {
            console.error('Failed to fetch program:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateProgram = async () => {
        try {
            await cmsAPI.updateProgram(id, editForm);
            setIsEditing(false);
            fetchProgram();
            showSuccess('Program updated successfully!');
        } catch (error) {
            showError(error.response?.data?.message || 'Failed to update program');
        }
    };

    const handleAddAsset = async () => {
        if (!newAssetUrl || !newAssetLang) return;
        try {
            await cmsAPI.addProgramAsset(id, {
                language: newAssetLang,
                variant: newAssetVariant,
                asset_type: 'poster',
                url: newAssetUrl
            });
            setNewAssetUrl('');
            fetchProgram();
        } catch (error) {
            showError('Failed to add asset');
        }
    };

    const handleDeleteAsset = async (assetId) => {
        if (!confirm('Delete this asset?')) return;
        try {
            await cmsAPI.deleteProgramAsset(id, assetId);
            fetchProgram();
        } catch (error) {
            showError('Failed to delete asset');
        }
    };

    const handlePublishLesson = async (lessonId) => {
        if (!confirm('Publish this lesson now?')) return;
        try {
            await cmsAPI.publishLesson(lessonId);
            fetchProgram();
            showSuccess('Lesson published successfully!');
        } catch (error) {
            showError(error.response?.data?.message || 'Failed to publish lesson');
        }
    };

    const handleScheduleLesson = async (lessonId) => {
        const publishAt = prompt('Enter publish date/time (YYYY-MM-DD HH:MM):');
        if (!publishAt) return;
        try {
            await cmsAPI.scheduleLesson(lessonId, new Date(publishAt).toISOString());
            fetchProgram();
            showSuccess('Lesson scheduled successfully!');
        } catch (error) {
            showError(error.response?.data?.message || 'Failed to schedule lesson');
        }
    };

    const handleArchiveLesson = async (lessonId) => {
        if (!confirm('Archive this lesson?')) return;
        try {
            await cmsAPI.archiveLesson(lessonId);
            fetchProgram();
            showSuccess('Lesson archived successfully!');
        } catch (error) {
            showError(error.response?.data?.message || 'Failed to archive lesson');
        }
    };

    const handleDeleteProgram = async () => {
        if (!confirm('Delete this program? This will remove associated terms, lessons, and assets.')) return;
        try {
            await cmsAPI.deleteProgram(id);
            showSuccess('Program deleted successfully');
            navigate('/programs');
        } catch (error) {
            showError(error.response?.data?.message || 'Failed to delete program');
        }
    };

    if (loading) return <Layout><div className="loading-container"><div className="spinner"></div></div></Layout>;
    if (!program) return <Layout><div className="empty-state">Program not found</div></Layout>;

    return (
        <Layout>
            <div className="program-detail-page">
                <div className="page-header">
                    <div>
                        <div className="breadcrumb">
                            <Link to="/programs">Programs</Link>
                            <span>/</span>
                            <span>{program.title}</span>
                        </div>

                        {isEditing ? (
                            <div className="edit-form-header">
                                <input
                                    className="form-control mb-sm"
                                    value={editForm.title}
                                    onChange={e => setEditForm({ ...editForm, title: e.target.value })}
                                />
                                <textarea
                                    className="form-control"
                                    value={editForm.description}
                                    onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                                />
                            </div>
                        ) : (
                            <>
                                <h1 className="page-title">{program.title}</h1>
                                <p className="page-subtitle">{program.description}</p>
                            </>
                        )}
                    </div>
                    <div className="header-actions">
                        <span className={`badge badge-${program.status}`}>{program.status}</span>
                        {isEditor && (
                            isEditing ? (
                                <div className="btn-group">
                                    <button onClick={handleUpdateProgram} className="btn btn-success">Save</button>
                                    <button onClick={() => setIsEditing(false)} className="btn btn-secondary">Cancel</button>
                                </div>
                            ) : (
                                <div className="btn-group">
                                    <button onClick={() => setIsEditing(true)} className="btn btn-primary">Edit Program</button>
                                    <button onClick={handleDeleteProgram} className="btn btn-danger ml-sm">Delete</button>
                                </div>
                            )
                        )}
                    </div>
                </div>

                <div className="program-info-grid">
                    <div className="info-card glass">
                        <h3>📝 Details</h3>
                        <div className="info-item">
                            <span className="info-label">Primary Language:</span>
                            <span className="info-value">{program.language_primary}</span>
                        </div>
                        <div className="info-item">
                            <span className="info-label">Available Languages:</span>
                            <span className="info-value">{program.languages_available?.join(', ')}</span>
                        </div>
                        <div className="info-item">
                            <span className="info-label">Topics:</span>
                            <div className="topics-list">
                                {program.topics?.map((topic) => (
                                    <span key={topic.id} className="topic-tag">{topic.name}</span>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="info-card glass">
                        <div className="d-flex justify-content-between align-items-center mb-md">
                            <h3>🖼️ Assets</h3>
                            {isEditor && (
                                <div className="asset-controls">
                                    <input
                                        placeholder="Poster URL"
                                        className="form-control form-control-sm"
                                        style={{ width: '200px', display: 'inline-block' }}
                                        value={newAssetUrl}
                                        onChange={e => setNewAssetUrl(e.target.value)}
                                    />
                                    <input type="file" className="form-control form-control-sm ml-sm" style={{ display: 'inline-block', width: '220px' }} onChange={async (e) => {
                                            const file = e.target.files[0];
                                            if (!file) return;
                                            try {
                                                // Try presign
                                                const presign = await uploadsAPI.presign(file.name, file.type);
                                                if (presign.data && presign.data.uploadUrl && presign.data.uploadUrl.startsWith('http')) {
                                                    // If uploadUrl points to local endpoint, send multipart
                                                    if (presign.data.uploadUrl === '/api/uploads/local') {
                                                        const fd = new FormData();
                                                        fd.append('file', file);
                                                        const up = await uploadsAPI.uploadLocal(fd);
                                                        const url = up.data.url;
                                                        setNewAssetUrl(url);
                                                    } else {
                                                        // Upload via PUT to presigned URL
                                                        await fetch(presign.data.uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
                                                        setNewAssetUrl(presign.data.publicUrl);
                                                    }
                                                }
                                            } catch (err) {
                                                showError('Upload failed');
                                                console.error(err);
                                            }
                                        }} />
                                    <button onClick={handleAddAsset} className="btn btn-sm btn-primary ml-sm">+</button>
                                </div>
                            )}
                        </div>

                        <div className="assets-grid">
                            {program.assets?.map((asset) => (
                                <div key={asset.id} className="asset-item-card">
                                    <img src={asset.url} alt={asset.variant} />
                                    <div className="asset-meta">
                                        <span>{asset.language} - {asset.variant}</span>
                                        {isEditor && (
                                            <button onClick={() => handleDeleteAsset(asset.id)} className="delete-asset-btn">×</button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="terms-section">
                    <h2 className="section-title">Terms & Lessons</h2>
                    {isEditor && (
                        <div className="create-term-form">
                            <input
                                placeholder="Term number"
                                className="form-control form-control-sm"
                                style={{ width: '120px', display: 'inline-block', marginRight: '8px' }}
                                value={newTermNumber}
                                onChange={e => setNewTermNumber(e.target.value)}
                            />
                            <input
                                placeholder="Term title (optional)"
                                className="form-control form-control-sm"
                                style={{ width: '260px', display: 'inline-block', marginRight: '8px' }}
                                value={newTermTitle}
                                onChange={e => setNewTermTitle(e.target.value)}
                            />
                            <button
                                className="btn btn-sm btn-primary"
                                onClick={async () => {
                                    const termNumber = Number(newTermNumber);
                                    if (!termNumber || termNumber <= 0) return showError('Please provide a valid term number');
                                    try {
                                        await cmsAPI.createTerm(program.id, { term_number: termNumber, title: newTermTitle });
                                        setNewTermNumber('');
                                        setNewTermTitle('');
                                        fetchProgram();
                                        showSuccess('Term created');
                                    } catch (err) {
                                        showError(err.response?.data?.message || 'Failed to create term');
                                    }
                                }}
                            >Add Term</button>
                        </div>
                    )}
                    {(pageError || pageSuccess) && (
                        <div className="page-messages">
                            {pageError && <div className="alert alert-danger">{pageError}</div>}
                            {pageSuccess && <div className="alert alert-success">{pageSuccess}</div>}
                        </div>
                    )}
                    {program.terms?.map((term) => (
                        <div key={term.id} className="term-card glass">
                            <div className="term-header">
                                <h3>Term {term.term_number}: {term.title || 'Untitled'}</h3>
                                <span className="lesson-count">{term.lessons?.length || 0} lessons</span>
                            </div>

                            <div className="lessons-list">
                                {term.lessons?.map((lesson) => (
                                    <div key={lesson.id} className="lesson-item card-3d">
                                        <div className="lesson-info">
                                            <div className="lesson-number">#{lesson.lesson_number}</div>
                                            <div className="lesson-details">
                                                <h4>{lesson.title}</h4>
                                                <div className="lesson-meta">
                                                    <span className="text-sm text-muted">{lesson.content_type}</span>
                                                    {lesson.is_paid && <span className="badge badge-warning">Paid</span>}
                                                    <span className={`badge badge-${lesson.status}`}>{lesson.status}</span>
                                                </div>
                                                {lesson.publish_at && <p className="text-sm text-muted">Scheduled: {format(new Date(lesson.publish_at), 'PPp')}</p>}
                                            </div>
                                        </div>

                                        {isEditor && (
                                            <div className="lesson-actions">
                                                <Link to={`/programs/${program.id}/lessons/${lesson.id}`} className="btn btn-primary btn-sm">Edit</Link>

                                                {lesson.status === 'draft' && (
                                                    <button onClick={() => handlePublishLesson(lesson.id)} className="btn btn-success btn-sm">Publish</button>
                                                )}
                                                {lesson.status === 'draft' && (
                                                    <button onClick={() => handleScheduleLesson(lesson.id)} className="btn btn-warning btn-sm">Schedule</button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </Layout>
    );
}
