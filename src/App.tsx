import { Routes, Route } from 'react-router'
import Home from './pages/Home'
import Login from "./pages/Login"
import NotFound from "./pages/NotFound"
import PassengerApp from './pages/PassengerApp'
import DriverApp from './pages/DriverApp'
import AdminApp from './pages/AdminApp'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/app" element={<PassengerApp />} />
      <Route path="/driver" element={<DriverApp />} />
      <Route path="/admin" element={<AdminApp />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
