import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, User, FileText, Sparkles, ListChecks, BookOpen } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import clsx from 'clsx';

const ChatWindow: React.FC = () => {
  const messages = useSelector((state: RootState) => state.chat.messages);
  const isLoading = useSelector((state: RootState) => state.chat.isLoading);
  const error = useSelector((state: RootState) => state.chat.error);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 bg-red-900/40 border border-red-500/50 rounded-xl text-red-200 text-sm text-center backdrop-blur-sm"
        >
          {error}
        </motion.div>
      )}

      <AnimatePresence initial={false}>
        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, type: 'spring', stiffness: 180, damping: 22 }}
            className={clsx(
              'flex w-full',
              msg.sender === 'user' ? 'justify-end' : 'justify-start'
            )}
          >
            <div
              className={clsx(
                'flex gap-3 max-w-[88%] md:max-w-[75%]',
                msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'
              )}
            >
              {/* Avatar */}
              <div
                className={clsx(
                  'w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 mt-1',
                  msg.sender === 'user'
                    ? 'bg-gradient-to-br from-purple-500 to-purple-700 neon-glow'
                    : 'bg-gradient-to-br from-blue-500 to-indigo-600 neon-glow'
                )}
              >
                {msg.sender === 'user' ? (
                  <User size={17} className="text-white" />
                ) : (
                  <Bot size={17} className="text-white" />
                )}
              </div>

              {/* Message bubble */}
              <div className="flex flex-col gap-1">
                <div
                  className={clsx(
                    'rounded-2xl shadow-lg backdrop-blur-md',
                    msg.sender === 'user'
                      ? 'bg-purple-600/70 text-white rounded-tr-sm border border-purple-400/30 p-4'
                      : 'glass-card text-gray-100 rounded-tl-sm p-4'
                  )}
                >
                  {/* File attachment */}
                  {msg.file && (
                    <div className="flex items-center gap-2 mb-3 p-2.5 bg-black/20 rounded-xl border border-white/10">
                      <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                        <FileText size={16} className="text-purple-300" />
                      </div>
                      <div>
                        <span className="text-sm font-medium text-purple-200 block">{msg.file.name}</span>
                        <span className="text-xs text-purple-400">{msg.file.type.split('/').pop()?.toUpperCase()}</span>
                      </div>
                    </div>
                  )}

                  {/* Main text - render as Markdown for bot messages */}
                  {msg.sender === 'bot' ? (
                    <div className="markdown-content leading-relaxed">
                      <ReactMarkdown>{msg.text}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                  )}

                  {/* Structured analysis from bot */}
                  {msg.sender === 'bot' && msg.analysis && (
                    <div className="mt-4 space-y-3">
                      {/* Summary card */}
                      {msg.analysis.summary && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.15 }}
                          className="p-3.5 bg-blue-900/20 border border-blue-500/20 rounded-xl"
                        >
                          <div className="flex items-center gap-2 mb-2 text-blue-300">
                            <BookOpen size={14} />
                            <span className="text-xs font-semibold uppercase tracking-wider">Summary</span>
                          </div>
                          <div className="text-sm text-blue-100/90 leading-relaxed markdown-content">
                            <ReactMarkdown>{msg.analysis.summary}</ReactMarkdown>
                          </div>
                        </motion.div>
                      )}

                      {/* Key points */}
                      {msg.analysis.keyPoints.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.25 }}
                          className="p-3.5 bg-purple-900/20 border border-purple-500/20 rounded-xl"
                        >
                          <div className="flex items-center gap-2 mb-2 text-purple-300">
                            <ListChecks size={14} />
                            <span className="text-xs font-semibold uppercase tracking-wider">Key Points</span>
                          </div>
                          <ul className="space-y-2">
                            {msg.analysis.keyPoints.map((point, idx) => (
                              <motion.li
                                key={idx}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.3 + idx * 0.1 }}
                                className="flex items-start gap-2 text-sm text-purple-100/90"
                              >
                                <Sparkles size={12} className="text-purple-400 mt-1 flex-shrink-0" />
                                <span>{point}</span>
                              </motion.li>
                            ))}
                          </ul>
                        </motion.div>
                      )}

                      {/* Sources */}
                      {msg.analysis.sources.length > 0 && (
                        <div className="flex items-center gap-2 text-xs text-gray-500 pt-1">
                          <FileText size={11} />
                          <span>Sources: {msg.analysis.sources.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Timestamp */}
                <span
                  className={clsx(
                    'text-[10px] text-gray-600 px-2',
                    msg.sender === 'user' ? 'text-right' : 'text-left'
                  )}
                >
                  {formatTime(msg.timestamp)}
                </span>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Typing indicator */}
      {isLoading && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex justify-start w-full"
        >
          <div className="flex gap-3 max-w-[80%]">
            <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-blue-500 to-indigo-600 neon-glow mt-1">
              <Bot size={17} className="text-white" />
            </div>
            <div className="glass-card p-4 rounded-2xl rounded-tl-sm flex items-center gap-3 shadow-lg">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 bg-purple-400 rounded-full typing-dot"></div>
                <div className="w-2 h-2 bg-purple-400 rounded-full typing-dot"></div>
                <div className="w-2 h-2 bg-purple-400 rounded-full typing-dot"></div>
              </div>
              <span className="text-sm text-gray-400 ml-1">Nexus is thinking...</span>
            </div>
          </div>
        </motion.div>
      )}
      <div ref={endOfMessagesRef} />
    </div>
  );
};

export default ChatWindow;
