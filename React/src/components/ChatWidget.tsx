import React, { useState, useRef, useEffect } from 'react';
import {
  FiMessageSquare, FiX, FiSend, FiMinimize2, FiMaximize2,
  FiUser, FiCpu, FiChevronDown,
} from 'react-icons/fi';
import { FaRobot } from 'react-icons/fa';
import chatService, { ChatResponse } from '../services/chatService';

interface Message {
  id: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  tool_used?: string | null;
  suggestions?: string[] | null;
  data?: any;
  loading?: boolean;
}

const WELCOME_MSG = `## 🤖 School Assistant

Hello! I'm your School ERP assistant. I can help you with:

**1.** 🎓 **Student Details** — Search by name or admission number
**2.** 📋 **Attendance History** — Check attendance for any period
**3.** 📝 **Marks & Assessment** — View exam results and grades

Just type your query below or try one of the suggestions!`;

const ChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: 'assistant',
      content: WELCOME_MSG,
      timestamp: new Date(),
      suggestions: [
        'student details of <admission_no>',
        'attendance of <student> last 30 days',
        'marks of <student>',
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSend = async (text?: string) => {
    const messageText = text || input.trim();
    if (!messageText || isLoading) return;

    const userMsg: Message = {
      id: Date.now(),
      role: 'user',
      content: messageText,
      timestamp: new Date(),
    };

    const loadingMsg: Message = {
      id: Date.now() + 1,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      loading: true,
    };

    setMessages(prev => [...prev, userMsg, loadingMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const response: ChatResponse = await chatService.sendMessage(messageText);
      setMessages(prev =>
        prev.map(m =>
          m.loading
            ? {
                ...m,
                content: response.reply,
                tool_used: response.tool_used,
                suggestions: response.suggestions,
                data: response.data,
                loading: false,
              }
            : m
        )
      );
    } catch (err: any) {
      setMessages(prev =>
        prev.map(m =>
          m.loading
            ? {
                ...m,
                content: '❌ Sorry, something went wrong. Please try again.',
                loading: false,
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    handleSend(suggestion);
  };

  // Simple markdown-to-HTML renderer for chat messages
  const renderMarkdown = (text: string) => {
    let html = text
      // Headers
      .replace(/^### (.+)$/gm, '<h4 class="text-sm font-bold mt-3 mb-1 text-indigo-300">$1</h4>')
      .replace(/^## (.+)$/gm, '<h3 class="text-base font-bold mt-2 mb-2 text-white">$1</h3>')
      // Bold
      .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-white">$1</strong>')
      // Inline code
      .replace(/`([^`]+)`/g, '<code class="bg-white/10 px-1.5 py-0.5 rounded text-xs font-mono text-indigo-300">$1</code>')
      // Tables
      .replace(/^\|(.+)\|$/gm, (match) => {
        const cells = match.split('|').filter(c => c.trim());
        if (cells.every(c => /^[\s\-:]+$/.test(c))) return ''; // separator row
        const isHeader = cells.some(c => c.includes('---'));
        if (isHeader) return '';
        const tag = 'td';
        const cellsHtml = cells.map(c => `<${tag} class="px-2 py-1 text-xs border-b border-white/5">${c.trim()}</${tag}>`).join('');
        return `<tr class="hover:bg-white/5">${cellsHtml}</tr>`;
      })
      // Wrap table rows
      .replace(/((?:<tr[^>]*>.*?<\/tr>\s*)+)/gs, '<table class="w-full mt-1 mb-2">$1</table>')
      // Horizontal rule
      .replace(/^---$/gm, '<hr class="border-white/10 my-2" />')
      // List items
      .replace(/^- (.+)$/gm, '<li class="ml-3 text-xs list-disc list-inside">$1</li>')
      // Line breaks
      .replace(/\n\n/g, '<br/>')
      .replace(/\n/g, '<br/>');

    return html;
  };

  const chatWidgetSize = isMaximized
    ? 'fixed inset-4 z-50'
    : 'fixed bottom-20 right-5 w-[420px] h-[600px] z-50';

  return (
    <>
      {/* Floating Chat Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-5 right-5 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-xl hover:shadow-2xl hover:scale-110 transition-all duration-300 flex items-center justify-center group"
        >
          <FaRobot className="text-xl group-hover:rotate-12 transition-transform" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-bounce">
              {unreadCount}
            </span>
          )}
          {/* Pulse ring */}
          <span className="absolute inset-0 rounded-full bg-indigo-500 animate-ping opacity-20" />
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className={`${chatWidgetSize} flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-white/10`}>
          {/* Header */}
          <div className="bg-gradient-to-r from-[#1a1a2e] to-[#16213e] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                  <FaRobot className="text-white text-sm" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-400 rounded-full border-2 border-[#1a1a2e]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">School Assistant</h3>
                <p className="text-[10px] text-green-400">● Online — MCP Tools Active</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsMaximized(!isMaximized)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-white/10 hover:text-white transition-colors"
                title={isMaximized ? 'Minimize' : 'Maximize'}
              >
                {isMaximized ? <FiMinimize2 className="text-sm" /> : <FiMaximize2 className="text-sm" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-red-500/20 hover:text-red-400 transition-colors"
                title="Close"
              >
                <FiX className="text-sm" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto bg-gradient-to-b from-[#0f172a] to-[#1e293b] p-4 space-y-4 chat-messages-scroll">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {/* Avatar */}
                <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white'
                    : 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white'
                }`}>
                  {msg.role === 'user' ? <FiUser /> : <FiCpu />}
                </div>

                {/* Bubble */}
                <div className={`max-w-[85%] ${msg.role === 'user' ? 'ml-auto' : ''}`}>
                  <div className={`rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-tr-sm'
                      : 'bg-white/5 border border-white/10 text-gray-300 rounded-tl-sm'
                  }`}>
                    {msg.loading ? (
                      <div className="flex items-center gap-2">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <span className="text-xs text-gray-500">Querying tools...</span>
                      </div>
                    ) : (
                      <div
                        className="chat-markdown overflow-x-auto"
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
                      />
                    )}
                  </div>

                  {/* Tool badge */}
                  {msg.tool_used && !msg.loading && (
                    <div className="flex items-center gap-1.5 mt-1 ml-1">
                      <span className="text-[9px] bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-full font-medium">
                        🔧 {msg.tool_used}
                      </span>
                      <span className="text-[9px] text-gray-600">
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  )}

                  {/* Suggestion chips */}
                  {msg.suggestions && msg.suggestions.length > 0 && !msg.loading && (
                    <div className="flex flex-wrap gap-1.5 mt-2 ml-1">
                      {msg.suggestions.map((s, i) => (
                        <button
                          key={i}
                          onClick={() => handleSuggestionClick(s)}
                          className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-indigo-300 hover:bg-indigo-500/20 hover:border-indigo-500/30 hover:text-indigo-200 transition-all duration-200 whitespace-nowrap"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="bg-[#1a1a2e] border-t border-white/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about a student, attendance, or marks..."
                  disabled={isLoading}
                  className="w-full bg-white/5 text-sm text-white placeholder-gray-500 rounded-xl pl-4 pr-10 py-2.5 border border-white/10 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 outline-none transition-all disabled:opacity-50"
                />
              </div>
              <button
                onClick={() => handleSend()}
                disabled={!input.trim() || isLoading}
                className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white flex items-center justify-center hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-40 disabled:hover:shadow-none transition-all duration-200"
              >
                <FiSend className="text-sm" />
              </button>
            </div>
            <p className="text-[9px] text-gray-600 mt-1.5 text-center">
              School ERP Assistant • MCP Tool Protocol • Type "help" for commands
            </p>
          </div>
        </div>
      )}

      {/* Custom scrollbar for chat */}
      <style>{`
        .chat-messages-scroll::-webkit-scrollbar {
          width: 4px;
        }
        .chat-messages-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .chat-messages-scroll::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.1);
          border-radius: 4px;
        }
        .chat-messages-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.2);
        }
        .chat-markdown table {
          border-collapse: collapse;
        }
        .chat-markdown h3, .chat-markdown h4 {
          color: #e2e8f0;
        }
      `}</style>
    </>
  );
};

export default ChatWidget;
