import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import MyRoutes from './Features/routes/MyRoutes'
import { useUser } from './Features/store/useUser'
import { useTheme } from './Features/store/useTheme'

function App() {
  const hydrateAuth = useUser((state) => state.hydrateAuth)
  const initTheme = useTheme((state) => state.initTheme)

  useEffect(() => {
    initTheme()
    hydrateAuth()
  }, [hydrateAuth, initTheme])

  return (
    <BrowserRouter>
      <MyRoutes />
    </BrowserRouter>
  )
}

export default App
