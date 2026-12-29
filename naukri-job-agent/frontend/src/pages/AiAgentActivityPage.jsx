import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import HourglassEmptyOutlinedIcon from '@mui/icons-material/HourglassEmptyOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import { fetchAnalyses, fetchJobs } from '../services/jobService';
import { fetchApplications, fetchAuditLogs } from '../services/applicationService';
import { fetchResumes } from '../services/resumeService';
import StatCard from '../components/StatCard';
import ActivityTimeline from '../components/ActivityTimeline';
import LoadingState from '../components/LoadingState';
import { buildActivityEvents } from '../utils/analyticsHelpers';

function AiAgentActivityPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [jobsRes, analysesRes, resumesRes, appsRes] = await Promise.allSettled([
        fetchJobs(),
        fetchAnalyses(),
        fetchResumes(),
        fetchApplications(),
      ]);

      const jobs = jobsRes.status === 'fulfilled' && Array.isArray(jobsRes.value) ? jobsRes.value : [];
      const analyses =
        analysesRes.status === 'fulfilled' && Array.isArray(analysesRes.value) ? analysesRes.value : [];
      const resumes =
        resumesRes.status === 'fulfilled' && Array.isArray(resumesRes.value) ? resumesRes.value : [];
      const applications =
        appsRes.status === 'fulfilled' && Array.isArray(appsRes.value) ? appsRes.value : [];

      // Fetch real audit logs for up to 15 most recent applications
      const recentApps = [...applications]
        .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
        .slice(0, 15);

      const auditResults = await Promise.allSettled(
        recentApps.map((app) => fetchAuditLogs(app.id))
      );
      const auditLogs = [];
      auditResults.forEach((res) => {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
          auditLogs.push(...res.value);
        }
      });

      const timeline = buildActivityEvents({ jobs, analyses, resumes, applications, auditLogs });
      setEvents(timeline);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load agent activity.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const counts = useMemo(() => {
    return {
      total: events.length,
      completed: events.filter((e) => e.status === 'COMPLETED').length,
      pending: events.filter((e) => e.status === 'PENDING').length,
      failed: events.filter((e) => e.status === 'FAILED').length,
    };
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (statusFilter && e.status !== statusFilter) return false;
      if (categoryFilter && e.category !== categoryFilter) return false;
      return true;
    });
  }, [events, statusFilter, categoryFilter]);

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
      >
        <Box>
          <Typography variant="h5" fontWeight={700}>
            AI Agent Activity
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Real execution history derived from job discoveries, resume parsing, AI match analyses,
            and application audit logs.
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadActivity} disabled={loading}>
          Refresh Logs
        </Button>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Total Events" value={counts.total} icon={<TimelineOutlinedIcon />} tone="primary" loading={loading} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Completed" value={counts.completed} icon={<CheckCircleOutlineIcon />} tone="success" loading={loading} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Pending" value={counts.pending} icon={<HourglassEmptyOutlinedIcon />} tone="warning" loading={loading} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Failed / Rejected" value={counts.failed} icon={<ErrorOutlineIcon />} tone="error" loading={loading} />
        </Grid>
      </Grid>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 2 }}
          >
            <Typography variant="h6" fontWeight={700}>
              Execution Timeline ({filteredEvents.length})
            </Typography>
            <Stack direction="row" spacing={1.25}>
              <TextField
                select
                size="small"
                label="Category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                sx={{ minWidth: 140 }}
              >
                <MenuItem value="">All Categories</MenuItem>
                <MenuItem value="Discovery">Discovery</MenuItem>
                <MenuItem value="Resume">Resume</MenuItem>
                <MenuItem value="AI Match">AI Match</MenuItem>
                <MenuItem value="Application">Application</MenuItem>
              </TextField>
              <TextField
                select
                size="small"
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                sx={{ minWidth: 140 }}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="COMPLETED">Completed</MenuItem>
                <MenuItem value="PENDING">Pending</MenuItem>
                <MenuItem value="FAILED">Failed / Rejected</MenuItem>
              </TextField>
            </Stack>
          </Stack>
          <Divider sx={{ mb: 1.5 }} />

          {loading ? (
            <LoadingState variant="table" rows={6} />
          ) : (
            <ActivityTimeline events={filteredEvents} showStatusBadge />
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}

export default AiAgentActivityPage;
