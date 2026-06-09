import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '../store/store';
import { setActiveDocument } from '../store/chatSlice';
import { MessageSquareCode, Settings, FileText, UploadCloud, X, LayoutDashboard, Menu } from 'lucide-react';
import ShaderBackground from './ui/shader-background';
import clsx from 'clsx';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const uploadedDocuments = useSelector((state: RootState) => state.chat.uploadedDocuments);
  const activeDocumentId = useSelector((state: RootState) => state.chat.activeDocumentId);
  const dispatch = useDispatch();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen w-full font-sans text-gray-100 overflow-hidden bg-transparent">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-20 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={clsx(
          'fixed md:relative w-72 h-full flex flex-col bg-[#0a0a14]/90 border-r border-purple-500/20 backdrop-blur-xl z-30 transition-transform duration-300 ease-in-out',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        )}
      >
        {/* Brand */}
        <div className="p-5 border-b border-purple-500/15">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3 px-2">
              <div className="p-2.5 bg-purple-500/20 rounded-xl">
                <MessageSquareCode className="w-6 h-6 text-purple-400" />
              </div>
              <span className="text-lg font-bold gradient-text">Chatbot</span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="md:hidden text-gray-400 hover:text-white p-1"
              aria-label="Close sidebar"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Uploaded Documents */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {uploadedDocuments.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-widest mb-3 px-2">
                Documents
              </div>
              <div className="space-y-1.5">
                {uploadedDocuments.map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => dispatch(setActiveDocument(doc.id))}
                    className={clsx(
                      'flex items-center gap-3 w-full p-3 rounded-xl transition-all text-left group',
                      doc.id === activeDocumentId
                        ? 'bg-purple-900/30 text-purple-200 border border-purple-500/30 neon-glow'
                        : 'text-gray-400 hover:bg-white/[0.04] hover:text-gray-200'
                    )}
                  >
                    <div className={clsx(
                      'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors',
                      doc.id === activeDocumentId
                        ? 'bg-purple-500/20'
                        : 'bg-white/[0.04] group-hover:bg-white/[0.08]'
                    )}>
                      <FileText size={15} className={doc.id === activeDocumentId ? 'text-purple-400' : 'text-gray-500'} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">{doc.filename}</div>
                      <div className="text-[11px] text-gray-600">{doc.chunkCount} chunks</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {uploadedDocuments.length === 0 && (
            <div className="text-center text-gray-600 text-sm mt-12 px-4">
              <div className="w-14 h-14 rounded-2xl bg-white/[0.03] flex items-center justify-center mx-auto mb-4">
                <FileText size={24} className="text-gray-700" />
              </div>
              <p className="font-medium text-gray-500">No documents yet</p>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-purple-500/15">
          <button className="flex items-center gap-3 w-full p-3 rounded-xl hover:bg-white/[0.04] text-gray-500 hover:text-gray-300 transition-colors">
            <Settings size={18} />
            <span className="text-sm">Settings</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative w-full h-full">
        <ShaderBackground />
        
        {/* Header */}
        <header className="relative z-10 h-14 flex items-center justify-between px-4 md:px-6 border-b border-purple-500/15 bg-[#0a0a14]/60 backdrop-blur-xl">
          <div className="flex items-center gap-3 text-white px-2">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="md:hidden text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors"
            >
              <Menu size={20} />
            </button>
            <div className="p-2 bg-purple-500/20 rounded-lg">
              <MessageSquareCode className="w-5 h-5 text-purple-400" />
            </div>
            <span className="font-semibold text-lg tracking-wide">
              Chatbot
            </span>
          </div>
          <div className="flex items-center gap-2">
            {activeDocumentId && (
              <div className="px-2.5 py-1 text-[11px] font-medium bg-blue-900/30 text-blue-300 border border-blue-500/30 rounded-full flex items-center gap-1.5">
                <FileText size={11} />
                <span className="hidden sm:inline">Active Doc</span>
              </div>
            )}
            <div className="px-2.5 py-1 text-[11px] font-medium bg-emerald-900/30 text-emerald-300 border border-emerald-500/30 rounded-full flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 status-pulse"></span>
              <span className="hidden sm:inline">Connected</span>
            </div>
          </div>
        </header>

        <div className="relative z-10 flex-1 overflow-hidden flex flex-col h-full">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Layout;
