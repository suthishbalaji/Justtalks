import React, { useState, useEffect, useRef } from 'react';
import Papa from "papaparse";
import * as XLSX from "xlsx";
import '../styles/chat.css';
import { Moon, Sun, Send, User, Bot, X, Square, Copy, Check, ChevronDown, ChevronUp, Play, Users, Menu,Upload,ChevronsRight,ChevronsLeft,Image , FileText ,File } from 'lucide-react';
import { io } from "socket.io-client";
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import ChatSessionsSidebar from './chat_slidebar';
import { parseFormattedContent, EnhancedMessageContent } from './EnhancedMessageFormatter';
import {v4 as uuidv4} from 'uuid'
import { Link } from "react-router-dom";
function Chatpage() {
    const { id: chatIdFromUrl } = useParams();
    const fileInputRef=useRef(null);
    const [file,setFile] =useState([]);
    const [previewFile, setPreviewFile] = useState(null); 
    const [tableData, setTableData] = useState(null);  
    const navigate = useNavigate();
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const messagesEndRef = useRef(null);
    const [currentSessionId, setCurrentSessionId] = useState(null);
    const [currentChatId, setCurrentChatId] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isFileSlideOpen,setIsFileSlideOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
    const [currentRoom, setCurrentRoom] = useState(null);
    const [currentRoomId, setCurrentRoomId] = useState(null);
    const [messageType, setMessageType] = useState('ai');
    const [targetUser, setTargetUser] = useState(null);
    const [userRooms, setUserRooms] = useState([]);
    
    const [isAiTyping, setIsAiTyping] = useState(false);
    const [currentStreamingMessage, setCurrentStreamingMessage] = useState(null);
    const [streamingMessageId, setStreamingMessageId] = useState(null);
    
    const currentStreamingResponseRef = useRef(null);
    
    const [copiedStates, setCopiedStates] = useState({});
    const [thinkingStates, setThinkingStates] = useState({});

    const [chatSessions, setChatSessions] = useState([]);
    const [isSessionsLoading, setIsSessionsLoading] = useState(false);

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("currentSessionId");
        localStorage.removeItem("currentChatId");
        window.location.reload();
    };

    const [isDarkTheme, setIsDarkTheme] = useState(false);
    const [messages, setMessages] = useState([]);

    const [inputMessage, setInputMessage] = useState('');

    const generateSessionId = () => {
        return `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    };

    const generateUniqueChatId = () => {
        return `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    };

    useEffect(() => {
        return () => {
            file.forEach(f => {
            if (f.preview && !f.isServerFile) {
                URL.revokeObjectURL(f.preview);
            }
            });
        };
    }, [file]);
    
  

    const loadFiles = async (chatId) => {
        try {
            setIsLoading(true);
            const token = localStorage.getItem("token");
            const res = await axios.get(
            `http://localhost:5000/api/files/${chatId}/files`,
            {
                headers: {
                Authorization: `Bearer ${token}`,
                },
            }
            );
            
            // Transform server files
            const serverFiles = res.data.map(f => ({
            ...f,
            isServerFile: true,
            file: null, // Will be loaded on preview
            preview: null
            }));
            
            setFile(serverFiles);
        } catch (err) {
            console.error("File load error:", err);
            alert(`File load failed: ${err.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileClick = () =>{
        fileInputRef.current.click();
    };

    const handleFileChange = async (e) => {
        const selectedFiles = Array.from(e.target.files);

        for (const selectedFile of selectedFiles) {
            // Validate size
            if (selectedFile.size > 10 * 1024 * 1024) {
            alert(`${selectedFile.name} is too large (max 10MB). Skipping...`);
            continue;
            }

            const fileId = uuidv4();
            const formData = new FormData();
            formData.append("fileId", fileId);
            formData.append("chatId", currentChatId);
            formData.append("file", selectedFile);

            const token = localStorage.getItem("token");

            try {
            const response = await axios.post(
                "http://localhost:5000/api/files/upload",
                formData,
                {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                }
            );

            if (!response.data.success) {
                alert(`${selectedFile.name} upload failed`);
                continue;
            }

            console.log(`Uploaded: ${selectedFile.name}`);

            // Create preview for images
            const preview = selectedFile.type.startsWith("image/")
                ? URL.createObjectURL(selectedFile)
                : null;

            // Add to state with file object for immediate preview
            setFile(prev => [...prev, {
                ...response.data.file,
                file: selectedFile,
                preview,
                isServerFile: false
            }]);

            } catch (err) {
            alert(`${selectedFile.name} upload failed: ${err.message}`);
            console.error("Upload error:", err);
            }
        }

        // Clear input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };


    const removeFile = async (index) => {
        const fileToRemove = file[index];
        if (!fileToRemove) return;

        const fileId = fileToRemove.fileId;
        const token = localStorage.getItem("token");

        try {
            const response = await axios.delete(
            `http://localhost:5000/api/files/files/${fileId}`,
            {
                headers: {
                Authorization: `Bearer ${token}`,
                },
            }
            );

            if (!response.data.success) {
            alert(`Failed to delete file`);
            return;
            }

            // Cleanup preview URL if exists
            if (fileToRemove.preview && !fileToRemove.isServerFile) {
            URL.revokeObjectURL(fileToRemove.preview);
            }

            // Remove from state
            setFile(prev => prev.filter((_, i) => i !== index));
            
            console.log(`Deleted: ${fileToRemove.originalName}`);
        } catch (err) {
            console.error("Delete error:", err);
            alert("Error deleting file");
        }
    };

    const getFileIcon = (fileObj) => {
        const type = fileObj?.mimeType;

        if (!type) return <File size={20} />;
        if (type === "application/pdf") return <FileText size={20} />;
        if (type.startsWith("image/")) return <Image size={20} />;

        return <File size={20} />;
    };
    
    const handleFilePreview = async (fileObj) => {
        let fileToPreview = fileObj.file;

        // If server file, download it first
        if (fileObj.isServerFile && !fileToPreview) {
            try {
            const token = localStorage.getItem("token");
            const response = await axios.get(
                `http://localhost:5000/api/files/download/${fileObj.fileId}`,
                {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                responseType: 'blob'
                }
            );

            fileToPreview = new File([response.data], fileObj.originalName, {
                type: fileObj.mimeType
            });

            // Create preview URL for downloaded file
            fileObj.preview = URL.createObjectURL(fileToPreview);
            fileObj.file = fileToPreview;

            } catch (err) {
            console.error("Error loading file:", err);
            alert("Failed to load file for preview");
            return;
            }
        }

        const type = fileToPreview.type;
        let previewType = "unknown";

        if (type.startsWith("image/")) previewType = "image";
        else if (type === "application/pdf") previewType = "pdf";
        else if (
            type === "text/csv" ||
            type === "application/vnd.ms-excel" ||
            type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        ) previewType = "excel";
        else if (
            type === "application/msword" ||
            type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ) previewType = "word";

        setPreviewFile({ ...fileObj, previewType, file: fileToPreview });

        // Parse Excel/CSV
        if (previewType === 'excel') {
            if (type === 'text/csv') {
            Papa.parse(fileToPreview, {
                header: true,
                skipEmptyLines: false,
                dynamicTyping: false,
                transformHeader: header => header.trim() || 'Column',
                complete: (results) => {
                if (Array.isArray(results.data)) {
                    setTableData(results.data.slice(0, 10));
                } else {
                    setTableData([]);
                }
                },
                error: (error) => {
                console.error('CSV Error:', error);
                setTableData([]);
                }
            });
            } else {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: "array" });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                if (Array.isArray(jsonData) && jsonData.length > 0) {
                    setTableData(jsonData.slice(0, 10));
                } else {
                    setTableData([]);
                }
                } catch (error) {
                console.error('Excel Error:', error);
                setTableData([]);
                }
            };
            reader.onerror = () => setTableData([]);
            reader.readAsArrayBuffer(fileToPreview);
            }
        } else {
            setTableData(null);
        }
    };



    const closePreview = () => {
        // Cleanup blob URL if it's a server file we downloaded
        if (previewFile?.isServerFile && previewFile?.preview) {
            URL.revokeObjectURL(previewFile.preview);
        }
        setPreviewFile(null);
        setTableData(null);
    }




    const formatTimestamp = (timestamp) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffInHours = (now - date) / (1000 * 60 * 60);
        
        if (date.toDateString() === now.toDateString()) {
            return date.toLocaleTimeString('en-US', {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        }
        else if (diffInHours < 48 && diffInHours >= 24) {
            return `Yesterday ${date.toLocaleTimeString('en-US', {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            })}`;
        }
        else {
            return date.toLocaleString('en-US', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            });
        }
    };

    const generateMessageId = () => {
        return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    };

    const parseLLMResponse = (text) => {
        if (!text) return { thinking: null, mainContent: '', parsedContent: [] };
        
        const thinkRegex = /<think>([\s\S]*?)<\/think>/;
        const thinkMatch = text.match(thinkRegex);
        
        let thinking = null;
        let mainContent = text;
        
        if (thinkMatch) {
            thinking = thinkMatch[1].trim();
            mainContent = text.replace(thinkRegex, '').trim();
        }
        
        
        const parsedContent = parseFormattedContent(mainContent);
        
        return { thinking, mainContent, parsedContent };
    };

    const parseCodeBlocks = (text) => {
        if (!text) return [{ type: 'text', content: '', id: 'empty_0' }];
        
        const codeBlockRegex = /```(\w+)?\n?([\s\S]*?)```/g;
        const inlineCodeRegex = /`([^`]+)`/g;
        
        let parts = [];
        let lastIndex = 0;
        let match;
        
        while ((match = codeBlockRegex.exec(text)) !== null) {
            if (match.index > lastIndex) {
                const beforeText = text.slice(lastIndex, match.index);
                if (beforeText.trim()) {
                    parts.push({
                        type: 'text',
                        content: beforeText,
                        id: `text_${parts.length}`
                    });
                }
            }
            
            parts.push({
                type: 'code',
                language: match[1] || 'text',
                content: match[2].trim(),
                id: `code_${parts.length}`
            });
            
            lastIndex = match.index + match[0].length;
        }
        
        if (lastIndex < text.length) {
            const remainingText = text.slice(lastIndex);
            if (remainingText.trim()) {
                parts.push({
                    type: 'text',
                    content: remainingText,
                    id: `text_${parts.length}`
                });
            }
        }
        
        if (parts.length === 0) {
            parts = [{
                type: 'text',
                content: text,
                id: 'text_0'
            }];
        }
        
        parts = parts.map(part => {
            if (part.type === 'text') {
                const textParts = [];
                let textLastIndex = 0;
                let inlineMatch;
                
                const inlineRegex = new RegExp(inlineCodeRegex.source, 'g');
                while ((inlineMatch = inlineRegex.exec(part.content)) !== null) {
                    if (inlineMatch.index > textLastIndex) {
                        textParts.push({
                            type: 'text',
                            content: part.content.slice(textLastIndex, inlineMatch.index)
                        });
                    }
                    
                    textParts.push({
                        type: 'inline-code',
                        content: inlineMatch[1]
                    });
                    
                    textLastIndex = inlineMatch.index + inlineMatch[0].length;
                }
                
                if (textLastIndex < part.content.length) {
                    textParts.push({
                        type: 'text',
                        content: part.content.slice(textLastIndex)
                    });
                }
                
                if (textParts.length > 0) {
                    return {
                        ...part,
                        textParts
                    };
                }
            }
            return part;
        });
        
        return parts;
    };

    const copyToClipboard = async (text, codeId) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedStates(prev => ({ ...prev, [codeId]: true }));
            setTimeout(() => {
                setCopiedStates(prev => ({ ...prev, [codeId]: false }));
            }, 2000);
        } catch (err) {
            console.error('Failed to copy text: ', err);
        }
    };

    const toggleThinking = (messageId) => {
        setThinkingStates(prev => ({
            ...prev,
            [messageId]: !prev[messageId]
        }));
    };

    const executeCode = (code, language) => {
        console.log(`Executing ${language} code:`, code);
        alert(`Code execution not implemented yet for ${language}`);
    };

    const handleCancelStream = () => {
        if (socket && isAiTyping) {
            socket.emit('cancel_stream');
        }
    };
     const handleCreateRoom = async () => {
        try {
            const token = localStorage.getItem('token');
            
            if (!token) {
                console.error('No authentication token found');
                return null;
            }
            
            console.log('Creating new chat room...');
            console.log('Token:', token.substring(0, 20) + '...');
            console.log('Is authenticated state:', isAuthenticated);
            
            // Check if we're authenticated
            if (!isAuthenticated) {
                console.error('User is not authenticated');
                return null;
            }
            
            const response = await axios.post(
                'http://localhost:5000/api/chat/create',
                { title: 'New Chat' },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                }
            );
            
            console.log('Server response status:', response.status);
            console.log('Server response data:', response.data);
            console.log('Response data type:', typeof response.data);
            console.log('Response data keys:', Object.keys(response.data || {}));
            
            if (!response.data) {
                console.error('No response data from server');
                return null;
            }
            
            if (!response.data.chatId) {
                console.error('No chatId in response data:', response.data);
                return null;
            }
            
            // Refresh chat sessions after creating new chat
            await fetchChatSessions();
            
            console.log('Returning chatId:', response.data.chatId); // The server returns the entire chat object, so we need to extract chatId
            return response.data.chatId; 
        } catch (error) {
            console.error('Error creating chat room:', error);
            console.error('Error message:', error.message);
            console.error('Error response status:', error.response?.status);
            console.error('Error response data:', error.response?.data);
            return null;
        }
    };


const JoinChat = (chatId) => {

    setMessages([]);
    setCurrentChatId(chatId);
    localStorage.setItem('currentChatId', chatId);
    if (socket && socket.connected && isAuthenticated) {
        joinChatSession(chatId);
    } else {
        
        console.log('Socket not ready, will join in useEffect');
    }
};

    const createNewChat = async () => {
        try {
            const response = await fetch('http://localhost:5000/api/chat/create', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    title: 'New Chat'
                })
            });
            
            if (response.ok) {
                const newChat = await response.json();
                setChatSessions(prev => [newChat, ...prev]);
                joinChatSession(newChat.chatId);
            }
        } catch (error) {
            console.error('Error creating new chat:', error);
        }
    };
    
    const joinChatSession = (chatId) => {
        if (socket && socket.connected && isAuthenticated) {
            console.log('Emitting join_chat event with chatId:', chatId);
            setCurrentChatId(chatId);
            localStorage.setItem('currentChatId', chatId);
            socket.emit('join_chat', chatId);
        } else {
            console.log('joinChatSession: Not ready (socket, connected, authenticated)', {
                socketExists: !!socket,
                socketConnected: socket?.connected,
                isAuthenticated
            });
        }
    };

    const joinRoomSession = (roomId, sessionId) => {
        if (socket && socket.connected && isAuthenticated) {
            setCurrentRoomId(roomId);
            setCurrentSessionId(sessionId);
            localStorage.setItem('currentRoomId', roomId);
            localStorage.setItem('currentSessionId', sessionId);
            socket.emit('join_room_session', { roomId, sessionId });
        } else {
            console.log('Cannot join room session - socket not ready or not authenticated');
            console.log('Socket exists:', !!socket);
            console.log('Socket connected:', socket?.connected);
            console.log('Is authenticated:', isAuthenticated);
        }
    };

    const loadUserRooms = async () => {
        try {
            const response = await fetch('http://localhost:5000/api/rooms/my-rooms', {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
            
            const data = await response.json();
            if (response.ok) {
                setUserRooms(data.rooms || []);
            }
        } catch (error) {
            console.error('Error loading rooms:', error);
        }
    };

    useEffect(() => {
            

        
        console.log('Initializing socket connection...');
        console.log('Socket.io import available:', typeof io);
        
        try {
            const newSocket = io("http://localhost:5000/Chat", {
                withCredentials: true,
                transports: ['websocket', 'polling'],
                timeout: 20000,
                forceNew: true
            });

            console.log('Socket object created:', newSocket);
            console.log('Socket object type:', typeof newSocket);
            console.log('Socket connected state after creation:', newSocket.connected);
            setSocket(newSocket);

            newSocket.on('connect', () => {
                console.log('Connected to server');
                console.log('Socket connected state:', newSocket.connected);
                setIsConnected(true);
                
                const token = localStorage.getItem('token');
                if (token) {
                    console.log('Emitting authenticate with token');
                    newSocket.emit('authenticate', token);
                } else {
                    console.log('No token found, cannot authenticate');
                }
            });

            newSocket.on('connect_error', (error) => {
                console.error('Socket connection error:', error);
                console.error('Error details:', {
                    message: error.message,
                    type: error.type,
                    description: error.description
                });
                setIsConnected(false);
            });

            newSocket.on('disconnect', (reason) => {
                console.log('Disconnected from server, reason:', reason);
                setIsConnected(false);
                setIsAuthenticated(false);
                setIsAiTyping(false);
                setCurrentStreamingMessage(null);
                setStreamingMessageId(null);
                currentStreamingResponseRef.current = null;
            });

            newSocket.on('authenticated', (data) => {
                if (data.success) {
                    setIsAuthenticated(true);
                    setCurrentUser(data.user);
                    console.log('Authenticated successfully');
                    console.log('Chat ID from URL:', chatIdFromUrl);
                    loadUserRooms();
                    
                    // Check if there's a chat ID in the URL
                    if (chatIdFromUrl && chatIdFromUrl !== 'undefined') {
                        console.log('Joining chat from URL:', chatIdFromUrl);
                        // Join the chat specified in the URL
                        joinChatSession(chatIdFromUrl);
                    } else {
                        console.log('No valid chat ID in URL, checking saved sessions');
                        // Check if there's a saved chat session
                        const savedChatId = localStorage.getItem('currentChatId');
                        const savedRoomId = localStorage.getItem('currentRoomId');
                        const savedSessionId = localStorage.getItem('currentSessionId');
                        
                        if (savedRoomId && savedSessionId) {
                            console.log('Joining saved room session');
                            joinRoomSession(savedRoomId, savedSessionId);
                        } else if (savedChatId) {
                            console.log('Joining saved chat:', savedChatId);
                            joinChatSession(savedChatId);
                        } else {
                            console.log('No saved sessions, redirecting to home');
                            // Redirect to home page if no chat is specified
                            navigate('/');
                        }
                    }
                } else {
                    console.error('Authentication failed:', data.error);
                }
            });

            // Chat session events
            newSocket.on('chat_joined', (data) => {
                console.log('Received chat_joined event:', data);
                console.log('Joined chat:', data.chatId);
                setCurrentChatId(data.chatId);
                setCurrentSessionId(data.sessionId);
                setCurrentRoomId(null);
                
                const formattedMessages = (data.messages || []).map((msg, index) => {
                    const parsed = parseLLMResponse(msg.text);
                    return {
                        id: msg._id || `loaded_${index}`,
                        text: msg.text,
                        isBot: msg.isBot,
                        timestamp: formatTimestamp(msg.timestamp),
                        rawTimestamp: msg.timestamp,
                        thinking: parsed.thinking,
                        mainContent: parsed.mainContent,
                        parsedContent: parseCodeBlocks(parsed.mainContent)
                    };
                });
                setMessages(formattedMessages);
                loadFiles(data.chatId); // Pass chatId explicitly
            });

            // Room session events
            newSocket.on('room_session_joined', (data) => {
                console.log('Joined room session:', data.roomId);
                setCurrentRoomId(data.roomId);
                setCurrentSessionId(data.sessionId);
                setCurrentChatId(data.chatId);
                setCurrentRoom(data.room);
                
                const formattedMessages = (data.messages || []).map((msg, index) => {
                    const parsed = parseLLMResponse(msg.text);
                    return {
                        id: msg._id || `loaded_${index}`,
                        text: msg.text,
                        isBot: msg.isBot,
                        timestamp: formatTimestamp(msg.timestamp),
                        rawTimestamp: msg.timestamp,
                        thinking: parsed.thinking,
                        mainContent: parsed.mainContent,
                        parsedContent: parseCodeBlocks(parsed.mainContent)
                    };
                });
                setMessages(formattedMessages);
            });

            newSocket.on('AI', (data) => {
                console.log('Received legacy AI message:', data);
                const timestamp = new Date();
                const parsed = parseLLMResponse(data.message);
                const newBotMessage = {
                    id: generateMessageId(),
                    text: data.message,
                    isBot: true,
                    timestamp: formatTimestamp(timestamp),
                    rawTimestamp: timestamp.toISOString(),
                    isError: data.error || false,
                    thinking: parsed.thinking,
                    mainContent: parsed.mainContent,
                    parsedContent: parseCodeBlocks(parsed.mainContent)
                };
                setMessages(prevMessages => [...prevMessages, newBotMessage]);
            });

            newSocket.on('AI_typing', (data) => {
                console.log('AI typing status:', data.typing);
                setIsAiTyping(data.typing);
                
                if (data.typing) {
                    setCurrentStreamingMessage(null);
                    setStreamingMessageId(null);
                    currentStreamingResponseRef.current = null;
                }
            });

            newSocket.on('AI_stream', (data) => {
                console.log('Received streaming AI message:', data);
                const timestamp = new Date(data.timestamp);
                
                if (!currentStreamingResponseRef.current || currentStreamingResponseRef.current.responseId !== data.response_id) {
                    const newMessageId = generateMessageId();
                    setStreamingMessageId(newMessageId);
                    setCurrentStreamingMessage(data.message);
                    
                    currentStreamingResponseRef.current = {
                        messageId: newMessageId,
                        responseId: data.response_id,
                        text: data.message
                    };
                    
                    const parsed = parseLLMResponse(data.message);
                    const newBotMessage = {
                        id: newMessageId,
                        text: data.message,
                        isBot: true,
                        timestamp: formatTimestamp(timestamp),
                        rawTimestamp: data.timestamp,
                        isStreaming: !data.is_final,
                        responseId: data.response_id,
                        thinking: parsed.thinking,
                        mainContent: parsed.mainContent,
                        parsedContent: parseCodeBlocks(parsed.mainContent)
                    };
                    
                    setMessages(prevMessages => [...prevMessages, newBotMessage]);
                } else {
                    if (currentStreamingResponseRef.current) {
                        currentStreamingResponseRef.current.text += data.message;
                        setCurrentStreamingMessage(currentStreamingResponseRef.current.text);
                        
                        const parsed = parseLLMResponse(currentStreamingResponseRef.current.text);
                        
                        setMessages(prevMessages =>
                            prevMessages.map(msg =>
                                msg.id === (currentStreamingResponseRef.current?.messageId || '')
                                    ? {
                                        ...msg,
                                        text: currentStreamingResponseRef.current?.text || msg.text,
                                        isStreaming: !data.is_final,
                                        timestamp: formatTimestamp(timestamp),
                                        rawTimestamp: data.timestamp,
                                        thinking: parsed.thinking,
                                        mainContent: parsed.mainContent,
                                        parsedContent: parseCodeBlocks(parsed.mainContent)
                                    }
                                    : msg
                            )
                        );
                    }
                }
                
                if (data.is_final) {
                    setStreamingMessageId(null);
                    setCurrentStreamingMessage(null);
                    currentStreamingResponseRef.current = null;
                    setIsAiTyping(false);
                }
            });

            newSocket.on('AI_stream_end', (data) => {
                console.log('AI stream ended');
                setIsAiTyping(false);
                setStreamingMessageId(null);
                setCurrentStreamingMessage(null);
            });

            newSocket.on('AI_stream_cancelled', (data) => {
                console.log('AI stream cancelled');
                setIsAiTyping(false);
                setStreamingMessageId(null);
                setCurrentStreamingMessage(null);
                
                const timestamp = new Date();
                const cancelledMessage = {
                    id: generateMessageId(),
                    text: "Response cancelled by user",
                    isBot: true,
                    timestamp: formatTimestamp(timestamp),
                    rawTimestamp: timestamp.toISOString(),
                    isCancelled: true,
                    thinking: null,
                    mainContent: "Response cancelled by user",
                    parsedContent: [{ type: 'text', content: "Response cancelled by user", id: 'cancelled_0' }]
                };
                setMessages(prevMessages => [...prevMessages, cancelledMessage]);
            });

            // Room-specific events
            newSocket.on('AI_stream_room', (data) => {
                // Handle room-specific AI streaming
                console.log('Received room AI stream:', data);
                // Similar to AI_stream but for room context
            });

            newSocket.on('error', (error) => {
                console.error('Socket error:', error);
            });

            return () => {
                console.log('Cleaning up socket connection...');
                if (newSocket) {
                    newSocket.removeAllListeners();
                    newSocket.close();
                    console.log('Socket connection closed');
                }
            };
        } catch (error) {
            console.error('Error initializing socket connection:', error);
            setIsConnected(false);
            setIsAuthenticated(false);
            setIsAiTyping(false);
            setCurrentStreamingMessage(null);
            setStreamingMessageId(null);
            currentStreamingResponseRef.current = null;
        }
    }, [chatIdFromUrl]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, currentStreamingMessage]);


     useEffect(() => {
        const token = localStorage.getItem("token");
        setIsAuthenticated(!!token);
        
        // Load chat sessions when component mounts and user is authenticated
        if (token) {
            fetchChatSessions();
        }
    }, []);

    // Replace the two useEffects that handle joining with a single effect
    useEffect(() => {
        // Only attempt to join a chat when all are ready and not already joined
        if (socket && socket.connected && isAuthenticated && !currentChatId) {
            let joined = false;
            if (chatIdFromUrl && chatIdFromUrl !== 'undefined') {
                console.log('Joining chat from URL:', chatIdFromUrl);
                joinChatSession(chatIdFromUrl);
                joined = true;
            }
            if (!joined) {
                const savedChatId = localStorage.getItem('currentChatId');
                const savedRoomId = localStorage.getItem('currentRoomId');
                const savedSessionId = localStorage.getItem('currentSessionId');
                if (savedRoomId && savedSessionId) {
                    console.log('Joining saved room session');
                    joinRoomSession(savedRoomId, savedSessionId);
                } else if (savedChatId) {
                    console.log('Joining saved chat:', savedChatId);
                    joinChatSession(savedChatId);
                } else {
                    console.log('No saved sessions, redirecting to home');
                    navigate('/');
                }
            }
        }
    }, [socket, isConnected, isAuthenticated, chatIdFromUrl, currentChatId]);

    const fetchChatSessions = async () => {
        setIsSessionsLoading(true);
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get('http://localhost:5000/api/chat/sessions', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            setChatSessions(response.data);
        } catch (error) {
            console.error('Error fetching chat sessions:', error);
        } finally {
            setIsSessionsLoading(false);
        }
    };

    const toggleTheme = () => {
        setIsDarkTheme(!isDarkTheme);
    };

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);


const handleSendMessage = async () => { 
    if (inputMessage.trim() && socket && isConnected && isAuthenticated && !isAiTyping && currentChatId) {
        const timestamp = new Date();
        const newUserMessage = {
            id: generateMessageId(),
            text: inputMessage,
            isBot: false,
            timestamp: formatTimestamp(timestamp),
            rawTimestamp: timestamp.toISOString(),
            messageType: messageType,
            targetUser: targetUser,
            thinking: null,
            mainContent: inputMessage,
            parsedContent: parseCodeBlocks(inputMessage)
        };

        
        // Add user message to local state
        setMessages(prevMessages => [...prevMessages, newUserMessage]);

        // Emit socket event with inputMessage + context (if any)
        socket.emit('User', {
            message: inputMessage ,
            messageType: messageType,
            targetUser: targetUser,
            chatId: currentChatId 
        });

        setInputMessage('');
    }
};

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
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
                
                const response = await axios.put(
                    `http://localhost:5000/api/chat/${chatId}/title`, 
                    { title: newTitle.trim() },
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                        },
                    }
                );
                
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
                
                const response = await axios.delete(
                    `http://localhost:5000/api/chat/${chatId}`, 
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                            'Content-Type': 'application/json',
                        },
                    }
                );
                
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
    
    // Typing Indicator Component
    const TypingIndicator = () => (
        <div className="message-wrapper bot-message">
            <div className="message-avatar bot-avatar">
                <Bot size={16} />
            </div>
            <div className="message-content-wrapper">
                <div className="message-bubble bot-bubble typing-indicator">
                    <div className="typing-animation">
                        <span></span>
                        <span></span>
                        <span></span>
                    </div>
                    <span className="typing-text">AI is thinking...</span>
                    {isAiTyping && (
                        <button 
                            className="cancel-stream-btn"
                            onClick={handleCancelStream}
                            title="Cancel response"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );

    // Thinking Dropdown Component
    const ThinkingDropdown = ({ thinking, messageId }) => {
        const isOpen = thinkingStates[messageId] || false;
        
        return (
            <div className="thinking-container">
                <button 
                    className="thinking-toggle"
                    onClick={() => toggleThinking(messageId)}
                >
                    <span className="thinking-label">🤔 AI Thinking Process</span>
                    {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                <div className={`thinking-content ${isOpen ? 'open' : ''}`}>
                    <div className="thinking-text">
                        {thinking}
                    </div>
                </div>
            </div>
        );
    };

    // Code Block Component
    const CodeBlock = ({ language, content, codeId }) => {
        const isCopied = copiedStates[codeId];
        
        return (
            <div className="code-block-container">
                <div className="code-block-header">
                    <span className="code-language">{language}</span>
                    <div className="code-actions">
                        {language && language !== 'text' && (
                            <button
                                className="code-action-btn execute-btn"
                                onClick={() => executeCode(content, language)}
                                title="Run code"
                            >
                                <Play size={14} />
                            </button>
                        )}
                        <button
                            className="code-action-btn copy-btn"
                            onClick={() => copyToClipboard(content, codeId)}
                            title="Copy code"
                        >
                            {isCopied ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                    </div>
                </div>
                <pre className="code-block">
                    <code className={`language-${language}`}>
                        {content}
                    </code>
                </pre>
            </div>
        );
    };

    // Message Content Component
    
    const MessageContent = ({ content, isStreaming }) => {
        return (
            <EnhancedMessageContent
                content={content}
                isStreaming={isStreaming}
                onCopy={copyToClipboard}
                copiedStates={copiedStates}
            />
        );
    };


    return (
        <div className={`theme-wrapper ${isDarkTheme ? 'dark-theme' : 'light-theme'}`}>
            <div className="floating-particles">
                {[...Array(20)].map((_, i) => {
                    const size = Math.random() * 4 + 2;
                    return (
                        <div
                            key={i}
                            className='particle'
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

            <div className="navbar">
                <div className="logo-container">
                    <button 
                        className="menu-button" 
                        onClick={toggleSidebar}
                        title="Toggle chat sessions"
                    >
                        <Menu size={20} />
                    </button>
                    <div className="logo">Justtalks AI</div>
                </div>
                <div className="navliniks">
                    <button className="theme-switch" onClick={toggleTheme}>
                        {isDarkTheme ? (
                            <Sun size={20} style={{ marginRight: '5px' }} />
                        ) : (
                            <Moon size={20} style={{ marginRight: '5px' }} />
                        )}
                        <span>{isDarkTheme ? 'Light' : 'Dark'}</span>
                    </button>
                    <Link to="/community">Community</Link>
                    <Link to="/about">About Us</Link>
                    <Link to="/lawmap">Law Map</Link>
                    <div className="profile-dropdown">
                        <div className="profile-avatar">👤</div>
                        <div className="dropdown-content">
                            <a href="#profile">Profile</a>
                            <a href="#settings">Settings</a>
                            <button onClick={handleLogout} className="logout-btn">Logout</button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sidebar Overlay */}
                {isSidebarOpen && (
                <div 
                    className="sidebar-overlay active"
                    onClick={() => setIsSidebarOpen(false)}
                ></div>
            )}

            {/* Chat Sessions Sidebar */}
            <ChatSessionsSidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                onCreateRoom={createNewChat}
                onJoinRoom={JoinChat}
                chatSessions={chatSessions}
                currentChatId={null}
                isSessionsLoading={isSessionsLoading}
                formatTimestamp={formatTimestamp}
                onRenameChat={RenameTitle}
                onSessionsChange={fetchChatSessions}
                onDeleteChat={DeleteChat}
            />

            <div className="chat-main-container">


                <div className="chat-header">
                    <h1 className="chat-title">Justtalks Chat Interface</h1>
                    <p className="chat-subtitle">
                        An intuitive legal conversational interface with real-time case insights
                        <span className={`connection-status ${isConnected && isAuthenticated ? 'connected' : 'disconnected'}`}>
                            {isConnected && isAuthenticated ? ' • Connected' : ' • Disconnected'}
                        </span>
                        {isAiTyping && <span className="streaming-status"> • AI Responding</span>}
                    </p>
                </div>
                <div className="file-wrapper">
                    {/* Toggle button */}
                    <div
                    className="file-slidebar"
                    onClick={() => setIsFileSlideOpen(!isFileSlideOpen)}
                    >
                    {isFileSlideOpen ? <ChevronsLeft size={28} /> : <ChevronsRight size={28} />}
                    </div>

                    {/* Sliding panel */}
                    <div className={`file-upload ${isFileSlideOpen ? "open" : ""}`}>
                    <h4>Upload the files</h4>
                    
                    <div className="add-file" data-tooltip="Upload File" onClick={handleFileClick}>
                        <Upload size={28} />
                    </div>
                    
                    <input
                        type="file"
                        multiple
                        ref={fileInputRef}
                        style={{ display: 'none' }}
                        onChange={handleFileChange}
                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                    />

                    {/* Loading indicator */}
                    {isLoading && <div className="loading">Loading files...</div>}

                    {/* Selected files preview */}
                    {file.length > 0 && (
                        <div className="file-preview-bar">
                        {file.map((fileObj, index) => (
                            <div key={fileObj.fileId || index} className="file-chip">
                            <button 
                                className="remove-file-btn" 
                                onClick={() => removeFile(index)}
                            >
                                ❌
                            </button>

                            <div
                                className="file-click-area"
                                onClick={() => handleFilePreview(fileObj)}
                            >
                                {fileObj.preview && fileObj.mimeType?.startsWith("image/") ? (
                                <img 
                                    src={fileObj.preview} 
                                    alt={fileObj.originalName || 'Unnamed file'} 
                                    className="file-image-preview" 
                                />
                                ) : (
                                getFileIcon(fileObj)
                                )}
                                <span className="file-name">
                                {fileObj.originalName || 'Unnamed file'}
                                </span>
                            </div>
                            </div>
                        ))}
                        </div>
                    )}

                    {/* Preview modal */}
                    {previewFile && (
                        <div className="file-preview-modal" onClick={closePreview}>
                        <div className="file-preview-content" onClick={(e) => e.stopPropagation()}>
                            
                            {/* Image preview */}
                            {previewFile.previewType === "image" && previewFile.preview && (
                            <img 
                                src={previewFile.preview} 
                                alt={previewFile.file?.name || previewFile.originalName || 'Unnamed file'} 
                            />
                            )}

                            {/* PDF preview */}
                            {previewFile.previewType === "pdf" && previewFile.file && (
                            <iframe
                                src={URL.createObjectURL(previewFile.file)}
                                style={{ width: "100%", height: "80vh" }}
                                title={previewFile.originalName || 'PDF Preview'}
                            />
                            )}

                            {/* Excel/CSV preview */}
                            {previewFile.previewType === "excel" && tableData && tableData.length > 0 && (
                            <div
                                style={{
                                maxHeight: "60vh",
                                overflowY: "auto",
                                border: "1px solid #ccc",
                                padding: "8px",
                                background: "#fff",
                                }}
                            >
                                <table border="1" style={{ width: "100%", borderCollapse: "collapse" }}>
                                <thead>
                                    <tr>
                                    {Object.keys(tableData[0]).map((h, i) => (
                                        <th key={i} style={{ padding: "4px", background: "#f0f0f0" }}>
                                        {h}
                                        </th>
                                    ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {tableData.map((row, r) => (
                                    <tr key={r}>
                                        {Object.values(row).map((cell, c) => (
                                        <td key={c} style={{ padding: "4px" }}>
                                            {cell ?? "N/A"}
                                        </td>
                                        ))}
                                    </tr>
                                    ))}
                                </tbody>
                                </table>
                            </div>
                            )}

                            {/* Word preview */}
                            {previewFile.previewType === "word" && (
                            <div>
                                <p>Word document preview</p>
                                <p>{previewFile.originalName || 'Unnamed file'}</p>
                                <p style={{ color: '#666', fontSize: '14px' }}>
                                Download the file to view content
                                </p>
                            </div>
                            )}

                            {/* Unknown file type */}
                            {previewFile.previewType === "unknown" && (
                            <div>
                                <p>Preview not available</p>
                                <p>{previewFile.originalName || 'Unnamed file'}</p>
                            </div>
                            )}

                            <button className="close-preview-btn" onClick={closePreview}>
                            ❌
                            </button>
                        </div>
                        </div>
                    )}
                    </div>
                </div>


                

                   

                <div className="chat-interface">
                    <div className="chat-container">
                        
                        <div className="messages-container">
                            {messages.map((message) => (
                                <div key={message.id} className="message-container">
                                    <div
                                        className={`message-wrapper ${message.isBot ? 'bot-message' : 'user-message'} ${
                                            message.isStreaming ? 'streaming' : ''
                                        } ${message.isError ? 'error-message' : ''} ${
                                            message.isCancelled ? 'cancelled-message' : ''
                                        }`}
                                    >
                                        {message.isBot && (
                                            <div className="message-avatar bot-avatar">
                                                <Bot size={16} />
                                            </div>
                                        )}
                                        <div className="message-content-wrapper">
                                            {message.isBot && message.thinking && (
                                                <ThinkingDropdown 
                                                    thinking={message.thinking} 
                                                    messageId={message.id}
                                                />
                                            )}
                                            <div className={`message-bubble ${message.isBot ? 'bot-bubble' : 'user-bubble'}`}>
                                                <MessageContent 
                                                    content={message.parsedContent}
                                                    isStreaming={message.isStreaming}
                                                />
                                            </div>
                                            <div className={`message-timestamp ${message.isBot ? 'bot-timestamp' : 'user-timestamp'}`}>
                                                {message.timestamp}
                                                {message.isError && <span className="error-badge">Error</span>}
                                                {message.isCancelled && <span className="cancelled-badge">Cancelled</span>}
                                            </div>
                                        </div>
                                        {!message.isBot && (
                                            <div className="message-avatar user-avatar">
                                                <User size={16} />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                            
                            {/* Show typing indicator when AI is processing */}
                            {isAiTyping && !streamingMessageId && <TypingIndicator />}
                            
                            <div ref={messagesEndRef} />
                        </div>
                        

  

                        <div className="input-area">
                            
                            <div className="input-container">



                                
                                <textarea
                                    value={inputMessage}
                                    onChange={(e) => setInputMessage(e.target.value)}
                                    onKeyPress={handleKeyPress}
                                    placeholder={
                                        !isConnected || !isAuthenticated || !currentChatId
                                            ? "Connecting..." 
                                            : isAiTyping 
                                                ? "AI is responding..." 
                                                : "Type your message here..."
                                    }
                                    className="message-input"
                                    rows={1}
                                    disabled={!isConnected || !isAuthenticated || isAiTyping || !currentChatId}
                                />
                                <button
                                    onClick={isAiTyping ? handleCancelStream : handleSendMessage}
                                    disabled={(!inputMessage.trim() || !isConnected || !isAuthenticated) && !isAiTyping}
                                    className={`send-button ${isAiTyping ? 'cancel-button' : ''}`}
                                    title={isAiTyping ? "Cancel AI response" : "Send message"}
                                >
                                    {isAiTyping ? <Square size={20} /> : <Send size={20} />}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Chatpage;