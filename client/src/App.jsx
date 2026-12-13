import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { PageLoader } from './components/ui';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import People from './pages/People';
import Departments from './pages/Departments';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import Attendance from './pages/Attendance';
import Assignments from './pages/Assignments';
import AssignmentDetail from './pages/AssignmentDetail';
import Exams from './pages/Exams';
import ExamResults from './pages/ExamResults';
import Announcements from './pages/Announcements';
import AIAssistant from './pages/AIAssistant';
import Insights from './pages/Insights';
import Profile from './pages/Profile';

function Protected({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Register />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/students" element={<Protected roles={['admin', 'faculty']}><People role="student" /></Protected>} />
        <Route path="/students/:id/insights" element={<Protected roles={['admin', 'faculty']}><Insights /></Protected>} />
        <Route path="/faculty" element={<Protected roles={['admin']}><People role="faculty" /></Protected>} />
        <Route path="/departments" element={<Protected roles={['admin']}><Departments /></Protected>} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/courses/:id" element={<CourseDetail />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/assignments" element={<Assignments />} />
        <Route path="/assignments/:id" element={<AssignmentDetail />} />
        <Route path="/exams" element={<Exams />} />
        <Route path="/exams/:id" element={<Protected roles={['admin', 'faculty']}><ExamResults /></Protected>} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/insights" element={<Protected roles={['student']}><Insights /></Protected>} />
        <Route path="/ai" element={<AIAssistant />} />
        <Route path="/profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
