import React from 'react';
import { Copy, Check, ChevronDown, ChevronRight } from 'lucide-react';

// Enhanced parsing function with better pattern matching
const parseFormattedContent = (text) => {
    if (!text) return [{ type: 'text', content: '', id: 'empty_0' }];
    
    const parts = [];
    const lines = text.split('\n');
    let inCodeBlock = false;
    let codeContent = [];
    let codeLanguage = '';
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        // Check for code block start/end
        if (line.trim().startsWith('```')) {
            if (!inCodeBlock) {
                inCodeBlock = true;
                codeLanguage = line.trim().substring(3) || 'text';
                codeContent = [];
            } else {
                inCodeBlock = false;
                parts.push({
                    type: 'code',
                    language: codeLanguage,
                    content: codeContent.join('\n'),
                    id: `code_${parts.length}`
                });
                codeContent = [];
            }
            continue;
        }
        
        if (inCodeBlock) {
            codeContent.push(line);
            continue;
        }
        
        // Check for numbered lists with bold title
        const numberedMatch = line.match(/^(\s*)(\d+)\.\s+\*\*(.+?)\*\*:\s*(.+)$/);
        if (numberedMatch) {
            parts.push({
                type: 'numbered-list-item',
                number: numberedMatch[2],
                title: numberedMatch[3],
                content: numberedMatch[4],
                id: `numlist_${parts.length}`
            });
            continue;
        }
        
        // Check for headers
        const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
        if (headerMatch) {
            parts.push({
                type: 'header',
                level: headerMatch[1].length,
                content: headerMatch[2],
                id: `header_${parts.length}`
            });
            continue;
        }
        
        // Check for horizontal rules
        if (line.trim() === '---') {
            parts.push({
                type: 'divider',
                id: `divider_${parts.length}`
            });
            continue;
        }
        
        // Process inline formatting (bold, italic, inline code, links)
        if (line.trim()) {
            const processedLine = parseInlineFormatting(line, parts.length);
            parts.push(...processedLine);
        } else {
            parts.push({
                type: 'newline',
                id: `newline_${parts.length}`
            });
        }
    }
    
    return parts;
};

