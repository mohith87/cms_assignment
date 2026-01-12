import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cmsAPI } from '../utils/api';
import Layout from '../components/Layout';

export default function ProgramCreator() {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        price: 0,
        currency: 'USD',
        status: 'draft',
        language_primary: 'en',
        languages_available: ['en']
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            // Ensure payload includes languages_available and that primary language is included
            const payload = {
                ...formData,
                languages_available: formData.languages_available && formData.languages_available.length > 0
                    ? formData.languages_available
                    : [formData.language_primary]
            };

            const response = await cmsAPI.createProgram(payload);
            // Backend returns created program object directly
            navigate(`/programs/${response.data.id}`);
        } catch (err) {
            setError('Failed to create program');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout>
            <div className="container" style={{ maxWidth: '600px', marginTop: '40px' }}>
                <h1 className="mb-lg">Create New Program</h1>
                {error && <div className="error-message">{error}</div>}

                <form onSubmit={handleSubmit} className="card glass p-4">
                    <div className="form-group mb-md">
                        <label>Program Title</label>
                        <input
                            type="text"
                            className="form-control"
                            value={formData.title}
                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                            required
                        />
                    </div>

                    <div className="form-group mb-md">
                        <label>Description</label>
                        <textarea
                            className="form-control"
                            rows="4"
                            value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                        />
                    </div>

                    <div className="form-group mb-md">
                        <label>Language</label>
                        <select
                            className="form-control"
                            value={formData.language_primary}
                            onChange={e => setFormData({ ...formData, language_primary: e.target.value })}
                        >
                            <option value="en">English</option>
                            <option value="te">Telugu</option>
                            <option value="hi">Hindi</option>
                        </select>
                    </div>

                    <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                        {loading ? 'Creating...' : 'Create Program'}
                    </button>
                </form>
            </div>
        </Layout>
    );
}
