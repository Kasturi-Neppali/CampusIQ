import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useFetch from '../lib/useFetch';
import { Card, CardHeader, Badge, Table, Avatar, PageLoader, ErrorBox } from '../components/ui';

export default function CourseDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const staff = user.role !== 'student';
  const { data: c, loading, error } = useFetch(`/courses/${id}`);
  if (loading) return <PageLoader />;
  if (error) return <ErrorBox message={error} />;

  return (
    <div className="space-y-6">
      <Link to="/courses" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Courses</Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-2"><Badge tone="brand">{c.code}</Badge><Badge>Semester {c.semester}</Badge><Badge>{c.credits} credits</Badge><Badge>{c.department?.code}</Badge></div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">{c.title}</h1>
        <p className="mt-2 text-slate-600">{c.description}</p>
        {c.faculty && <div className="mt-4 flex items-center gap-3"><Avatar name={c.faculty.name} size="sm" /><div><p className="text-sm font-medium">{c.faculty.name}</p><p className="text-xs text-slate-500">{c.faculty.designation} · {c.faculty.email}</p></div></div>}
      </Card>
      {staff && (
        <Card>
          <CardHeader title={`Enrolled students (${c.students.length})`} icon={Users} />
          <Table rows={c.students} columns={[
            { key: 'rollNumber', label: 'Roll no.' },
            { key: 'name', label: 'Name' },
            { key: 'section', label: 'Section' },
          ]} />
        </Card>
      )}
    </div>
  );
}
