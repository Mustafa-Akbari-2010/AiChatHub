import { Navigate, useLocation } from 'react-router-dom'
import { useUser } from '../store/useUser'

function ProtectedRoute({ children }) {
  const isAuthenticated = useUser((state) => state.isAuthenticated)
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children
}

export default ProtectedRoute
