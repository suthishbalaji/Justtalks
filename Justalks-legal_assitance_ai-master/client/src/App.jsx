import './App.css';
import {Route,Routes,Navigate} from 'react-router-dom';
import Login from './components/pages/login.jsx';
import Signup from './components/pages/signup.jsx';
import Chatpage from './components/pages/chat.jsx';
import ForgotPassword from './components/pages/ForgotPassword.jsx';
import ResetPassword from './components/pages/ResetPassword.jsx';
import HomePage from './components/pages/HomePage.jsx';
import Community from './components/pages/community.jsx';
import About  from './components/pages/about.jsx';
import LawMap from './components/pages/lawmap.jsx';
function App() {
  const user = localStorage.getItem("token");

  return (
    <Routes>
      <Route path="/" element={user ? <HomePage /> : <Navigate replace to="/login" />} />
      <Route path="/chat/:id" element={user ? <Chatpage /> : <Navigate replace to="/login" />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:id/:token" element={<ResetPassword />} />
      <Route path="/community" element = {user ? <Community /> : <Navigate replace to="/login" />} />
      <Route path="/about" element = {user ? <About /> : <Navigate replace to="/login" />} />
      <Route path="/lawmap" element = {user ? <LawMap /> : <Navigate replace to="/login" />} />
      {/* Catch-all redirect */}
      <Route path="*" element={<Navigate replace to="/" />} />
    </Routes>
  )
}

export default App
