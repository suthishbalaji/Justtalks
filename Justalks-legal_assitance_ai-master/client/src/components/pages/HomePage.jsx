import { useState, useEffect } from 'react';
import styles from '../styles/home.module.css';
import { Moon, Sun, Send, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ChatSessionsSidebar from './chat_slidebar';
import api from '../api';
import { Link } from "react-router-dom";

const titles = [
  'Case Explorer',
  'Legal Analyst',
  'Legal Architect',
  'Evidence Visualizer',
  'Justice Seeker'
];

const randomTitle = titles[Math.floor(Math.random() * titles.length)];

function HomePage() {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isDarkTheme, setIsDarkTheme] = useState(false);
    const [inputMessage, setInputMessage] = useState('');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [chatSessions, setChatSessions] = useState([]);
    const [isSessionsLoading, setIsSessionsLoading] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem("token");
        setIsAuthenticated(!!token);
        
        if (token) {
            fetchChatSessions();
        }
    }, []);

    const fetchChatSessions = async () => {
        setIsSessionsLoading(true);
        try {
            const token = localStorage.getItem('token');
            const response = await api.get('/chat/sessions');
            setChatSessions(response.data);
        } catch (error) {
            console.error('Error fetching chat sessions:', error);
        } finally {
            setIsSessionsLoading(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("currentChatId"); 
        setIsAuthenticated(false);
        window.location.reload();
    };

    const toggleTheme = () => setIsDarkTheme(!isDarkTheme);
    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    const handleSendMessage = async () => {
        if (inputMessage.trim() && isAuthenticated) {
            try {
                const newChatId = await handleCreateRoom();
                if (newChatId) {
                    navigate(`/chat/${newChatId}`);
                    setInputMessage('');
                }
            } catch (error) {
                console.error('Error creating chat:', error.response?.data || error.message);
            }
        }
    };

    
    const handleCreateRoom = async () => {
        try {
            const token = localStorage.getItem('token');
            
            if (!token) {
                console.error('No authentication token found');
                throw new Error('Authentication required');
            }
            
            const response = await api.post('/chat/create', { title: 'New Chat' });
            console.log('Server response:', response.data);
            
          
            if (!response.data || !response.data.chatId) {
                console.error('Invalid response structure:', response.data);
                throw new Error('Invalid server response');
            }
            
           
            await fetchChatSessions();
            
            return response.data.chatId;
        } catch (error) {
            console.error('Error creating chat room:', error);
           
            throw error;
        }
    };

    
    const handleJoinRoom = async (chatId) => {
        try {
            if (!chatId) {
                console.error('Invalid chatId provided');
                return false;
            }
            
            localStorage.setItem('currentChatId', chatId);
            
            
            const chatExists = chatSessions.some(session => session.chatId === chatId);
            if (!chatExists) {
                console.warn('Chat session not found in current sessions list');
                
                await fetchChatSessions();
            }
            
            return true;

        } catch (error) {
            console.error('Error joining chat room:', error);
            return false;
        }
    };

    const RenameTitle = async (chatId, newTitle) => {
        try {
            if (!chatId) {
                console.error('Invalid chatId provided');
                throw new Error('Invalid chat ID');
            }
            
            if (!newTitle || !newTitle.trim()) {
                console.error('Invalid title provided');
                throw new Error('Title cannot be empty');
            }
            
            const token = localStorage.getItem('token');
            if (!token) {
                console.error('No authentication token found');
                throw new Error('Authentication required');
            }
            
            console.log('Renaming chat:', chatId, 'to:', newTitle);
            
            const response = await api.put(
                `api/chat/${chatId}/title`, 
                { title: newTitle.trim() });
            
            console.log('Rename response:', response.data);
            
            // Update local chat sessions state
            setChatSessions(prevSessions => 
                prevSessions.map(session => 
                    session.chatId === chatId 
                        ? { ...session, title: newTitle.trim() }
                        : session
                )
            );
            
            // If this is the current chat, update localStorage
            const currentChatId = localStorage.getItem('currentChatId');
            if (currentChatId === chatId) {
                localStorage.setItem('currentChatId', chatId);
            }
            
            return true;
            
        } catch (error) {
            console.error('Error renaming chat:', error);
            
            // Handle different error types
            if (error.response) {
                // Server responded with error
                const errorMessage = error.response.data?.message || 'Failed to rename chat';
                throw new Error(errorMessage);
            } else if (error.request) {
                // Network error
                throw new Error('Network error. Please check your connection.');
            } else {
                // Other errors
                throw new Error(error.message || 'Failed to rename chat');
            }
        }
    };
    
    const DeleteChat = async (chatId) => {
        try {
            if (!chatId) {
                console.error('Invalid chatId provided');
                throw new Error('Invalid chat ID');
            }
            
            const token = localStorage.getItem('token');
            if (!token) {
                console.error('No authentication token found');
                throw new Error('Authentication required');
            }
            
            console.log('Deleting chat:', chatId);
            
            const response = await api.delete(`/chat/${chatId}`);
            
            console.log('Delete response:', response.data);
            
            setChatSessions(prevSessions => 
                prevSessions.filter(session => session.chatId !== chatId)
            );
                 const currentChatId = localStorage.getItem('currentChatId');
        if (currentChatId === chatId) {
            localStorage.removeItem('currentChatId');
            navigate('/');
        }
        
        return true;
        
    } catch (error) {
        console.error('Error deleting chat:', error);
        
       
        if (error.response) {
           
            const errorMessage = error.response.data?.message || 'Failed to delete chat';
            throw new Error(errorMessage);
        } else if (error.request) {
            
            throw new Error('Network error. Please check your connection.');
        } else {
            
            throw new Error(error.message || 'Failed to delete chat');
        }
    }
};

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    const getTimeGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        else if (hour < 18) return 'Good afternoon';
        else return 'Good evening';
    };

    const formatTimestamp = (timestamp) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffInMinutes = Math.floor((now - date) / (1000 * 60));
        
        if (diffInMinutes < 1) return 'Just now';
        if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
        if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
        if (diffInMinutes < 10080) return `${Math.floor(diffInMinutes / 1440)}d ago`;
        
        return date.toLocaleDateString();
    };

    return (
        <div className={`${styles["theme-wrapper"]} ${isDarkTheme ? styles["dark-theme"] : styles["light-theme"]}`}>
            <div className={styles["floating-particles"]}>
                {[...Array(20)].map((_, i) => {
                    const size = Math.random() * 4 + 2;
                    return (
                        <div
                            key={i}
                            className={styles.particle}
                            style={{
                                '--tx': `${Math.random() * 100 - 50}px`,
                                '--ty': `${Math.random() * 100 - 50}px`,
                                left: `${Math.random() * 100}%`,
                                top: `${Math.random() * 100}%`,
                                width: `${size}px`,
                                height: `${size}px`,
                                animationDuration: `${Math.random() * 10 + 8}s`,
                                animationDelay: `${Math.random() * 5}s`
                            }}
                        />
                    );
                })}
            </div>

            <div className={styles.navbar}>
                <div className={styles["logo-container"]}>
                    <button 
                        className={styles["menu-button"]} 
                        onClick={toggleSidebar}
                        title="Toggle chat sessions"
                    >
                        <Menu size={20} />
                    </button>
                    <div className={styles.logo}>
                        {/* Law motif SVG: Scales of Justice */}
                        <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" style={{verticalAlign:'middle',marginRight:'8px'}}><g fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 4v16m0 0v4m0-4H8m6 0h6"/><path d="M6 12c0 2.5-2 6-4 6s-4-3.5-4-6a4 4 0 1 1 8 0zm20 0c0 2.5-2 6-4 6s-4-3.5-4-6a4 4 0 1 1 8 0z" transform="translate(6 2)"/><circle cx="14" cy="4" r="2"/></g></svg>
                        JustTalks
                    </div>
                </div>
                <div className={styles.navliniks}>
                    <button className={styles["theme-switch"]} onClick={toggleTheme}>
                        {isDarkTheme ? <Sun size={20} style={{ marginRight: '5px' }} /> : <Moon size={20} style={{ marginRight: '5px' }} />}
                        <span>{isDarkTheme ? 'Light' : 'Dark'}</span>
                    </button>
                    <Link to="/community">Community</Link>
                    <Link to="/about">About Us</Link>
                    <Link to="/lawmap">Law Map</Link>
                    <div className={styles["profile-dropdown"]}>
                        <div className={styles["profile-avatar"]}>👤</div>
                        <div className={styles["dropdown-content"]}>
                            <a href="#profile">Profile</a>
                            <a href="#settings">Settings</a>
                            <button onClick={handleLogout} className={styles["logout-btn"]}>Logout</button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sidebar Overlay */}
            {isSidebarOpen && (
                <div 
                    className={`${styles['sidebar-overlay']} ${styles.active}`}
                    onClick={() => setIsSidebarOpen(false)}
                ></div>
            )}

            {/* Chat Sessions Sidebar */}
            <ChatSessionsSidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                onCreateRoom={handleCreateRoom}
                onJoinRoom={handleJoinRoom}
                chatSessions={chatSessions}
                currentChatId={null}
                isSessionsLoading={isSessionsLoading}
                formatTimestamp={formatTimestamp}
                styles={styles}
                onRenameChat={RenameTitle}
                onSessionsChange={fetchChatSessions}
                onDeleteChat={DeleteChat}
            />

            <div className={styles["chat-main-container"]}>
                <div className={styles["chat-header"]}>
                    <p className={styles["chat-title"]}>
                        Welcome back to <strong>JustTalks</strong> — your trusted legal conversation hub.
                    </p>
                    <h2>{getTimeGreeting()}, {randomTitle}!</h2>
                    <p className={styles["day-message"]}>How was your day?</p>
                </div>
                <div className={styles["input-container"]}>
                    <textarea
                        value={inputMessage}
                        onChange={(e) => setInputMessage(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder={!isAuthenticated ? "Error" : "Type your message here..."}
                        className={styles["message-input"]}
                        rows={1}
                        disabled={!isAuthenticated}
                    />
                    <button
                        onClick={handleSendMessage}
                        disabled={!inputMessage.trim() || !isAuthenticated}
                        className={styles["send-button"]}
                        title={"Send message"}
                    >
                        <Send size={20} />
                    </button>
                </div>
            </div>
        </div>
    );
}

export default HomePage;