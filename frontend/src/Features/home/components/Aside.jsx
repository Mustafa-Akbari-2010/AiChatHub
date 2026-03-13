import { useMemo, useState } from 'react'
import { FiChevronLeft, FiEdit2, FiMessageSquare, FiSearch, FiTrash2, FiUser } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { useChatStore } from '../../store/useChatStore'
import { useUser } from '../../store/useUser'

const getDayLabel = (isoDate) => {
  const date = new Date(isoDate)
  const now = new Date()

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.floor((startOfToday - startOfDate) / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'

  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

function Aside() {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [search, setSearch] = useState('')
  const chats = useChatStore((state) => state.chats)
  const activeChatId = useChatStore((state) => state.activeChatId)
  const startNewChat = useChatStore((state) => state.startNewChat)
  const setActiveChatId = useChatStore((state) => state.setActiveChatId)
  const deleteChat = useChatStore((state) => state.deleteChat)
  const isChatsLoading = useChatStore((state) => state.isChatsLoading)
  const clearChats = useChatStore((state) => state.clearChats)
  const currentUser = useUser((state) => state.currentUser)
  const logout = useUser((state) => state.logout)
  const navigate = useNavigate()

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase()
    return chats
      .filter((chat) => (q ? chat.title.toLowerCase().includes(q) : true))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [chats, search])

  const grouped = useMemo(() => {
    const map = new Map()
    for (const chat of filteredChats) {
      const label = getDayLabel(chat.createdAt)
      if (!map.has(label)) map.set(label, [])
      map.get(label).push(chat)
    }
    return Array.from(map.entries())
  }, [filteredChats])

  const onNewChat = () => {
    startNewChat()
    navigate('/home')
  }

  const onDeleteChat = async (event, chatId) => {
    event.stopPropagation()
    const result = await deleteChat(chatId)
    if (!result.deleted || !result.wasActive) return

    if (result.nextActiveChatId) {
      navigate(`/c/${result.nextActiveChatId}`, { replace: true })
      return
    }

    navigate('/home', { replace: true })
  }

  const onLogout = () => {
    logout()
    clearChats()
    navigate('/login', { replace: true })
  }

  return (
    <aside
      className={`h-full bg-[var(--bg-elev)] flex flex-col transition-all duration-200 ${
        isCollapsed ? 'w-[76px]' : 'w-[260px]'
      }`}
    >
      <div className="space-y-2 px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          {!isCollapsed && <p className="text-sm font-semibold tracking-tight text-[var(--text)]">Chats</p>}
          <button
            onClick={() => setIsCollapsed((value) => !value)}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-transparent text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--hover)] hover:text-[var(--text)] ${
              isCollapsed ? 'mx-auto' : ''
            }`}
            aria-label="Toggle sidebar"
          >
            <FiChevronLeft className={`transition-transform ${isCollapsed ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <button
          onClick={onNewChat}
          className={`flex h-10 w-full items-center rounded-lg bg-transparent px-3 text-sm text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)] ${
            isCollapsed ? 'justify-center' : 'gap-2'
          }`}
          title="New Chat"
        >
          <FiEdit2 className="shrink-0" />
          {!isCollapsed && 'New Chat'}
        </button>

        {isCollapsed ? (
          <button
            className="flex h-9 w-full items-center justify-center rounded-lg bg-transparent text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--hover)] hover:text-[var(--text)]"
            title="Search chats"
          >
            <FiSearch />
          </button>
        ) : (
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats"
              className="h-9 w-full rounded-lg bg-transparent pl-9 pr-3 text-sm text-[var(--text)] outline-none transition-colors duration-150 placeholder:text-[var(--muted)] hover:bg-[var(--hover)] focus:bg-[var(--hover)]"
            />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-3 scroll-smooth">
        {isChatsLoading && !isCollapsed && (
          <p className="text-xs text-[var(--muted)] px-2 py-1.5">Loading chats...</p>
        )}
        {grouped.length === 0 ? (
          !isCollapsed && !isChatsLoading && <p className="text-xs text-[var(--muted)] px-2 py-1.5">No chats found</p>
        ) : (
          grouped.map(([label, items]) => (
            <div key={label}>
              {!isCollapsed && (
                <p className="mb-1 px-2 text-[11px] uppercase tracking-wide text-[var(--muted)]">{label}</p>
              )}
              <div className="space-y-1.5">
                {items.map((chat) => (
                  <div
                    key={chat.id}
                    className={`group w-full rounded-lg text-sm chat-fade-in transition-colors duration-150 ${
                      activeChatId === chat.id
                        ? 'bg-[var(--active)] text-[var(--text)]'
                        : 'bg-transparent text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
                    }`}
                    title={chat.title}
                  >
                    {isCollapsed ? (
                      <button
                        onClick={() => {
                          setActiveChatId(chat.id)
                          navigate(`/c/${chat.id}`)
                        }}
                        className="h-9 w-full flex items-center justify-center"
                      >
                        <FiMessageSquare />
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setActiveChatId(chat.id)
                            navigate(`/c/${chat.id}`)
                          }}
                          className="flex-1 truncate text-left px-3 py-1.5"
                        >
                          {chat.title}
                        </button>
                        <button
                          onClick={(event) => onDeleteChat(event, chat.id)}
                          className={`mr-1 h-7 w-7 rounded-md flex items-center justify-center transition-all duration-150 ${
                            activeChatId === chat.id
                              ? 'text-[var(--text)]/70 hover:text-red-400 hover:bg-red-500/10'
                              : 'opacity-0 group-hover:opacity-100 text-[var(--muted)] hover:text-red-400 hover:bg-red-500/10'
                          }`}
                          title="Delete chat"
                          aria-label="Delete chat"
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="px-3 py-3 space-y-2">
        <button
          className={`w-full rounded-lg bg-transparent text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--hover)] hover:text-[var(--text)] ${
            isCollapsed ? 'h-10 flex items-center justify-center' : 'h-10 px-3 flex items-center gap-3'
          }`}
          title={currentUser?.fullName || 'My Account'}
        >
          <FiUser />
          {!isCollapsed && (
            <span className="truncate text-sm">{currentUser?.fullName || 'My Account'}</span>
          )}
        </button>
        {!isCollapsed && (
          <button
            onClick={onLogout}
            className="w-full h-9 rounded-lg bg-transparent text-left px-3 text-sm text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--hover)] hover:text-[var(--text)]"
          >
            Logout
          </button>
        )}
      </div>
    </aside>
  )
}

export default Aside
