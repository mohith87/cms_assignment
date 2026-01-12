import { useState, useRef, useEffect } from 'react';
import { supportAPI } from '../utils/api';
import './SupportChat.css';

export default function SupportChat() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        {
            role: 'assistant',
            content: 'Hi! I\'m your CMS Support Assistant. How can I help you today?'
        }
    ]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isAIConfigured, setIsAIConfigured] = useState(null);
    const [sessionId, setSessionId] = useState(() => {
        try {
            const existing = localStorage.getItem('support_session');
            if (existing) return existing;
        } catch (e) {}
        return `session_${Date.now()}`;
    });
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isOpen]);

    // Persist session id
    useEffect(() => {
        try {
            localStorage.setItem('support_session', sessionId);
        } catch (e) {}
    }, [sessionId]);

    // Check backend AI health to avoid unnecessary API errors
    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const res = await supportAPI.checkHealth();
                if (!mounted) return;
                const configured = res.data && res.data.status === 'OK';
                setIsAIConfigured(configured);
            } catch (err) {
                if (!mounted) return;
                setIsAIConfigured(false);
            }
        })();
        return () => { mounted = false; };
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!inputValue.trim() || isLoading) return;

        const userMessage = inputValue.trim();
        setInputValue('');

        // Add user message
        setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
        setIsLoading(true);

        try {
            let responseMessage;

            // If AI is not configured, skip API call and use local fallback immediately
            if (isAIConfigured === false) {
                const lowerMsg = userMessage.toLowerCase();
                if (lowerMsg.includes('program')) responseMessage = "To create a program, go to 'Manage Content' or use the 'Create Program' quick action.";
                else if (lowerMsg.includes('lesson')) responseMessage = "You can edit lessons by clicking on a Program, then selecting 'Edit' on any lesson.";
                else if (lowerMsg.includes('price') || lowerMsg.includes('cost')) responseMessage = "You can set the price of a program in the 'Edit Program' settings.";
                else responseMessage = "I'm a demo assistant. I can help you navigate the CMS. Try asking about programs or lessons!";
            } else {
                // Attempt to call API; if it fails, fallback to local logic
                try {
                    const response = await supportAPI.sendMessage(userMessage, sessionId);
                    responseMessage = response.data.message;
                } catch (apiError) {
                    console.warn('Chat API failed, falling back to local logic:', apiError);
                    const lowerMsg = userMessage.toLowerCase();
                    if (lowerMsg.includes('program')) responseMessage = "To create a program, go to 'Manage Content' or use the 'Create Program' quick action.";
                    else if (lowerMsg.includes('lesson')) responseMessage = "You can edit lessons by clicking on a Program, then selecting 'Edit' on any lesson.";
                    else if (lowerMsg.includes('price') || lowerMsg.includes('cost')) responseMessage = "You can set the price of a program in the 'Edit Program' settings.";
                    else responseMessage = "I'm a demo assistant. I can help you navigate the CMS. Try asking about programs or lessons!";
                }
            }

            // Add assistant response
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: responseMessage
            }]);
        } catch (error) {
            console.error('Chat error:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const toggleChat = () => setIsOpen(!isOpen);

    return (
        <div className="support-chat-widget">
            {isOpen && (
                <div className="chat-window">
                    <div className="chat-header">
                        <h3>🤖 AI Support</h3>
                        {isAIConfigured === false && (
                            <div style={{fontSize:12, color:'#666'}}>AI not configured — using demo responses</div>
                        )}
                        <button className="close-btn" onClick={toggleChat}>✕</button>
                    </div>

                    <div className="chat-messages">
                        {messages.map((msg, index) => (
                            <div key={index} className={`message ${msg.role}`}>
                                {msg.content}
                            </div>
                        ))}
                        {isLoading && (
                            <div className="message assistant">
                                <div className="typing-indicator">
                                    <div className="typing-dot"></div>
                                    <div className="typing-dot"></div>
                                    <div className="typing-dot"></div>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    <form className="chat-input-area" onSubmit={handleSubmit}>
                        <input
                            type="text"
                            className="chat-input"
                            placeholder="Ask for help..."
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            disabled={isLoading}
                        />
                        <button
                            type="submit"
                            className="send-btn"
                            disabled={!inputValue.trim() || isLoading}
                        >
                            ➤
                        </button>
                    </form>
                </div>
            )}

            <button className="chat-toggle-btn" onClick={toggleChat}>
                {isOpen ? '✕' : '💬'}
            </button>
        </div>
    );
}
