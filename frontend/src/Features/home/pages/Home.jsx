import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Aside from '../components/Aside'
import MainSection from '../components/MainSection'
import { useChatStore } from '../../store/useChatStore'

function Home() {
  const { chatId } = useParams()
  const navigate = useNavigate()
  const hydrateChats = useChatStore((state) => state.hydrateChats)
  const openChat = useChatStore((state) => state.openChat)
  const clearActiveChat = useChatStore((state) => state.clearActiveChat)

  useEffect(() => {
    hydrateChats()
  }, [hydrateChats])

  useEffect(() => {
    if (!chatId) {
      clearActiveChat()
      return
    }

    let isMounted = true
    const syncChat = async () => {
      const ok = await openChat(chatId)
      if (!ok && isMounted) {
        navigate('/home', { replace: true })
      }
    }
    syncChat()
    return () => {
      isMounted = false
    }
  }, [chatId, clearActiveChat, navigate, openChat])

  return (
    <main className="h-screen w-screen bg-[var(--bg)] text-[var(--text)] flex overflow-hidden">
      <Aside />
      <MainSection />
    </main>
  )
}

export default Home