// Parse inline formatting elements
const parseInlineFormatting = (text, baseIndex) => {
    const parts = [];
    let remaining = text;
    let partIndex = 0;
    
    // Pattern priorities: code > bold > italic > links
    const patterns = [
        { type: 'inline-code', regex: /`([^`]+)`/ },
        { type: 'bold', regex: /\*\*(.+?)\*\*/ },
        { type: 'italic', regex: /\*(.+?)\*/ },
        { type: 'link', regex: /\[([^\]]+)\]\(([^)]+)\)/ }
    ];
    
    while (remaining) {
        let earliestMatch = null;
        let earliestPattern = null;
        
        // Find the earliest match
        for (const pattern of patterns) {
            const match = remaining.match(pattern.regex);
            if (match && (!earliestMatch || match.index < earliestMatch.index)) {
                earliestMatch = match;
                earliestPattern = pattern;
            }
        }
        
        if (!earliestMatch) {
            // No more patterns, add remaining text
            if (remaining.trim()) {
                parts.push({
                    type: 'text',
                    content: remaining,
                    id: `text_${baseIndex}_${partIndex++}`
                });
            }
            break;
        }
        
        // Add text before match
        if (earliestMatch.index > 0) {
            const beforeText = remaining.substring(0, earliestMatch.index);
            if (beforeText.trim()) {
                parts.push({
                    type: 'text',
                    content: beforeText,
                    id: `text_${baseIndex}_${partIndex++}`
                });
            }
        }
        
        // Add matched element
        if (earliestPattern.type === 'link') {
            parts.push({
                type: 'link',
                text: earliestMatch[1],
                url: earliestMatch[2],
                id: `link_${baseIndex}_${partIndex++}`
            });
        } else {
            parts.push({
                type: earliestPattern.type,
                content: earliestMatch[1],
                id: `${earliestPattern.type}_${baseIndex}_${partIndex++}`
            });
        }
        
        // Update remaining text
        remaining = remaining.substring(earliestMatch.index + earliestMatch[0].length);
    }
    
    return parts.length > 0 ? parts : [{
        type: 'text',
        content: text,
        id: `text_${baseIndex}_0`
    }];
};

// Interactive Code Block Component
const CodeBlock = ({ language, content, codeId, onCopy, isCopied }) => {
    const [isExpanded, setIsExpanded] = React.useState(true);
    
    return (
        <div style={{
            margin: '12px 0',
            borderRadius: '8px',
            overflow: 'hidden',
            backgroundColor: '#1e1e1e',
            border: '1px solid #333'
        }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 12px',
                backgroundColor: '#2d2d2d',
                borderBottom: isExpanded ? '1px solid #333' : 'none',
                cursor: 'pointer'
            }}
            onClick={() => setIsExpanded(!isExpanded)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {isExpanded ? <ChevronDown size={14} color="#888" /> : <ChevronRight size={14} color="#888" />}
                    <span style={{
                        fontSize: '12px',
                        color: '#888',
                        fontFamily: 'monospace',
                        textTransform: 'uppercase'
                    }}>
                        {language}
                    </span>
                </div>
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onCopy(content, codeId);
                    }}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        backgroundColor: 'transparent',
                        border: '1px solid #444',
                        borderRadius: '4px',
                        color: '#aaa',
                        cursor: 'pointer',
                        fontSize: '12px',
                        transition: 'all 0.2s'
                    }}
                >
                    {isCopied ? <Check size={14} /> : <Copy size={14} />}
                    {isCopied ? 'Copied!' : 'Copy'}
                </button>
            </div>
            {isExpanded && (
                <pre style={{
                    margin: 0,
                    padding: '16px',
                    overflow: 'auto',
                    backgroundColor: '#1e1e1e',
                    fontSize: '14px',
                    lineHeight: '1.5',
                    fontFamily: 'Monaco, Consolas, "Courier New", monospace'
                }}>
                    <code style={{ color: '#d4d4d4' }}>
                        {content}
                    </code>
                </pre>
            )}
        </div>
    );
};

// Enhanced Message Content Component
const EnhancedMessageContent = ({ content, isStreaming, onCopy, copiedStates }) => {
    if (!content || !Array.isArray(content)) return null;
    
    return (
        <div style={{ width: '100%' }}>
            <style>{`
                @keyframes blink {
                    0%, 50% { opacity: 1; }
                    51%, 100% { opacity: 0; }
                }
            `}</style>
            {content.map((part, index) => {
                switch (part.type) {
                    case 'code':
                        return (
                            <CodeBlock
                                key={part.id}
                                language={part.language}
                                content={part.content}
                                codeId={part.id}
                                onCopy={onCopy}
                                isCopied={copiedStates[part.id]}
                            />
                        );
                    
                    case 'header':
                        const HeaderTag = `h${part.level}`;
                        return (
                            <HeaderTag
                                key={part.id}
                                style={{
                                    marginTop: part.level === 1 ? '24px' : '20px',
                                    marginBottom: '12px',
                                    fontWeight: '600',
                                    color: 'inherit',
                                    lineHeight: '1.3'
                                }}
                            >
                                {part.content}
                            </HeaderTag>
                        );
                    
                    case 'numbered-list-item':
                        return (
                            <div key={part.id} style={{
                                margin: '8px 0',
                                lineHeight: '1.6'
                            }}>
                                <span style={{ marginRight: '6px' }}>{part.number}.</span>
                                <strong>{part.title}</strong>
                                <span>: {part.content}</span>
                            </div>
                        );
                    
                    case 'divider':
                        return (
                            <hr key={part.id} style={{
                                margin: '16px 0',
                                border: 'none',
                                borderTop: '1px solid #ddd',
                                opacity: 0.5
                            }} />
                        );
                    
                    case 'bold':
                        return (
                            <strong key={part.id} style={{ fontWeight: '600' }}>
                                {part.content}
                            </strong>
                        );
                    
                    case 'italic':
                        return (
                            <em key={part.id} style={{ fontStyle: 'italic' }}>
                                {part.content}
                            </em>
                        );
                    
                    case 'inline-code':
                        return (
                            <code key={part.id} style={{
                                padding: '2px 6px',
                                backgroundColor: 'rgba(150, 150, 150, 0.15)',
                                borderRadius: '4px',
                                fontFamily: 'Monaco, Consolas, "Courier New", monospace',
                                fontSize: '0.9em',
                                color: 'inherit'
                            }}>
                                {part.content}
                            </code>
                        );
                    
                    case 'link':
                        return (
                            <a
                                key={part.id}
                                href={part.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                    color: '#4a9eff',
                                    textDecoration: 'underline',
                                    cursor: 'pointer'
                                }}
                            >
                                {part.text}
                            </a>
                        );
                    
                    case 'newline':
                        return <br key={part.id} />;
                    
                    case 'text':
                        return (
                            <span key={part.id} style={{
                                whiteSpace: 'pre-wrap',
                                lineHeight: '1.6'
                            }}>
                                {part.content}
                                {isStreaming && index === content.length - 1 && (
                                    <span style={{
                                        display: 'inline-block',
                                        width: '2px',
                                        height: '1em',
                                        backgroundColor: 'currentColor',
                                        marginLeft: '2px',
                                        animation: 'blink 1s infinite'
                                    }}>|</span>
                                )}
                            </span>
                        );
                    
                    default:
                        return null;
                }
            })}
        </div>
    );
};

export { parseFormattedContent, EnhancedMessageContent };