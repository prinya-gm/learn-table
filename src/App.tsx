import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppDataProvider } from './context/AppDataContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { InstitutionPage } from './pages/InstitutionPage';
import { SemestersPage } from './pages/SemestersPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { TeachersPage } from './pages/TeachersPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { GroupsPage } from './pages/GroupsPage';
import { RoomsPage } from './pages/RoomsPage';
import { ConstraintsPage } from './pages/ConstraintsPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { SchedulerPage } from './pages/SchedulerPage';
import { TimetableViewPage } from './pages/TimetableViewPage';

export const App: React.FC = () => {
  return (
    <AppDataProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/institution" element={<InstitutionPage />} />
            <Route path="/semesters" element={<SemestersPage />} />
            <Route path="/departments" element={<DepartmentsPage />} />
            <Route path="/teachers" element={<TeachersPage />} />
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route path="/groups" element={<GroupsPage />} />
            <Route path="/rooms" element={<RoomsPage />} />
            <Route
              path="/hard-constraints"
              element={<ConstraintsPage category="hard" />}
            />
            <Route
              path="/soft-constraints"
              element={<ConstraintsPage category="soft" />}
            />
            <Route path="/assignments" element={<AssignmentsPage />} />
            <Route path="/scheduler" element={<SchedulerPage />} />
            <Route path="/timetable" element={<TimetableViewPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppDataProvider>
  );
};

export default App;
