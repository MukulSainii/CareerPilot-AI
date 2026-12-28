import { useCallback, useEffect, useState } from 'react';
import { fetchDashboardSummary } from '../services/dashboardService';
import { fetchHealthStatus } from '../services/healthService';
import { fetchAnalyses, fetchJobs } from '../services/jobService';
import { fetchApplications } from '../services/applicationService';
import { fetchResumes } from '../services/resumeService';

export function useDashboardData() {
  const [data, setData] = useState({
    health: null,
    summary: null,
    jobs: [],
    analyses: [],
    applications: [],
    resumes: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, summaryRes, jobsRes, analysesRes, appsRes, resumesRes] =
        await Promise.allSettled([
          fetchHealthStatus(),
          fetchDashboardSummary(),
          fetchJobs(),
          fetchAnalyses(),
          fetchApplications(),
          fetchResumes(),
        ]);

      const health = healthRes.status === 'fulfilled' ? healthRes.value : null;
      const summary = summaryRes.status === 'fulfilled' ? summaryRes.value : null;
      const jobs = jobsRes.status === 'fulfilled' && Array.isArray(jobsRes.value) ? jobsRes.value : [];
      const analyses =
        analysesRes.status === 'fulfilled' && Array.isArray(analysesRes.value)
          ? analysesRes.value
          : [];
      const applications =
        appsRes.status === 'fulfilled' && Array.isArray(appsRes.value) ? appsRes.value : [];
      const resumes =
        resumesRes.status === 'fulfilled' && Array.isArray(resumesRes.value)
          ? resumesRes.value
          : [];

      if (healthRes.status === 'rejected' && summaryRes.status === 'rejected') {
        const err = healthRes.reason || summaryRes.reason;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            'Unable to reach backend API. Please confirm the server is running.'
        );
      }

      setData({ health, summary, jobs, analyses, applications, resumes });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...data, loading, error, reload: load };
}
