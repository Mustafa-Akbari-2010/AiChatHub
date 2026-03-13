import { Navigate, Route, Routes } from 'react-router-dom'
import Home from '../home/pages/Home'
import Login from '../auth/components/Login'
import Sign_UpPage from '../auth/components/Sign_UpPage'
import VerifyEmailPage from '../auth/pages/VerifyEmailPage'
import ProtectedRoute from './ProtectedRoute'

function MyRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/home" replace />} />
      <Route
        path="/home"
        element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        }
      />
      <Route
        path="/c/:chatId"
        element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        }
      />
      <Route path="/signup" element={<Sign_UpPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  )
}

export default MyRoutes
