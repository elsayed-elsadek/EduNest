import { act, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chat } from '../../../../types/mentor-meaasges.types';

const {
  locationMock,
  chatListMock,
  chatWindowMock,
  emptyStateMock,
  directMock,
  roomMock,
} = vi.hoisted(() => ({
  locationMock: { state: null as unknown },
  chatListMock: vi.fn(),
  chatWindowMock: vi.fn(),
  emptyStateMock: vi.fn(),
  directMock: {
    loading: false,
    conversationsLoaded: true,
    chats: [] as Chat[],
    messages: [] as unknown[],
    myEmail: 'mentor@example.com',
    unavailable: false,
    pendingResolvedChat: null as Chat | null,
    openConversation: vi.fn(),
    sendMessage: vi.fn(),
    handleEditMessage: vi.fn(),
    handleDeleteMessage: vi.fn(),
    markUnavailable: vi.fn(),
    clearUnavailable: vi.fn(),
    beginPendingDirectChat: vi.fn(),
    cancelPendingDirectChat: vi.fn(),
    clearPendingResolvedChat: vi.fn(),
    refetchConversations: vi.fn(),
  },
  roomMock: {
    loading: false,
    rooms: [] as unknown[],
    messages: [] as unknown[],
    myEmail: '',
    openRoom: vi.fn(),
    sendMessage: vi.fn(),
    handleEditMessage: vi.fn(),
    handleDeleteMessage: vi.fn(),
    handleDeleteRoom: vi.fn(),
    handleUpdateRoomImage: vi.fn(),
    refetchRooms: vi.fn(),
  },
}));

vi.mock('react-router-dom', () => ({ useLocation: () => locationMock }));

vi.mock('../../../../components/layout/Dash-layout', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('../../../../components/mentor-components/mentor-message-com/ChatList/ChatList', () => ({
  default: (props: unknown) => { chatListMock(props); return null; },
}));

vi.mock('../../../../components/mentor-components/mentor-message-com/ChatWindow/ChatWindow', () => ({
  default: (props: unknown) => { chatWindowMock(props); return null; },
}));

vi.mock('../../../../components/mentor-components/mentor-message-com/EmptyState/EmptyState', () => ({
  default: () => { emptyStateMock(); return null; },
}));

vi.mock('../../../../components/mentor-components/mentor-message-com/CreateRoomModal', () => ({
  default: () => null,
}));

vi.mock('../../../../components/mentor-components/mentor-message-com/RoomImageModal', () => ({
  default: () => null,
}));

vi.mock('../../../../hooks/Usedirectchat', () => ({ useDirectChat: () => directMock }));
vi.mock('../../../../hooks/Useroomchat', () => ({ useRoomChat: () => roomMock }));

import Messages from '../Messages';

const EXISTING_CHAT: Chat = {
  id: 'direct-conv-uuid',
  mode: 'direct',
  userId: 'student@example.com',
  userName: 'Existing Student',
  lastMessage: '',
  timestamp: '',
  unreadCount: 0,
  conversationId: 'conv-uuid',
};

type WindowProps = {
  chat: Chat;
  unavailable: boolean;
  onSendMessage: (content: string) => void;
};

const lastWindowProps = (): WindowProps =>
  chatWindowMock.mock.calls.at(-1)?.[0] as WindowProps;

beforeEach(() => {
  vi.clearAllMocks();
  locationMock.state = null;
  directMock.loading = false;
  directMock.conversationsLoaded = true;
  directMock.chats = [];
  directMock.messages = [];
  directMock.unavailable = false;
  directMock.myEmail = 'mentor@example.com';
  directMock.pendingResolvedChat = null;
  roomMock.loading = false;
  roomMock.rooms = [];
  roomMock.messages = [];
});

describe('mentor Messages direct navigation', () => {
  it('opens a pending first-time chat and sends the first message to the recipient', () => {
    locationMock.state = {
      openDirectChatWith: {
        email: '  NEW@Example.com  ',
        name: 'New Student',
        avatar: '/avatars/new.png',
      },
    };

    render(<Messages />);

    expect(directMock.beginPendingDirectChat).toHaveBeenCalledWith('new@example.com');
    expect(directMock.markUnavailable).not.toHaveBeenCalled();
    expect(directMock.openConversation).not.toHaveBeenCalled();
    expect(screen.queryByText('This conversation is unavailable.')).not.toBeInTheDocument();

    const windowProps = lastWindowProps();
    expect(windowProps.chat).toMatchObject({
      id: 'pending-direct-chat',
      mode: 'direct',
      userId: 'new@example.com',
      userName: 'New Student',
    });
    expect(windowProps.unavailable).toBe(false);

    act(() => { windowProps.onSendMessage('first hello'); });
    expect(directMock.sendMessage).toHaveBeenCalledWith('new@example.com', 'first hello');
  });

  it('waits for the conversation list before deciding the chat is new', () => {
    locationMock.state = {
      openDirectChatWith: { email: 'new@example.com', name: 'New Student' },
    };
    directMock.conversationsLoaded = false;

    const { rerender } = render(<Messages />);

    expect(directMock.beginPendingDirectChat).not.toHaveBeenCalled();
    expect(directMock.markUnavailable).not.toHaveBeenCalled();

    directMock.conversationsLoaded = true;
    rerender(<Messages />);

    expect(directMock.beginPendingDirectChat).toHaveBeenCalledWith('new@example.com');
  });

  it('opens an existing conversation and keeps messaging functional', () => {
    locationMock.state = {
      openDirectChatWith: { email: 'STUDENT@EXAMPLE.COM', name: 'Existing Student' },
    };
    directMock.chats = [EXISTING_CHAT];

    render(<Messages />);

    expect(directMock.markUnavailable).not.toHaveBeenCalled();
    expect(directMock.clearUnavailable).toHaveBeenCalled();
    expect(directMock.beginPendingDirectChat).not.toHaveBeenCalled();
    expect(directMock.openConversation).toHaveBeenCalledWith(EXISTING_CHAT);
    expect(screen.queryByText('This conversation is unavailable.')).not.toBeInTheDocument();

    const windowProps = lastWindowProps();
    expect(windowProps.chat).toBe(EXISTING_CHAT);
    expect(windowProps.unavailable).toBe(false);

    act(() => { windowProps.onSendMessage('hello student'); });
    expect(directMock.sendMessage).toHaveBeenCalledWith(EXISTING_CHAT.userId, 'hello student');
  });

  it('switches to the real conversation id when the first message is echoed back', () => {
    directMock.chats = [EXISTING_CHAT];
    directMock.pendingResolvedChat = EXISTING_CHAT;

    render(<Messages />);

    expect(lastWindowProps().chat).toBe(EXISTING_CHAT);
    expect(directMock.clearPendingResolvedChat).toHaveBeenCalledTimes(1);
  });

  it('passes the hook unavailable state to ChatWindow for history failures', () => {
    locationMock.state = {
      openDirectChatWith: { email: 'student@example.com', name: 'Existing Student' },
    };
    directMock.chats = [EXISTING_CHAT];
    directMock.unavailable = true;

    render(<Messages />);

    expect(chatWindowMock).toHaveBeenCalledWith(
      expect.objectContaining({ chat: EXISTING_CHAT, unavailable: true }),
    );
  });
});
