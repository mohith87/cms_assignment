import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { cmsAPI, uploadsAPI } from '../utils/api';
import Layout from '../components/Layout';
import './LessonEditor.css';

export default function LessonEditor() {
    const { programId, lessonId } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [lesson, setLesson] = useState({
        title: '',
        content_type: 'video',
        duration_ms: 0,
        is_paid: false,
        content_language_primary: 'en',
        content_languages_available: [],
        content_urls_by_language: {},
        assets: [],
        subtitle_languages: [],
        subtitle_urls_by_language: {}
    });

    const [newAssetUrl, setNewAssetUrl] = useState('');
    const [newAssetLang, setNewAssetLang] = useState('');
    const [newAssetVariant, setNewAssetVariant] = useState('landscape');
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
        fetchLesson();
    }, [lessonId]);

    const fetchLesson = async () => {
        try {
            setLoading(true);
            const response = await cmsAPI.getLesson(lessonId);
            setLesson(response.data);
            
            // Set default asset language
            if (response.data.content_language_primary) {
                setNewAssetLang(response.data.content_language_primary);
            }
        } catch (error) {
            console.error('Failed to fetch lesson:', error);
            showError('Failed to load lesson details');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setLesson(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleContentUrlChange = (lang, url) => {
        setLesson(prev => ({
            ...prev,
            content_urls_by_language: {
                ...prev.content_urls_by_language,
                [lang]: url
            }
        }));
    };

    const handleSubtitleUrlChange = (lang, url) => {
        setLesson(prev => ({
            ...prev,
            subtitle_urls_by_language: {
                ...prev.subtitle_urls_by_language,
                [lang]: url
            }
        }));
    };

    const [newSubtitleLang, setNewSubtitleLang] = useState('');

    const handleAddSubtitleLang = () => {
        const lang = newSubtitleLang.trim();
        if (!lang) return showError('Enter a language code');
        if (lesson.subtitle_languages?.includes(lang)) return showError('Language already added');
        setLesson(prev => ({
            ...prev,
            subtitle_languages: [...(prev.subtitle_languages || []), lang]
        }));
        setNewSubtitleLang('');
    };

    const handleRemoveSubtitleLang = (langToRemove) => {
        setLesson(prev => {
            const updated = { ...prev };
            updated.subtitle_languages = (updated.subtitle_languages || []).filter(l => l !== langToRemove);
            if (updated.subtitle_urls_by_language) {
                const copy = { ...updated.subtitle_urls_by_language };
                delete copy[langToRemove];
                updated.subtitle_urls_by_language = copy;
            }
            return updated;
        });
    };

    const handleSave = async (e) => {
        e.preventDefault();
            try {
            setSaving(true);
            await cmsAPI.updateLesson(lessonId, {
                title: lesson.title,
                content_type: lesson.content_type,
                duration_ms: parseInt(lesson.duration_ms),
                is_paid: lesson.is_paid,
                content_urls_by_language: lesson.content_urls_by_language
                ,
                subtitle_languages: lesson.subtitle_languages,
                subtitle_urls_by_language: lesson.subtitle_urls_by_language
            });
            showSuccess('Lesson updated successfully!');
            fetchLesson();
        } catch (error) {
            console.error('Update failed:', error);
            showError(error.response?.data?.message || 'Failed to update lesson');
        } finally {
            setSaving(false);
        }
    };

    const handleAddAsset = async () => {
        if (!newAssetUrl || !newAssetLang) return;

        try {
            await cmsAPI.addLessonAsset(lessonId, {
                language: newAssetLang,
                variant: newAssetVariant,
                asset_type: 'thumbnail',
                url: newAssetUrl
            });
            setNewAssetUrl('');
            fetchLesson();
        } catch (error) {
            showError(error.response?.data?.message || 'Failed to add asset');
        }
    };

    const handleDeleteAsset = async (assetId) => {
        if (!confirm('Delete this asset?')) return;
        try {
            await cmsAPI.deleteLessonAsset(lessonId, assetId);
            fetchLesson();
        } catch (error) {
            showError('Failed to delete asset');
        }
    };

    const handlePublish = async () => {
        if (!confirm('Publish this lesson?')) return;
        try {
            await cmsAPI.publishLesson(lessonId);
            fetchLesson();
            showSuccess('Lesson published!');
        } catch (error) {
            showError(error.response?.data?.message || 'Publish failed');
        }
    };

    if (loading) return <Layout><div className="loading-container"><div className="spinner"></div></div></Layout>;

    return (
        <Layout>
            <div className="lesson-editor-container">
                <div className="editor-header">
                    <div>
                        <div className="breadcrumb">
                            <Link to={`/programs/${programId}`}>&larr; Back to Program</Link>
                        </div>
                        <h2>Edit Lesson: {lesson.title}</h2>
                        <span className={`badge badge-${lesson.status}`}>{lesson.status}</span>
                    </div>
                    <div className="editor-actions">
                        {lesson.status === 'draft' && (
                            <button onClick={handlePublish} className="btn btn-success">Publish Now</button>
                        )}
                        <button type="submit" form="lesson-form" className="btn btn-primary ml-sm" disabled={saving}>
                            {saving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </div>

                {(pageError || pageSuccess) && (
                    <div className="page-messages" style={{ margin: '12px 0' }}>
                        {pageError && <div className="alert alert-danger">{pageError}</div>}
                        {pageSuccess && <div className="alert alert-success">{pageSuccess}</div>}
                    </div>
                )}

                <div className="editor-grid">
                    <div className="main-content">
                        <form id="lesson-form" onSubmit={handleSave}>
                            <div className="editor-section">
                                <h3>Basic Info</h3>
                                <div className="form-group">
                                    <label>Title</label>
                                    <input 
                                        name="title" 
                                        value={lesson.title} 
                                        onChange={handleChange} 
                                        className="form-control" 
                                        required 
                                    />
                                </div>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>Content Type</label>
                                        <select 
                                            name="content_type" 
                                            value={lesson.content_type} 
                                            onChange={handleChange} 
                                            className="form-control"
                                        >
                                            <option value="video">Video</option>
                                            <option value="article">Article</option>
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Duration (ms)</label>
                                        <input 
                                            type="number" 
                                            name="duration_ms" 
                                            value={lesson.duration_ms || 0} 
                                            onChange={handleChange} 
                                            className="form-control" 
                                        />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="checkbox-label">
                                        <input 
                                            type="checkbox" 
                                            name="is_paid" 
                                            checked={lesson.is_paid} 
                                            onChange={handleChange} 
                                        />
                                        Is Paid Content?
                                    </label>
                                </div>
                            </div>

                            <div className="editor-section">
                                <h3>Content URLs</h3>
                                <div className="url-list">
                                    {lesson.content_languages_available?.map(lang => (
                                        <div key={lang} className="url-item">
                                            <span className="lang-badge">{lang}</span>
                                            <input 
                                                className="form-control"
                                                placeholder="Enter content URL"
                                                value={lesson.content_urls_by_language?.[lang] || ''}
                                                onChange={(e) => handleContentUrlChange(lang, e.target.value)}
                                            />
                                        </div>
                                    ))}
                                </div>

                                <h3 className="mt-md">Subtitles</h3>
                                <div className="subtitle-controls mb-sm">
                                    <input
                                        className="form-control form-control-sm"
                                        placeholder="Add subtitle language (e.g. en, te)"
                                        value={newSubtitleLang}
                                        onChange={e => setNewSubtitleLang(e.target.value)}
                                        style={{ width: '160px', display: 'inline-block', marginRight: '8px' }}
                                    />
                                    <button type="button" className="btn btn-sm btn-primary" onClick={handleAddSubtitleLang}>Add</button>
                                </div>

                                <div className="url-list">
                                    {lesson.subtitle_languages?.map(lang => (
                                        <div key={lang} className="url-item">
                                            <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                                                <span className="lang-badge">{lang}</span>
                                                <input 
                                                    className="form-control"
                                                    placeholder="Subtitle URL (optional)"
                                                    value={lesson.subtitle_urls_by_language?.[lang] || ''}
                                                    onChange={(e) => handleSubtitleUrlChange(lang, e.target.value)}
                                                />
                                                <button type="button" className="btn btn-sm btn-danger" onClick={() => handleRemoveSubtitleLang(lang)}>Remove</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </form>
                    </div>

                    <div className="sidebar">
                        <div className="editor-section">
                            <h3>Thumbnails</h3>
                            
                            <div className="add-asset-box mb-md">
                                <label className="text-sm">Add Thumbnail</label>
                                <div className="d-flex flex-column gap-sm mt-sm">
                                    <select 
                                        className="form-control"
                                        value={newAssetLang}
                                        onChange={(e) => setNewAssetLang(e.target.value)}
                                    >
                                        <option value="">Select Language</option>
                                        {lesson.content_languages_available?.map(lang => (
                                            <option key={lang} value={lang}>{lang}</option>
                                        ))}
                                    </select>
                                    <select 
                                        className="form-control"
                                        value={newAssetVariant}
                                        onChange={(e) => setNewAssetVariant(e.target.value)}
                                    >
                                        <option value="landscape">Landscape</option>
                                        <option value="portrait">Portrait</option>
                                    </select>
                                    <input 
                                        className="form-control"
                                        placeholder="Image URL"
                                        value={newAssetUrl}
                                        onChange={(e) => setNewAssetUrl(e.target.value)}
                                    />
                                    <input type="file" className="form-control" onChange={async (e) => {
                                        const file = e.target.files[0];
                                        if (!file) return;
                                        try {
                                            const presign = await uploadsAPI.presign(file.name, file.type);
                                            if (presign.data && presign.data.uploadUrl) {
                                                if (presign.data.uploadUrl === '/api/uploads/local') {
                                                    const fd = new FormData();
                                                    fd.append('file', file);
                                                    const up = await uploadsAPI.uploadLocal(fd);
                                                    setNewAssetUrl(up.data.url);
                                                } else {
                                                    await fetch(presign.data.uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
                                                    setNewAssetUrl(presign.data.publicUrl);
                                                }
                                            }
                                        } catch (err) {
                                            showError('Upload failed');
                                            console.error(err);
                                        }
                                    }} />
                                    <button 
                                        type="button" 
                                        className="btn btn-secondary btn-sm w-100"
                                        onClick={handleAddAsset}
                                    >
                                        Add Thumbnail
                                    </button>
                                </div>
                            </div>

                            <div className="asset-upload-grid">
                                {lesson.assets?.filter(a => a.asset_type === 'thumbnail').map(asset => (
                                    <div key={asset.id} className={`asset-card ${asset.variant}`}>
                                        <img src={asset.url} alt={asset.variant} />
                                        <div className="asset-label">
                                            {asset.language} - {asset.variant}
                                        </div>
                                        <div className="asset-actions">
                                            <button 
                                                className="btn-icon"
                                                onClick={() => handleDeleteAsset(asset.id)}
                                            >
                                                ×
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </Layout>
    );
}
