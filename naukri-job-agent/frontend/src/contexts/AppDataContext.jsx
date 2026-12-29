import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchDashboardSummary } from '../services/dashboardService';
import { fetchHealthStatus } from '../services/healthService';
import { fetchResumes } from '../services/resumeService';

const AppDataContext = createContext({
  summary: null,
  health: null,
  userProfile: { name: 'Candidate', email: 'Configure resume to personalize', initials: 'CP' },
  pendingCount: 0,
  externalPendingCount: 0,
  notifications: [],
  refreshShellData: async () => {},
});

function deriveInitials(name) {
  if (!name || typeof name !== 'string') return 'CP';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppDataProvider({ children }) {
  const [summary, setSummary] = useState(null);
  const [health, setHealth] = useState(null);
  const [userProfile, setUserProfile] = useState({
    name: 'CareerPilot User',
    email: 'Upload resume to sync profile',
    initials: 'CP',
  });

  const refreshShellData = useCallback(async () => {
    const [summaryRes, healthRes, resumesRes] = await Promise.allSettled([
      fetchDashboardSummary(),
      fetchHealthStatus(),
      fetchResumes(),
    ]);

    if (summaryRes.status === 'fulfilled' && summaryRes.value) {
      setSummary(summaryRes.value);
    }
    if (healthRes.status === 'fulfilled' && healthRes.value) {
      setHealth(healthRes.value);
    }
    if (resumesRes.status === 'fulfilled' && Array.isArray(resumesRes.value) && resumesRes.value.length > 0) {
      const original = resumesRes.value.find((r) => r.isOriginal) || resumesRes.value[0];
      const name = original?.parsedData?.name || 'CareerPilot User';
      const email = original?.parsedData?.email || `${resumesRes.value.length} resume(s) uploaded`;
      setUserProfile({
        name,
        email,
        initials: deriveInitials(name),
      });
    }
  }, []);

  useEffect(() => {
    refreshShellData();
  }, [refreshShellData]);

  const pendingCount = useMemo(() => {
    if (!summary) return 0;
    return summary.pendingAiApplications ?? summary.pendingApprovals ?? 0;
  }, [summary]);

  const externalPendingCount = useMemo(() => {
    if (!summary) return 0;
    return summary.manualApplicationsPending ?? 0;
  }, [summary]);

  const notifications = useMemo(() => {
    const items = [];
    if (pendingCount > 0) {
      items.push({
        id: 'pending-approvals',
        title: `${pendingCount} AI application${pendingCount === 1 ? '' : 's'} awaiting approval`,
        subtitle: 'Explicit human review required before submission.',
        severity: 'warning',
        link: '/applications',
      });
    }
    if (externalPendingCount > 0) {
      items.push({
        id: 'external-pending',
        title: `${externalPendingCount} external website application${externalPendingCount === 1 ? '' : 's'} pending`,
        subtitle: 'Apply on the company career portal and confirm manually.',
        severity: 'info',
        link: '/external-applications',
      });
    }
    if ((summary?.failedApplications ?? 0) > 0) {
      items.push({
        id: 'failed-apps',
        title: `${summary.failedApplications} failed application${summary.failedApplications === 1 ? '' : 's'}`,
        subtitle: 'Check AI Agent Activity for details.',
        severity: 'error',
        link: '/agent-activity',
      });
    }
    if ((summary?.interviewsScheduled ?? 0) > 0) {
      items.push({
        id: 'interviews',
        title: `${summary.interviewsScheduled} interview${summary.interviewsScheduled === 1 ? '' : 's'} scheduled`,
        subtitle: 'Track progress in Applied Jobs.',
        severity: 'success',
        link: '/applied-jobs',
      });
    }
    return items;
  }, [summary, pendingCount, externalPendingCount]);

  const value = useMemo(
    () => ({
      summary,
      health,
      userProfile,
      pendingCount,
      externalPendingCount,
      notifications,
      refreshShellData,
    }),
    [summary, health, userProfile, pendingCount, externalPendingCount, notifications, refreshShellData]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  return useContext(AppDataContext);
}
