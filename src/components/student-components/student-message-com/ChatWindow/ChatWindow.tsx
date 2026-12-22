
import type { FC } from 'react';
import { useRef, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import ChatHeader from './ChatHeader';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import type { Chat, Message } from '../../../../types/mentor-meaasges.types';

const DIRECT_CHAT_UNAVAILABLE_MESSAGE = 'This conversation is unavailable.';

interface ChatWindowProps {
  chat: Chat;
  messages: Message[];
  currentUserId: string;
  onSendMessage: (content: string) => void;
  onBack?: () => void;
  showBackButton?: boolean;
  onEditMessage?: (messageId: string, content: string) => Promise<void>;
  onDeleteMessage?: (messageId: string) => Promise<void>;
  onViewMembers?: () => void;
  isMembersOpen?: boolean;
  unavailable?: boolean;
}

const ChatWindow: FC<ChatWindowProps> = ({
  chat,
  messages,
  currentUserId,
  onSendMessage,
  onBack,
  showBackButton,
  onEditMessage,
  onDeleteMessage,
  onViewMembers,
  isMembersOpen,
  unavailable = false,
}) => {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');

  useEffect(() => {
    const el = scrollAreaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (editingId) editTextareaRef.current?.focus();
  }, [editingId]);

  useEffect(() => {
    setEditingId(null);
  }, [chat.id]);

  const isOwn = (msg: Message) =>
    !!currentUserId &&
    msg.senderId.toLowerCase().trim() === currentUserId.toLowerCase().trim();

  const handleEditStart = (msg: Message) => {
    setEditingId(msg.id);
    setEditingContent(msg.content);
  };

  const handleEditCancel = () => {
    setEditingId(null);
    setEditingContent('');
  };

  const handleEditSave = async () => {
    if (!editingId || !onEditMessage) return;
    await onEditMessage(editingId, editingContent);
    setEditingId(null);
    setEditingContent('');
  };

  const visibleMessages = messages.filter(m => !m.deleted && m.content !== '');

  if (unavailable) {
    return (
      <div className="flex-1 flex flex-col overflow-hidden bg-white relative min-h-0">
        <div
          role="status"
          className="flex-1 flex items-center justify-center px-6 py-4 bg-[#FAFAFA]"
        >
          <p className="text-sm text-gray-600 text-center">{DIRECT_CHAT_UNAVAILABLE_MESSAGE}</p>
        </div>
        <div className="flex-shrink-0">
          <MessageInput onSend={onSendMessage} disabled />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white relative min-h-0">
      <div className="flex-shrink-0">
        <ChatHeader
          chat={chat}
          onBack={onBack}
          showBackButton={showBackButton}
          onViewMembers={onViewMembers}
          isMembersOpen={isMembersOpen}
        />
      </div>

      <div
        ref={scrollAreaRef}
        className="flex-1 min-h-0 overflow-y-auto px-5 py-4 bg-[#FAFAFA] space-y-1"
        style={{ scrollbarWidth: 'thin', scrollbarColor: '#e5e7eb transparent' }}
      >
        {visibleMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full gap-2 text-center">
            <MessageCircle className="w-5 h-5 text-gray-400" />
            <p className="text-sm text-gray-400">No messages yet. Say hello!</p>
          </div>
        ) : (
          visibleMessages.map(message => {
            const own = isOwn(message);

            if (editingId === message.id) {
              return (
                <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'} mb-2`}>
                  <div className="w-full max-w-xs md:max-w-md">
                    <textarea
                      ref={editTextareaRef}
                      value={editingContent}
                      onChange={(e) => setEditingContent(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleEditSave(); }
                        if (e.key === 'Escape') handleEditCancel();
                      }}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#0c2d48] focus:outline-none resize-none bg-white"
                      rows={2}
                    />
                    <div className="flex gap-2 mt-1 justify-end">
                      <button onClick={handleEditCancel}
                        className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1">Cancel</button>
                      <button onClick={handleEditSave}
                        className="text-xs text-white bg-[#0c2d48] hover:bg-[#083a62] px-3 py-1 rounded-lg">Save</button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <MessageBubble
                key={message.id}
                message={message}
                isOwn={own}
                isGroupChat={chat.mode === 'room'}
                onEdit={own && typeof onEditMessage === 'function' ? () => handleEditStart(message) : undefined}
                onDelete={own && typeof onDeleteMessage === 'function' ? () => onDeleteMessage(message.id) : undefined}
              />
            );
          })
        )}
      </div>

      <div className="flex-shrink-0">
        <MessageInput onSend={onSendMessage} />
      </div>
    </div>
  );
};

export default ChatWindow;