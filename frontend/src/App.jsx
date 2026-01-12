import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Programs from './pages/Programs';
import ProgramDetail from './pages/ProgramDetail';
import ProgramCreator from './pages/ProgramCreator';
import LessonEditor from './pages/LessonEditor';
import Dashboard from './pages/Dashboard';

import SupportChat from './components/SupportChat';

function PrivateRoute({ children }) {
    const { isAuthenticated, loading } = useAuth();

    if (loading) {
        return (
            <div className="loading-container" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="spinner"></div>
            </div>
        );
    }

    return isAuthenticated ? children : <Navigate to="/login" />;
}

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route
                        path="/dashboard"
                        element={
                            <PrivateRoute>
                                <Dashboard />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/programs"
                        element={
                            <PrivateRoute>
                                <Programs />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/programs/new"
                        element={
                            <PrivateRoute>
                                <ProgramCreator />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/programs/:id"
                        element={
                            <PrivateRoute>
                                <ProgramDetail />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/programs/:programId/lessons/:lessonId"
                        element={
                            <PrivateRoute>
                                <LessonEditor />
                            </PrivateRoute>
                        }
                    />
                    <Route path="/" element={<Navigate to="/dashboard" />} />
                </Routes>
                <SupportChat />
            </BrowserRouter>
        </AuthProvider>
    );
}

export default App;
