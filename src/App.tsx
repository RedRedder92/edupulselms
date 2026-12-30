import React, { useState } from 'react';
import { LmsProvider, useLms } from './context/LmsContext';
import { LoginPage } from './components/LoginPage';
import { AppShell, type NavTab } from './components/AppShell';
import { DashboardHome } from './components/DashboardHome';
import { OrgManager } from './components/OrgManager';
import { MaterialsModule } from './components/MaterialsModule';
import { AssignmentsModule } from './components/AssignmentsModule';
import { QuizModule } from './components/QuizModule';
import { AttendanceJournalModule } from './components/AttendanceJournalModule';
import { GradebookModule } from './components/GradebookModule';
import { CommunityModule } from './components/CommunityModule';
import { AuditLogModule } from './components/AuditLogModule';
import { ProfileSettings } from './components/ProfileSettings';

const LmsRouter: React.FC = () => {
  const { currentUser } = useLms();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');

  if (!currentUser) {
    return <LoginPage />;
  }

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'dashboard' && <DashboardHome onNavigate={setActiveTab} />}
      {activeTab === 'org' && <OrgManager />}
      {activeTab === 'materials' && <MaterialsModule />}
      {activeTab === 'assignments' && <AssignmentsModule />}
      {activeTab === 'quizzes' && <QuizModule />}
      {activeTab === 'attendance' && <AttendanceJournalModule />}
      {activeTab === 'gradebook' && <GradebookModule />}
      {activeTab === 'community' && <CommunityModule />}
      {activeTab === 'audit' && <AuditLogModule />}
      {activeTab === 'profile' && <ProfileSettings />}
    </AppShell>
  );
};

export function App() {
  return (
    <LmsProvider>
      <LmsRouter />
    </LmsProvider>
  );
}

export default App;
