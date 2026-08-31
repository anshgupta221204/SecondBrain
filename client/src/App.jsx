import { useState, useEffect } from 'react';
import { getApiUrl } from './config/api.js';

function App() {
  // Auth State
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('login');

  // Auth Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');

  // Knowledge Base State
  const [documents, setDocuments] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [fileToUpload, setFileToUpload] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [docError, setDocError] = useState('');
  const [docSuccess, setDocSuccess] = useState('');

  // Phase 3: Semantic Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const [searchError, setSearchError] = useState('');

  // Phase 4: RAG Chat State
  const [chatMessages, setChatMessages] = useState([
    {
      id: 1,
      sender: 'ai',
      text: 'Hello! I am your Knowledge OS AI Assistant. Ask me any question grounded strictly in your uploaded documents.',
      sources: [],
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  // Phase 5: Assessment & Progress State
  const [progressData, setProgressData] = useState({ overallScore: 0.0, totalAssessments: 0, completedAssessments: 0, topics: [] });
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [testAnswer, setTestAnswer] = useState('');
  const [evalFeedback, setEvalFeedback] = useState(null);
  const [testLoading, setTestLoading] = useState(false);
  const [testError, setTestError] = useState('');
  const [dismissedTopics, setDismissedTopics] = useState([]);

  // Phase 6: Knowledge Gap Analysis State
  const [goalInput, setGoalInput] = useState('');
  const [gapAnalysis, setGapAnalysis] = useState(null);
  const [goalHistory, setGoalHistory] = useState([]);
  const [gapLoading, setGapLoading] = useState(false);
  const [gapError, setGapError] = useState('');

  // Phase 7: Personalized AI Tutor State
  const [activeTutorSession, setActiveTutorSession] = useState(null);
  const [tutorTopicInput, setTutorTopicInput] = useState('');
  const [tutorFollowUp, setTutorFollowUp] = useState('');
  const [tutorPracticeAns, setTutorPracticeAns] = useState({});
  const [tutorFeedbackMap, setTutorFeedbackMap] = useState({});
  const [tutorSessionsList, setTutorSessionsList] = useState([]);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorError, setTutorError] = useState('');
  const [dismissedTutorSessions, setDismissedTutorSessions] = useState([]);

  // Clear all cached dashboard state for clean user session isolation
  const clearAllDashboardState = () => {
    setDocuments([]);
    setSelectedDoc(null);
    setSearchResults(null);
    setSearchQuery('');
    setChatMessages([
      {
        id: 1,
        sender: 'ai',
        text: 'Hello! I am your Knowledge OS AI Assistant. Ask me any question grounded strictly in your uploaded documents.',
        sources: [],
      },
    ]);
    setChatInput('');
    setActiveAssessment(null);
    setTestAnswer('');
    setEvalFeedback(null);
    setProgressData({ overallScore: 0.0, totalAssessments: 0, completedAssessments: 0, topics: [] });
    setDismissedTopics([]);
    setGapAnalysis(null);
    setGoalInput('');
    setGoalHistory([]);
    setActiveTutorSession(null);
    setTutorTopicInput('');
    setTutorFollowUp('');
    setTutorPracticeAns({});
    setTutorFeedbackMap({});
    setTutorSessionsList([]);
    setDismissedTutorSessions([]);
    setDocError('');
    setDocSuccess('');
    setSearchError('');
    setChatError('');
    setTestError('');
    setGapError('');
    setTutorError('');
  };

  // Restore authenticated session & fetch current user dashboard data
  useEffect(() => {
    if (token) {
      clearAllDashboardState();
      fetchUserProfile(token);
      fetchUserDocuments(token);
      fetchUserProgress(token);
      fetchGoalHistory(token);
      fetchTutorSessions(token);
    } else {
      clearAllDashboardState();
    }
  }, [token]);

  const fetchUserProfile = async (authToken) => {
    try {
      const res = await fetch(getApiUrl('/api/auth/me'), {
        headers: { 'Authorization': `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setUser(data.user);
      } else {
        handleLogout();
      }
    } catch (err) {
      handleLogout();
    }
  };

  const fetchUserDocuments = async (authToken) => {
    try {
      const res = await fetch(getApiUrl('/api/documents'), {
        headers: { 'Authorization': `Bearer ${authToken || token}` },
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setDocuments(data.documents);
      }
    } catch (err) {
      console.error('Failed to load documents:', err);
    }
  };

  const fetchUserProgress = async (authToken) => {
    try {
      const res = await fetch(getApiUrl('/api/assessments/progress'), {
        headers: { 'Authorization': `Bearer ${authToken || token}` },
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') setProgressData(data.data);
    } catch (err) {
      console.error('Failed to load progress:', err);
    }
  };

  const fetchGoalHistory = async (authToken) => {
    try {
      const res = await fetch(getApiUrl('/api/gaps/history'), {
        headers: { 'Authorization': `Bearer ${authToken || token}` },
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') setGoalHistory(data.data);
    } catch (err) {
      console.error('Failed to load goal history:', err);
    }
  };

  const fetchTutorSessions = async (authToken) => {
    try {
      const res = await fetch(getApiUrl('/api/tutor/sessions'), {
        headers: { 'Authorization': `Bearer ${authToken || token}` },
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') setTutorSessionsList(data.data);
    } catch (err) {
      console.error('Failed to load tutor sessions:', err);
    }
  };

  // Auth Handlers
  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    try {
      const res = await fetch(getApiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();

      if (!res.ok || data.status !== 'success') {
        setAuthError(data.message || 'Registration failed.');
        return;
      }

      // BUG 1 FIX: Registration MUST NOT automatically log in or save a token/session!
      setName('');
      setPassword('');
      setAuthSuccess('Account created successfully. Please sign in.');
      setAuthMode('login');
    } catch (err) {
      setAuthError(`Connection error: ${err.message}`);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    // BUG 2 FIX: Clear old dashboard state FIRST before setting new token
    clearAllDashboardState();

    try {
      const res = await fetch(getApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok || data.status !== 'success') {
        setAuthError(data.message || 'Login failed.');
        return;
      }

      localStorage.setItem('token', data.token);
      setToken(data.token);
      setUser(data.user);
      setPassword('');

      // Fetch fresh dashboard data strictly for the newly logged-in user
      await fetchUserProfile(data.token);
      await fetchUserDocuments(data.token);
      await fetchUserProgress(data.token);
      await fetchGoalHistory(data.token);
      await fetchTutorSessions(data.token);
    } catch (err) {
      setAuthError(`Connection error: ${err.message}`);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
    clearAllDashboardState();
    setAuthError('');
    setAuthSuccess('');
    setAuthMode('login');
  };

  // Document Upload Handler
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setDocError('');
    setDocSuccess('');

    if (!fileToUpload) {
      setDocError('Please select a PDF file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('file', fileToUpload);
    setUploading(true);

    try {
      const res = await fetch(getApiUrl('/api/documents/upload'), {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || data.status !== 'success') {
        setDocError(data.message || 'Upload failed.');
        return;
      }

      setDocSuccess(`"${data.document.title}" uploaded & split into ${data.document.chunkCount} vector-embedded chunks!`);
      setFileToUpload(null);
      e.target.reset();
      await fetchUserDocuments(token);
    } catch (err) {
      setDocError(`Upload error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  // Inspect Chunks Handler
  const handleViewChunks = async (docId) => {
    setDocError('');
    try {
      const res = await fetch(getApiUrl(`/api/documents/${docId}`), {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setSelectedDoc(data.document);
      }
    } catch (err) {
      setDocError(`Error loading document: ${err.message}`);
    }
  };

  // Delete Document Handler
  const handleDeleteDocument = async (docId) => {
    if (!window.confirm('Are you sure you want to delete this document and its vector chunks?')) return;

    try {
      const res = await fetch(getApiUrl(`/api/documents/${docId}`), {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();

      if (res.ok && data.status === 'success') {
        setDocSuccess('Document deleted successfully.');
        if (selectedDoc?.id === docId) setSelectedDoc(null);
        if (activeAssessment?.documentId === docId) setActiveAssessment(null);
        await fetchUserDocuments(token);
        await fetchUserProgress(token);
      } else {
        setDocError(data.message || 'Failed to delete document.');
      }
    } catch (err) {
      setDocError(`Error deleting document: ${err.message}`);
    }
  };

  // Phase 3: Semantic Search Handler
  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    setSearchError('');
    setSearchResults(null);

    const queryText = searchQuery.trim();
    if (!queryText) {
      setSearchError('Please enter a search query.');
      return;
    }

    setSearchLoading(true);

    try {
      const res = await fetch(getApiUrl('/api/search'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ query: queryText, limit: 5 }),
      });

      const data = await res.json();

      if (res.ok && data.status === 'success') {
        setSearchResults(data.data);
      } else {
        setSearchError(data.message || 'Search request failed.');
      }
    } catch (err) {
      setSearchError(`Search error: ${err.message}`);
    } finally {
      setSearchLoading(false);
    }
  };

  // Phase 4: RAG Chat Handler
  const handleChatSubmit = async (e) => {
    e.preventDefault();
    setChatError('');

    const userQuestion = chatInput.trim();
    if (!userQuestion) {
      setChatError('Please enter a question for the AI Assistant.');
      return;
    }

    setChatMessages((prev) => [
      ...prev,
      { id: Date.now(), sender: 'user', text: userQuestion, sources: [] },
    ]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch(getApiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ message: userQuestion }),
      });

      const data = await res.json();

      if (res.ok && data.status === 'success') {
        setChatMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: 'ai',
            text: data.data.answer,
            sources: data.data.sources || [],
          },
        ]);
      } else {
        setChatError(data.message || 'Failed to generate AI response.');
      }
    } catch (err) {
      setChatError(`Chat error: ${err.message}`);
    } finally {
      setChatLoading(false);
    }
  };

  // Phase 5: Assessment Handlers
  const handleGenerateAssessment = async (targetDocId = null) => {
    if (testLoading) return;
    setTestError('');
    setEvalFeedback(null);
    setTestLoading(true);

    try {
      const res = await fetch(getApiUrl('/api/assessments/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ documentId: targetDocId }),
      });

      const data = await res.json();

      if (res.ok && data.status === 'success') {
        setActiveAssessment({
          ...data.data,
          answeredCount: 0,
        });
        setTestAnswer('');
        if (data.data.mainTopic) {
          setDismissedTopics((prev) => prev.filter((t) => t !== data.data.mainTopic));
        }
        fetchUserProgress(token);
      } else {
        setTestError(data.message || 'Failed to generate assessment.');
      }
    } catch (err) {
      setTestError(`Assessment error: ${err.message}`);
    } finally {
      setTestLoading(false);
    }
  };

  const handleAnswerSubmit = async (e) => {
    e.preventDefault();
    if (!testAnswer.trim() || !activeAssessment || !activeAssessment.currentQuestion || testLoading) return;
    setTestError('');
    setEvalFeedback(null);
    setTestLoading(true);

    try {
      const res = await fetch(getApiUrl(`/api/assessments/${activeAssessment.assessmentId}/answer`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ questionId: activeAssessment.currentQuestion.id, userAnswer: testAnswer }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setEvalFeedback(data.data);
        setTestAnswer('');
        fetchUserProgress(token);

        const nextRes = await fetch(getApiUrl(`/api/assessments/${activeAssessment.assessmentId}/next`), {
          headers: { 'Authorization': `Bearer ${token}` },
        });
        const nextData = await nextRes.json();
        if (nextRes.ok && nextData.status === 'success') {
          setActiveAssessment(nextData.data);
        }
      } else {
        setTestError(data.message || 'Failed to submit answer.');
      }
    } catch (err) {
      setTestError(`Submission error: ${err.message}`);
    } finally {
      setTestLoading(false);
    }
  };

  // Phase 6: Gap Analysis Handler
  const handleGoalSubmit = async (e, customGoal = null) => {
    if (e) e.preventDefault();
    const targetGoal = customGoal || goalInput.trim();
    if (!targetGoal) return;

    setGapError('');
    setGapLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/gaps/analyze'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ goalText: targetGoal }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setGapAnalysis(data.data);
        if (!customGoal) setGoalInput('');
        fetchGoalHistory(token);
      }
    } catch (err) {
      setGapError(`Gap error: ${err.message}`);
    } finally {
      setGapLoading(false);
    }
  };

  // Phase 7: Personalized AI Tutor Handlers
  const handleStartTutor = async (topicToLearn) => {
    if (!topicToLearn || tutorLoading) return;
    setTutorError('');
    setTutorLoading(true);

    try {
      const res = await fetch(getApiUrl('/api/tutor/start'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ topic: topicToLearn }),
      });

      const data = await res.json();

      if (!res.ok || data.status !== 'success') {
        setTutorError(data.message || 'Failed to start AI Tutor session.');
        return;
      }

      setActiveTutorSession(data.data);
      setTutorTopicInput('');
      setTutorFollowUp('');
      if (data.data.sessionId) {
        setDismissedTutorSessions((prev) => prev.filter((id) => id !== data.data.sessionId));
      }
      fetchTutorSessions(token);

      setTimeout(() => {
        document.getElementById('tutor-widget')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (err) {
      setTutorError(`Tutor error: ${err.message}`);
    } finally {
      setTutorLoading(false);
    }
  };

  const handleTutorFollowUpSubmit = async (e) => {
    e.preventDefault();
    if (!tutorFollowUp.trim() || !activeTutorSession || tutorLoading) return;

    const userQ = tutorFollowUp.trim();
    setTutorFollowUp('');
    setTutorLoading(true);

    setActiveTutorSession((prev) => ({
      ...prev,
      messages: [...prev.messages, { id: Date.now(), sender: 'user', text: userQ }],
    }));

    try {
      const res = await fetch(getApiUrl(`/api/tutor/${activeTutorSession.sessionId}/chat`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ message: userQ }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setActiveTutorSession((prev) => ({
          ...prev,
          messages: [...prev.messages, { id: data.data.messageId, sender: 'tutor', text: data.data.text }],
        }));
      }
    } catch (err) {
      setTutorError(`Follow-up error: ${err.message}`);
    } finally {
      setTutorLoading(false);
    }
  };

  const handlePracticeAnswerSubmit = async (qId) => {
    const answerVal = tutorPracticeAns[qId];
    if (!answerVal || !answerVal.trim() || !activeTutorSession || tutorLoading) return;

    setTutorLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/tutor/${activeTutorSession.sessionId}/practice`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ questionId: qId, userAnswer: answerVal.trim() }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setTutorFeedbackMap((prev) => ({ ...prev, [qId]: data.data }));
        fetchUserProgress(token);
        handleResumeTutorSession(activeTutorSession.sessionId);
      }
    } catch (err) {
      setTutorError(`Practice error: ${err.message}`);
    } finally {
      setTutorLoading(false);
    }
  };

  const handleResumeTutorSession = async (sId) => {
    setTutorLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/tutor/${sId}`), {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setActiveTutorSession(data.data);
        setDismissedTutorSessions((prev) => prev.filter((id) => id !== sId));
        setTimeout(() => {
          document.getElementById('tutor-widget')?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    } catch (err) {
      setTutorError(`Resume error: ${err.message}`);
    } finally {
      setTutorLoading(false);
    }
  };

  const formatBytes = (bytes) => {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const visibleTutorSessions = tutorSessionsList.filter((s) => !dismissedTutorSessions.includes(s.id));

  return (
    <div className="app-container">
      {/* High-Contrast Top Navigation Header */}
      <header className="app-header">
        <h1 className="app-title">🧠 Knowledge OS</h1>
        {user && (
          <div className="user-badge-header">
            <span>Welcome, <strong>{user.name}</strong></span>
            <button className="btn btn-danger btn-sm" onClick={handleLogout}>Logout</button>
          </div>
        )}
      </header>

      {user ? (
        <main>
          {/* 1. MODULE 1 (TOP): PDF / Knowledge Ingestion */}
          <div className="card" style={{ borderTop: '4px solid #2563eb' }}>
            <h2>📄 Knowledge Ingestion (PDF Upload)</h2>
            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.94rem' }}>
              Upload PDF documents to extract text, build vector embeddings, and enable AI features.
            </p>

            {docError && <div className="alert alert-danger">{docError}</div>}
            {docSuccess && <div className="alert alert-success">{docSuccess}</div>}

            <form onSubmit={handleUploadSubmit} style={{ marginTop: '1rem' }}>
              <div className="form-group">
                <label htmlFor="pdfFile">Select PDF File (Max 10MB)</label>
                <input
                  id="pdfFile"
                  type="file"
                  accept="application/pdf"
                  className="form-input"
                  onChange={(e) => setFileToUpload(e.target.files[0])}
                  disabled={uploading}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={uploading}>
                {uploading ? 'Uploading & Processing PDF...' : 'Upload & Process PDF'}
              </button>
            </form>

            {/* Ingested Documents List */}
            <div style={{ marginTop: '2rem', borderTop: '1.5px solid var(--border-color)', paddingTop: '1.25rem', textAlign: 'left' }}>
              <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.1rem', color: '#0f172a' }}>📚 Uploaded Documents ({documents.length})</h3>

              {documents.length === 0 ? (
                <p style={{ fontStyle: 'italic', fontSize: '0.92rem', margin: 0, color: 'var(--text-light)' }}>
                  No documents uploaded yet. Upload a PDF file above to get started!
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      style={{
                        background: '#ffffff',
                        border: '1.5px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        padding: '0.9rem 1.15rem',
                        display: 'flex',
                        justify: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                        boxShadow: 'var(--shadow-sm)',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: '220px' }}>
                        <h4 style={{ margin: '0 0 0.25rem 0', color: 'var(--primary)', fontSize: '1.02rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          📄 {doc.title || doc.filename}
                        </h4>
                        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                          Size: <strong style={{ color: '#0f172a' }}>{formatBytes(doc.fileSize)}</strong> | Pages: <strong style={{ color: '#0f172a' }}>{doc.pageCount}</strong> | Chunks: <strong style={{ color: '#0f172a' }}>{doc.chunkCount}</strong> | Uploaded: <strong style={{ color: '#0f172a' }}>{new Date(doc.createdAt).toLocaleDateString()}</strong>
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => handleViewChunks(doc.id)}>
                          Inspect Chunks
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteDocument(doc.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chunk Inspector Panel */}
            {selectedDoc && (
              <div style={{ marginTop: '1.5rem', background: '#f8fafc', border: '1.5px solid var(--primary)', borderRadius: 'var(--radius-md)', padding: '1.25rem', textAlign: 'left' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h4 style={{ margin: 0, color: 'var(--primary)', fontSize: '1.05rem' }}>
                    🔍 Inspect Chunks: {selectedDoc.title} ({selectedDoc.chunks?.length || 0} chunks)
                  </h4>
                  <button className="btn btn-secondary btn-sm" onClick={() => setSelectedDoc(null)}>Close Inspector</button>
                </div>
                <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                  {selectedDoc.chunks?.map((c) => (
                    <div key={c.id} style={{ background: '#ffffff', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: '0.85rem', marginBottom: '0.5rem', fontSize: '0.88rem' }}>
                      <div style={{ fontWeight: '700', color: 'var(--primary)', marginBottom: '0.3rem' }}>
                        Chunk #{c.chunkIndex} {c.pageNumber ? `(Page ${c.pageNumber})` : ''}
                      </div>
                      <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'monospace', color: '#0f172a', background: '#f1f5f9', padding: '0.65rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}>{c.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2. MODULE 2: Semantic Vector Search */}
          <div className="card" style={{ borderTop: '4px solid #0284c7' }}>
            <h2>🔍 Semantic Vector Search</h2>
            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.94rem' }}>
              Perform vector similarity search across your ingested document chunks using embeddings.
            </p>

            {searchError && <div className="alert alert-danger">{searchError}</div>}

            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.75rem' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Enter a concept or question (e.g. 'What is a REST API?')..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                disabled={searchLoading}
                style={{ flex: 1 }}
                required
              />
              <button type="submit" className="btn btn-primary" disabled={searchLoading} style={{ background: '#0284c7', borderColor: '#0369a1', width: 'auto' }}>
                {searchLoading ? 'Searching Vectors...' : 'Search Vectors'}
              </button>
            </form>

            {/* Search Results Display */}
            {searchResults && (
              <div style={{ marginTop: '1.5rem', textAlign: 'left' }}>
                {searchResults.results && searchResults.results.length > 0 ? (
                  <div>
                    <h4 style={{ margin: '0 0 0.85rem 0', color: '#0369a1', fontSize: '1.05rem' }}>
                      Found {searchResults.resultCount} matching chunk{searchResults.resultCount !== 1 ? 's' : ''} for "{searchResults.query}":
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {searchResults.results.map((res) => (
                        <div
                          key={res.chunkId}
                          style={{
                            background: '#ffffff',
                            border: '1.5px solid var(--border-color)',
                            borderRadius: 'var(--radius-md)',
                            padding: '1rem',
                            boxShadow: 'var(--shadow-sm)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', alignItems: 'center' }}>
                            <span style={{ fontWeight: '700', color: '#0284c7', fontSize: '0.9rem' }}>
                              📄 {res.document?.title || 'Document'} (Chunk #{res.chunkIndex}{res.pageNumber ? `, Page ${res.pageNumber}` : ''})
                            </span>
                            <span className="badge badge-success">
                              Similarity: {(res.similarityScore * 100).toFixed(1)}%
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.88rem', color: '#0f172a', fontFamily: 'monospace', whiteSpace: 'pre-wrap', background: '#f8fafc', padding: '0.75rem', borderRadius: 'var(--radius-sm)', border: '1.5px solid #cbd5e1' }}>
                            {res.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="alert alert-info" style={{ margin: 0 }}>
                    No relevant results found.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. MODULE 3: RAG Chat Assistant */}
          <div className="card" style={{ borderTop: '4px solid #4f46e5' }}>
            <h2>🤖 AI Knowledge Assistant (RAG Chat)</h2>
            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.94rem' }}>
              Ask questions grounded strictly in your personal documents with source citations.
            </p>

            {chatError && <div className="alert alert-danger">{chatError}</div>}

            {/* Chat Conversation Thread */}
            <div
              style={{
                background: '#f8fafc',
                border: '1.5px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                padding: '1.25rem',
                maxHeight: '380px',
                overflowY: 'auto',
                marginBottom: '1.25rem',
                textAlign: 'left',
              }}
            >
              {chatMessages.map((msg) => (
                <div key={msg.id} style={{ marginBottom: '1.25rem', textAlign: msg.sender === 'user' ? 'right' : 'left' }}>
                  <div
                    style={{
                      display: 'inline-block',
                      maxWidth: '85%',
                      padding: '0.9rem 1.15rem',
                      borderRadius: 'var(--radius-md)',
                      background: msg.sender === 'user' ? '#4f46e5' : '#ffffff',
                      color: msg.sender === 'user' ? '#ffffff' : '#0f172a',
                      boxShadow: 'var(--shadow-sm)',
                      border: msg.sender === 'user' ? 'none' : '1.5px solid var(--border-color)',
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', fontWeight: '700', display: 'block', marginBottom: '0.3rem', color: msg.sender === 'user' ? '#e0e7ff' : '#4f46e5' }}>
                      {msg.sender === 'user' ? 'You' : '🤖 AI Assistant'}
                    </span>
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.94rem', fontWeight: 450 }}>{msg.text}</p>

                    {/* Distinct High-Contrast Source Citations */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div style={{ marginTop: '0.85rem', paddingTop: '0.6rem', borderTop: '1.5px dashed #cbd5e1' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '0.4rem' }}>
                          📚 Sources Used:
                        </span>
                        {msg.sources.map((src, idx) => (
                          <div key={idx} style={{ fontSize: '0.8rem', background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '0.4rem 0.7rem', borderRadius: '6px', marginBottom: '0.35rem', color: '#0f172a' }}>
                            <strong style={{ color: '#4f46e5' }}>{src.documentTitle}</strong>{src.pageNumber ? ` (Page ${src.pageNumber})` : ''} | Match: <span style={{ color: '#059669', fontWeight: '700' }}>{(src.similarityScore * 100).toFixed(1)}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div style={{ textAlign: 'left', fontStyle: 'italic', color: 'var(--primary)', fontWeight: '600', padding: '0.5rem 0' }}>
                  🤖 AI Assistant is searching your documents and synthesizing a grounded answer...
                </div>
              )}
            </div>

            {/* Question Input Form */}
            <form onSubmit={handleChatSubmit} style={{ display: 'flex', gap: '0.75rem' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Ask a question about your documents (e.g. 'What is a REST API?')..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={chatLoading}
                style={{ flex: 1 }}
                required
              />
              <button type="submit" className="btn btn-primary" disabled={chatLoading} style={{ background: '#4f46e5', borderColor: '#4338ca', width: 'auto' }}>
                {chatLoading ? 'Thinking...' : 'Ask AI'}
              </button>
            </form>
          </div>

          {/* 4. MODULE 4: Knowledge Assessment & Score */}
          <div className="card" style={{ borderTop: '4px solid #059669' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>🏆 Knowledge Assessment & Score</h2>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontWeight: '600' }}>Overall Knowledge Score</span>
                <div style={{ fontSize: '1.9rem', fontWeight: '700', color: 'var(--success)' }}>
                  {progressData.overallScore}%
                </div>
              </div>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', textAlign: 'left', margin: '0 0 1.25rem 0' }}>
              Select an uploaded document below to generate an assessment. Knowledge score starts strictly at <strong>0%</strong> and increases based on demonstrated performance.
            </p>

            {/* Main Topic Progress Breakdown with Dismiss/Hide X Button */}
            {progressData.topics && progressData.topics.filter((t) => !dismissedTopics.includes(t.topic)).length > 0 && (
              <div style={{ textAlign: 'left', marginTop: '1rem', marginBottom: '1.5rem' }}>
                <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '1.02rem', color: '#0f172a' }}>Main Topic Mastery Cards</h4>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  {progressData.topics
                    .filter((t) => !dismissedTopics.includes(t.topic))
                    .map((t, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: '#ffffff',
                          border: '1.5px solid var(--success)',
                          borderRadius: 'var(--radius-md)',
                          padding: '0.65rem 1.1rem',
                          fontSize: '0.9rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          boxShadow: 'var(--shadow-sm)',
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: '700', color: 'var(--primary)' }}>{t.topic}</span>: <span style={{ color: 'var(--success)', fontWeight: '700' }}>{t.masteryScore}%</span> ({t.questionsAnswered} Qs)
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={tutorLoading}
                          style={{ fontSize: '0.8rem', padding: '0.25rem 0.6rem' }}
                          onClick={() => handleStartTutor(t.topic)}
                        >
                          {tutorLoading ? 'Starting tutor...' : '👨‍🏫 AI Tutor'}
                        </button>
                        <button
                          type="button"
                          title="Hide/Dismiss topic card (preserves all data)"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--danger)',
                            fontWeight: 'bold',
                            fontSize: '0.95rem',
                            cursor: 'pointer',
                            padding: '0 0.2rem',
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            setDismissedTopics((prev) => [...prev, t.topic]);
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {testError && <div className="alert alert-danger">{testError}</div>}

            {evalFeedback && (
              <div className={`alert ${evalFeedback.isCorrect ? 'alert-success' : 'alert-danger'}`}>
                <strong>Evaluation Result:</strong> {evalFeedback.isCorrect ? '✅ Correct' : '⚠️ Keep Practicing'} ({evalFeedback.scoreEarned}% score earned)
                <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.88rem' }}>{evalFeedback.feedback}</p>
              </div>
            )}

            {/* Document Selection & Take Assessment List */}
            {!activeAssessment && (
              <div style={{ textAlign: 'left', marginTop: '1.25rem', borderTop: '1.5px solid var(--border-color)', paddingTop: '1rem' }}>
                <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '1.02rem', color: '#0f172a' }}>Select Document to Assess</h4>

                {documents.length === 0 ? (
                  <p style={{ fontStyle: 'italic', fontSize: '0.92rem', margin: 0, color: 'var(--text-light)' }}>
                    No uploaded documents available. Upload a PDF first to take an assessment.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {documents.map((doc) => {
                      const cleanName = doc.title.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim();
                      return (
                        <div
                          key={doc.id}
                          style={{
                            background: '#ffffff',
                            border: '1.5px solid var(--border-color)',
                            borderRadius: 'var(--radius-md)',
                            padding: '0.85rem 1.1rem',
                            display: 'flex',
                            justify: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '0.5rem',
                            boxShadow: 'var(--shadow-sm)',
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: '0.98rem', color: '#0f172a' }}>📄 {doc.title}</strong>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block' }}>
                              Main Topic: <strong>{cleanName}</strong> | {doc.chunkCount} Chunks
                            </span>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={testLoading}
                            style={{ background: 'var(--success)', borderColor: 'var(--success-hover)' }}
                            onClick={() => handleGenerateAssessment(doc.id)}
                          >
                            {testLoading ? 'Generating assessment...' : 'Take Assessment'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Active Test Runner */}
            {activeAssessment && (
              <div style={{ background: '#f8fafc', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.25rem', textAlign: 'left', marginTop: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#0f172a' }}>{activeAssessment.title}</h3>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span className="badge badge-pending">
                      {activeAssessment.status === 'COMPLETED' ? 'Completed' : `Question ${(activeAssessment.answeredCount || 0) + (activeAssessment.currentQuestion ? 1 : 0)} of ${activeAssessment.totalQuestions}`}
                    </span>
                    <button className="btn btn-secondary btn-sm" onClick={() => setActiveAssessment(null)}>
                      Close / Exit Assessment
                    </button>
                  </div>
                </div>

                {activeAssessment.status === 'COMPLETED' || !activeAssessment.currentQuestion ? (
                  <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
                    <h3 style={{ color: 'var(--success)', fontSize: '1.3rem' }}>🎉 Assessment Completed!</h3>
                    <p style={{ fontSize: '1.05rem', color: '#0f172a' }}>Your Final Score for <strong>{activeAssessment.mainTopic || 'Main Topic'}</strong>: <strong>{activeAssessment.finalScore || activeAssessment.currentScore}%</strong></p>
                    <button className="btn btn-primary" onClick={() => setActiveAssessment(null)}>
                      Close Assessment
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleAnswerSubmit}>
                    <div style={{ marginBottom: '0.75rem' }}>
                      <span className="badge badge-success" style={{ fontSize: '0.78rem', marginBottom: '0.4rem', display: 'inline-block' }}>
                        Main Topic: {activeAssessment.currentQuestion.topic}
                      </span>
                      <h4 style={{ margin: '0.4rem 0', color: 'var(--primary)', fontSize: '1.1rem' }}>
                        Q: {activeAssessment.currentQuestion.questionText}
                      </h4>
                    </div>

                    <div className="form-group">
                      <label htmlFor="testAns">Your Answer</label>
                      <textarea
                        id="testAns"
                        className="form-input"
                        rows={3}
                        placeholder="Type your detailed answer here..."
                        value={testAnswer}
                        onChange={(e) => setTestAnswer(e.target.value)}
                        disabled={testLoading}
                        required
                      />
                    </div>

                    <button type="submit" className="btn btn-primary" disabled={testLoading}>
                      {testLoading ? 'Evaluating Answer...' : 'Submit & Evaluate Answer'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* 5. MODULE 5: Knowledge Gap Analysis */}
          <div className="card" style={{ borderTop: '4px solid #7c3aed' }}>
            <h2>🎯 Knowledge Gap Analysis</h2>
            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.94rem' }}>
              Enter a learning goal to compare AI-extracted topics against your demonstrated test progress.
            </p>
            {gapError && <div className="alert alert-danger">{gapError}</div>}
            <form onSubmit={handleGoalSubmit} style={{ display: 'flex', gap: '0.75rem' }}>
              <input type="text" className="form-input" placeholder="Enter your learning goal..." value={goalInput} onChange={(e) => setGoalInput(e.target.value)} disabled={gapLoading} style={{ flex: 1 }} required />
              <button type="submit" className="btn btn-primary" disabled={gapLoading} style={{ background: '#7c3aed', borderColor: '#6d28d9', width: 'auto' }}>
                {gapLoading ? 'Analyzing...' : 'Analyze Gaps'}
              </button>
            </form>

            {gapAnalysis && (
              <div style={{ marginTop: '1.5rem', textAlign: 'left' }}>
                <div style={{ background: '#f8fafc', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.25rem' }}>
                  <h3 style={{ margin: '0 0 0.75rem 0', color: '#6d28d9', fontSize: '1.15rem' }}>Goal: "{gapAnalysis.goalText}"</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {gapAnalysis.gaps.map((gap) => (
                      <div key={gap.id} style={{ background: '#ffffff', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', boxShadow: 'var(--shadow-sm)' }}>
                        <div>
                          <strong style={{ fontSize: '1.02rem', color: '#0f172a' }}>#{gap.priorityOrder} {gap.topic}</strong> (Score: <span style={{ fontWeight: '700', color: '#7c3aed' }}>{gap.currentScore}%</span>)
                          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>{gap.recommendation}</p>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={tutorLoading}
                          onClick={() => handleStartTutor(gap.topic)}
                          style={{ background: '#ea580c', borderColor: '#c2410c' }}
                        >
                          {tutorLoading ? 'Starting tutor...' : 'Learn with AI Tutor'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 6. MODULE 6 (BOTTOM): Personalized AI Tutor */}
          <div id="tutor-widget" className="card" style={{ borderTop: '4px solid #ea580c' }}>
            <h2>👨‍🏫 Personalized AI Tutor</h2>
            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.94rem' }}>
              Select a topic gap to receive step-by-step explanations, real-world examples, interactive Q&A, and practice question evaluation.
            </p>

            {tutorError && <div className="alert alert-danger">{tutorError}</div>}

            {tutorLoading && !activeTutorSession && (
              <div className="alert alert-info">
                👨‍🏫 Starting AI Tutor session and generating lesson content...
              </div>
            )}

            {!activeTutorSession && (
              <div style={{ marginTop: '1rem', textAlign: 'left' }}>
                <form onSubmit={(e) => { e.preventDefault(); handleStartTutor(tutorTopicInput); }} style={{ display: 'flex', gap: '0.75rem' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Enter topic to learn with AI Tutor (e.g. 'Kubernetes Pods')..."
                    value={tutorTopicInput}
                    onChange={(e) => setTutorTopicInput(e.target.value)}
                    disabled={tutorLoading}
                    style={{ flex: 1 }}
                    required
                  />
                  <button type="submit" className="btn btn-primary" disabled={tutorLoading} style={{ background: '#ea580c', borderColor: '#c2410c', width: 'auto' }}>
                    {tutorLoading ? 'Starting tutor...' : 'Start AI Tutor'}
                  </button>
                </form>

                {visibleTutorSessions.length > 0 && (
                  <div style={{ marginTop: '1.25rem' }}>
                    <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '1.02rem', color: '#0f172a' }}>Resume Tutor Sessions ({visibleTutorSessions.length})</h4>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {visibleTutorSessions.map((s) => (
                        <div
                          key={s.id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            background: '#f1f5f9',
                            border: '1.5px solid #cbd5e1',
                            borderRadius: 'var(--radius-sm)',
                            padding: '0.4rem 0.7rem',
                            fontSize: '0.88rem',
                          }}
                        >
                          <button
                            type="button"
                            disabled={tutorLoading}
                            onClick={() => handleResumeTutorSession(s.id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#0f172a',
                              cursor: 'pointer',
                              padding: 0,
                              fontWeight: '700',
                              fontSize: '0.88rem',
                            }}
                          >
                            📖 {s.topic} (Score: <span style={{ color: '#ea580c' }}>{s.currentScore}%</span>)
                          </button>
                          <button
                            type="button"
                            title="Hide/Dismiss session (preserves all data in PostgreSQL)"
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--danger)',
                              fontWeight: 'bold',
                              fontSize: '0.9rem',
                              cursor: 'pointer',
                              padding: '0 0.2rem',
                              lineHeight: 1,
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setDismissedTutorSessions((prev) => [...prev, s.id]);
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTutorSession && (
              <div style={{ background: '#fff7ed', border: '1.5px solid #fdba74', borderRadius: 'var(--radius-md)', padding: '1.25rem', textAlign: 'left', marginTop: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h3 style={{ margin: 0, color: '#c2410c', fontSize: '1.2rem' }}>
                    📖 Topic: {activeTutorSession.topic}
                  </h3>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span className="badge badge-success">Mastery: {activeTutorSession.currentScore}%</span>
                    <button className="btn btn-secondary btn-sm" onClick={() => setActiveTutorSession(null)}>Close Session</button>
                  </div>
                </div>

                <div style={{ background: '#ffffff', border: '1.5px solid #fed7aa', borderRadius: 'var(--radius-md)', padding: '1rem', maxHeight: '350px', overflowY: 'auto', marginBottom: '1.25rem' }}>
                  {activeTutorSession.messages.map((m) => (
                    <div key={m.id} style={{ marginBottom: '1rem', textAlign: m.sender === 'user' ? 'right' : 'left' }}>
                      <div style={{ display: 'inline-block', maxWidth: '85%', padding: '0.85rem 1.1rem', borderRadius: 'var(--radius-md)', background: m.sender === 'user' ? '#ea580c' : '#f8fafc', color: m.sender === 'user' ? '#ffffff' : '#0f172a', border: m.sender === 'user' ? 'none' : '1.5px solid #cbd5e1' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: '700', display: 'block', marginBottom: '0.2rem', color: m.sender === 'user' ? '#ffedd5' : '#c2410c' }}>
                          {m.sender === 'user' ? 'You (Student)' : '🤖 AI Tutor'}
                        </span>
                        <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.94rem' }}>{m.text}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleTutorFollowUpSubmit} style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ask AI Tutor a follow-up question..."
                    value={tutorFollowUp}
                    onChange={(e) => setTutorFollowUp(e.target.value)}
                    disabled={tutorLoading}
                    style={{ flex: 1 }}
                    required
                  />
                  <button type="submit" className="btn btn-primary" disabled={tutorLoading} style={{ background: '#ea580c', borderColor: '#c2410c', width: 'auto' }}>
                    {tutorLoading ? 'Thinking...' : 'Ask Follow-up'}
                  </button>
                </form>

                <div style={{ borderTop: '2px dashed #fed7aa', paddingTop: '1rem' }}>
                  <h4 style={{ color: '#c2410c', margin: '0 0 0.75rem 0', fontSize: '1.05rem' }}>✍️ Practice Questions</h4>
                  {activeTutorSession.practiceQuestions.map((pq, idx) => (
                    <div key={pq.id} style={{ background: '#ffffff', border: '1.5px solid #fed7aa', borderRadius: 'var(--radius-md)', padding: '1rem', marginBottom: '1rem' }}>
                      <p style={{ margin: '0 0 0.5rem 0', fontWeight: '700', color: '#0f172a' }}>
                        Practice #{idx + 1}: {pq.questionText}
                      </p>

                      {pq.userAnswer ? (
                        <div>
                          <p style={{ margin: '0 0 0.4rem 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                            <strong>Your Answer:</strong> {pq.userAnswer}
                          </p>
                          <div className={`alert ${pq.isCorrect ? 'alert-success' : 'alert-danger'}`} style={{ margin: 0, padding: '0.6rem 0.8rem', fontSize: '0.88rem' }}>
                            <strong>Result:</strong> {pq.isCorrect ? '✅ Correct' : '⚠️ Keep Practicing'} ({pq.scoreEarned}% score earned)
                            <p style={{ margin: '0.2rem 0 0 0' }}>{pq.feedback}</p>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="form-group" style={{ marginBottom: '0.5rem' }}>
                            <textarea
                              className="form-input"
                              rows={2}
                              placeholder="Type your answer to this practice question..."
                              value={tutorPracticeAns[pq.id] || ''}
                              onChange={(e) => setTutorPracticeAns({ ...tutorPracticeAns, [pq.id]: e.target.value })}
                              disabled={tutorLoading}
                            />
                          </div>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => handlePracticeAnswerSubmit(pq.id)}
                            disabled={tutorLoading || !tutorPracticeAns[pq.id]}
                          >
                            Submit Practice Answer
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>
      ) : (
        /* High-Contrast Auth Screen */
        <main className="auth-container card">
          <div className="tab-switcher">
            <button className={`tab-button ${authMode === 'login' ? 'active' : ''}`} onClick={() => { setAuthMode('login'); setAuthError(''); setAuthSuccess(''); }}>Sign In</button>
            <button className={`tab-button ${authMode === 'register' ? 'active' : ''}`} onClick={() => { setAuthMode('register'); setAuthError(''); setAuthSuccess(''); }}>Register</button>
          </div>

          {authError && <div className="alert alert-danger">{authError}</div>}
          {authSuccess && <div className="alert alert-success">{authSuccess}</div>}

          <form onSubmit={authMode === 'register' ? handleRegister : handleLogin}>
            {authMode === 'register' && (
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input id="name" type="text" className="form-input" placeholder="Enter your name" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
            )}
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input id="email" type="email" className="form-input" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" className="form-input" placeholder="Minimum 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary">{authMode === 'register' ? 'Create Account' : 'Sign In'}</button>
          </form>
        </main>
      )}
    </div>
  );
}

export default App;
