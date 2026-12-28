import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppDataProvider } from './contexts/AppDataContext';
import AppLayout from './layouts/AppLayout';
import DashboardOverviewPage from './pages/DashboardOverviewPage.jsx';
import JobsPage from './pages/JobsPage.jsx';
import AiMatchAnalysisPage from './pages/AiMatchAnalysisPage.jsx';
import ApplicationsPage from './pages/ApplicationsPage.jsx';
import AppliedJobsPage from './pages/AppliedJobsPage.jsx';
import ExternalApplicationsPage from './pages/ExternalApplicationsPage.jsx';
import ResumeManagementPage from './pages/ResumeManagementPage.jsx';
import ApplicationAnalyticsPage from './pages/ApplicationAnalyticsPage.jsx';
import AiAgentActivityPage from './pages/AiAgentActivityPage.jsx';
import PreferencesPage from './pages/PreferencesPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

function App() {
  return (
    <AppDataProvider>
      <AppLayout>
        <Routes>
          <Route path="/" element={<DashboardOverviewPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/ai-match" element={<AiMatchAnalysisPage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/applied-jobs" element={<AppliedJobsPage />} />
          <Route path="/external-applications" element={<ExternalApplicationsPage />} />
          <Route path="/resumes" element={<ResumeManagementPage />} />
          <Route path="/analytics" element={<ApplicationAnalyticsPage />} />
          <Route path="/agent-activity" element={<AiAgentActivityPage />} />
          <Route path="/preferences" element={<PreferencesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
    </AppDataProvider>
  );
}

export default App;
