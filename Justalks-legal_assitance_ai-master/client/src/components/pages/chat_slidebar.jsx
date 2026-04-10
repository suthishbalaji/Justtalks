import React, { useState } from 'react';
import { Plus, AlertCircle, Ellipsis, Edit2, Trash2, Check, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const ChatSessionsSidebar = ({
  isOpen,
  onClose,
  onCreateRoom,
  onJoinRoom,
  chatSessions,
  currentChatId,
  isSessionsLoading,
  formatTimestamp,
  styles = null,
  onSessionsChange = null,
  onRenameChat,
  onDeleteChat 
}) => {
  const navigate = useNavigate();
  const [isCreatingChat, setIsCreatingChat] = useState(false);
  const [error, setError] = useState(null);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [editingChatId, setEditingChatId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);


  console.log('Sidebar: Chat sessions received:', chatSessions);
  console.log('Sidebar: Number of sessions:', chatSessions.length);
  if (chatSessions.length > 0) {
    console.log('Sidebar: First session structure:', chatSessions[0]);
    console.log('Sidebar: First session chatId:', chatSessions[0].chatId);
  }

 
  const getClassName = (baseClass) => {
    return styles ? styles[baseClass] : baseClass;
  };


  const clearError = () => setError(null);

 
  React.useEffect(() => {
    const handleClick = (e) => {
      if (activeDropdown && !e.target.closest('.dropdown-container')) {
        setActiveDropdown(null);
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [activeDropdown]);
  
  if (!isOpen) return null;

  const createNewChat = async () => {
    if (isCreatingChat) return; 
    
    setIsCreatingChat(true);
    clearError();
    
    try {
      console.log('Sidebar: Creating new chat...');
      const newChatId = await onCreateRoom();
      console.log('Sidebar: Received chatId:', newChatId);
      

      if (!newChatId || newChatId === 'undefined' || newChatId === 'null') {
        throw new Error('Invalid chat ID received from server');
      }
      
   
      if (typeof newChatId !== 'string' && typeof newChatId !== 'number') {
        throw new Error('Chat ID must be a string or number');
      }
      
      console.log('Sidebar: Navigating to chat:', newChatId);
      
      
      onClose();
      
      
      setTimeout(() => {
        navigate(`/chat/${newChatId}`);
      }, 100);
      
     
      if (onSessionsChange) {
        await onSessionsChange();
      }
      
    } catch (error) {
      console.error('Sidebar: Error creating new chat:', error);
      setError(error.message || 'Failed to create new chat. Please try again.');
    } finally {
      setIsCreatingChat(false);
    }
  };


  const joinChatSession = async (chatId) => {
    console.log('Sidebar: joinChatSession called with chatId:', chatId);
    console.log('Sidebar: chatId type:', typeof chatId);
    console.log('Sidebar: chatId value:', chatId);
    
    if (!chatId) {
      console.error('Sidebar: Invalid chatId provided for joining');
      setError('Invalid chat session selected');
      return;
    }
    
    clearError();
    
    try {
      console.log('Sidebar: Joining chat session:', chatId);
      
      
      if (onJoinRoom) {
        const result = await onJoinRoom(chatId);
        
        
        if (result === false) {
          throw new Error('Failed to join chat session');
        }
      }
      
     
      onClose();
      
     
      navigate(`/chat/${chatId}`);
      
    } catch (error) {
      console.error('Sidebar: Error joining chat session:', error);
      setError(error.message || 'Failed to join chat session. Please try again.');
    }
  };

  
  const toggleDropdown = (e, chatId) => {
    e.stopPropagation();
    setActiveDropdown(activeDropdown === chatId ? null : chatId);
  };


  const startEditing = (e, chatId, currentTitle) => {
    e.stopPropagation();
    setEditingChatId(chatId);
    setEditingTitle(currentTitle || 'Untitled Chat');
    setActiveDropdown(null);
  };

  const cancelEditing = () => {
    setEditingChatId(null);
    setEditingTitle('');
    setIsRenaming(false);
  };


  const saveTitle = async (chatId) => {
    if (!editingTitle.trim()) return;
    
    setIsRenaming(true);
    clearError();
    
    try {
      if (onRenameChat) {
        await onRenameChat(chatId, editingTitle.trim());
        console.log("Changed the chatId title successfully");
        
      
        if (onSessionsChange) {
          await onSessionsChange();
        }
      }
      
      cancelEditing();
    } catch (error) {
      console.error('Sidebar: Error updating chat title:', error);
      setError(error.message || 'Failed to update chat title. Please try again.');
    } finally {
      setIsRenaming(false);
    }
  };

  
 const handleDeleteChat = async (e, chatId) => {
    e.stopPropagation();
    
    if (window.confirm('Are you sure you want to delete this chat? This action cannot be undone.')) {
        try {
            if (onDeleteChat) {
                await onDeleteChat(chatId);
                
                
                if (onSessionsChange) {
                    await onSessionsChange();
                }
                
                
                console.log('Chat deleted successfully');
                
            } else {
                console.log('Delete functionality not implemented yet');
                setError('Delete functionality is not available yet');
            }
        } catch (error) {
            console.error('Sidebar: Error deleting chat:', error);
            setError(error.message || 'Failed to delete chat. Please try again.');
        }
    }
    
    setActiveDropdown(null);
};

  
  const handleKeyPress = (e, chatId) => {
    if (e.key === 'Enter') {
      saveTitle(chatId);
    } else if (e.key === 'Escape') {
      cancelEditing();
    }
  };

  return (
    <div className={`${getClassName('chat-sessions-sidebar')} ${isOpen ? getClassName('active') : ''}`} data-open={isOpen}>
      <div className={getClassName('sidebar-header')}>
        <h3>Chat Sessions</h3>
        <button
          className={`${getClassName('new-chat-btn')} ${isCreatingChat ? getClassName('loading') : ''}`}
          onClick={createNewChat}
          disabled={isCreatingChat}
          title={isCreatingChat ? "Creating new chat..." : "Create new chat"}
        >
          <Plus className={isCreatingChat ? getClassName('spinning') : ''} />
        </button>
      </div>
      
      {/* Error Display */}
      {error && (
        <div className={getClassName('error-message')}>
          <AlertCircle size={16} />
          <span>{error}</span>
          <button onClick={clearError} className={getClassName('error-close')}>×</button>
        </div>
      )}
      
      <div className={getClassName('sessions-list')}>
        {isSessionsLoading ? (
          <div className={getClassName('loading')}>Loading sessions...</div>
        ) : chatSessions.length === 0 ? (
          <div className={getClassName('empty-state')}>
            <p>No chat sessions yet</p>
            <button onClick={createNewChat} className={getClassName('create-first-chat')}>
              Create your first chat
            </button>
          </div>
        ) : (
          chatSessions.map((session) => (
            <div
              key={session.chatId}
              className={`${getClassName('session-item')} ${
                currentChatId === session.chatId ? getClassName('active') : ''
              } ${activeDropdown === session.chatId ? getClassName('has-dropdown') : ''}`}
              onClick={() => editingChatId !== session.chatId && joinChatSession(session.chatId)}
            >
              <div className={getClassName('session-content')}>
                <div className={getClassName('session-info')}>
                  {editingChatId === session.chatId ? (
                    <div className={getClassName('title-edit-container')}>
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyPress={(e) => handleKeyPress(e, session.chatId)}
                        className={getClassName('title-input')}
                        autoFocus
                        disabled={isRenaming}
                      />
                      <div className={getClassName('title-edit-buttons')}>
                        <button
                          onClick={() => saveTitle(session.chatId)}
                          disabled={isRenaming || !editingTitle.trim()}
                          className={getClassName('save-btn')}
                          title="Save"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          onClick={cancelEditing}
                          disabled={isRenaming}
                          className={getClassName('cancel-btn')}
                          title="Cancel"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className={getClassName('session-title')}>
                        {session.title || 'Untitled Chat'}
                      </div>
                      <div className={getClassName('session-date')}>
                        {formatTimestamp(session.updatedAt)}
                      </div>
                    </>
                  )}
                </div>
                
                {editingChatId !== session.chatId && (
                  <div className="dropdown-container" style={{ position: 'relative' }}>
                    <button
                      className={getClassName('dropdown-trigger')}
                      onClick={(e) => toggleDropdown(e, session.chatId)}
                      title="Chat options"
                    >
                      <Ellipsis size={16} />
                    </button>
                    
                    {activeDropdown === session.chatId && (
                      <div className={getClassName('dropdown-menu')}>
                        <button
                          className={getClassName('dropdown-item')}
                          onClick={(e) => startEditing(e, session.chatId, session.title)}
                        >
                          <Edit2 size={14} />
                          <span>Rename</span>
                        </button>
                        <button
                          className={getClassName('dropdown-item')}
                          onClick={(e) => handleDeleteChat(e, session.chatId)}
                        >
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ChatSessionsSidebar;