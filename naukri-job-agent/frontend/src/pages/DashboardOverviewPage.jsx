import React, { useEffect, useState, useCallback } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import RefreshIcon from '@mui/icons-material/Refresh';
import SecurityIcon from '@mui/icons-material/Security';
import StorageIcon from '@mui/icons-material/Storage';
import ApiIcon from '@mui/icons-material/Api';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { fetchHealthStatus } from '../services/healthService';
import { fetchDashboardSummary } from '../services/dashboardService';

const IMPLEMENTATION_PHASES = [
  { number: 1, title: 'Project Initialization & Health Check', status: 'COMPLETED' },
  { number: 2, title: 'Database Schema, Entities & Repositories', status: 'COMPLETED' },
  { number: 3, title: 'Resume Management (PDF / DOCX)', status: 'COMPLETED' },
  { number: 4, title: 'Job Discovery & Manual Import', status: 'COMPLETED' },
  { number: 5, title: 'Spring AI Job Analysis & Scoring', status: 'COMPLETED' },
  { number: 6, title: 'Factual Resume Customization', status: 'COMPLETED' },
  { number: 7, title: 'Application Preparation', status: 'COMPLETED' },
  { number: 8, title: 'Human Approval Workflow', status: 'COMPLETED' },
  { number: 9, title: 'Application Tracker & CSV Export', status: 'COMPLETED' },
  { number: 10, title: 'Integration & Final Testing', status: 'COMPLETED' },
  { number: 12, title: 'Applied Jobs & Status Tracking', status: 'COMPLETED' },
];

function DashboardOverviewPage() {
  const [health, setHealth] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthData, summaryData] = await Promise.all([
        fetchHealthStatus(),
        fetchDashboardSummary().catch(() => null),
      ]);
      setHealth(healthData);
      setSummary(summaryData);
    } catch (err) {
      setHealth(null);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to reach backend at /api/health'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const backendUp = health?.status === 'UP';
  const dbUp = health?.databaseStatus === 'UP';

  return (
    <>
      <Alert icon={<SecurityIcon />} severity="info" sx={{ mb: 3, borderRadius: 2 }}>
        <strong>Human-in-the-Loop Guarantee:</strong> This system never submits a job
        application automatically. Every application requires explicit approval for that
        specific job and version, enforced on the backend.
      </Alert>

      <Grid container spacing={3}>
        {summary && (
          <Grid size={{ xs: 12 }}>
            <Grid container spacing={2}>
              {[
                { label: 'Total Jobs Found', value: summary.totalJobsFound ?? 0, color: 'primary.main' },
                { label: 'Pending AI Applications', value: summary.pendingAiApplications ?? summary.pendingApprovals ?? 0, color: 'warning.main' },
                { label: 'Manual Applications Pending', value: summary.manualApplicationsPending ?? 0, color: 'info.main' },
                { label: 'Successfully Applied', value: summary.successfullyApplied ?? summary.applicationsSubmitted ?? 0, color: 'success.main' },
                { label: 'Shortlisted', value: summary.trackingShortlisted ?? 0, color: 'secondary.main' },
                { label: 'Interviews Scheduled', value: summary.interviewsScheduled ?? 0, color: 'warning.dark' },
                { label: 'Offers Received', value: summary.offersReceived ?? 0, color: 'success.dark' },
                { label: 'Rejected', value: summary.trackingRejected ?? 0, color: 'error.main' },
              ].map((stat) => (
                <Grid size={{ xs: 6, sm: 4, md: 3 }} key={stat.label}>
                  <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
                    <CardContent sx={{ textAlign: 'center', py: 2 }}>
                      <Typography variant="h4" fontWeight={700} sx={{ color: stat.color }}>
                        {stat.value}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {stat.label}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>

            <Paper elevation={0} sx={{ mt: 2, p: 2, border: '1px solid', borderColor: 'divider' }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
              >
                <Typography variant="body2" color="text.secondary">
                  Additional metrics: <strong>{summary.matchingJobs ?? 0}</strong> matching (&ge;{' '}
                  {summary.minimumMatchScore ?? 70}%),{' '}
                  <strong>{summary.failedApplications ?? 0}</strong> failed applications,{' '}
                  <strong>{summary.totalResumes ?? 0}</strong> resumes stored.
                </Typography>
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    component={RouterLink}
                    to="/applications"
                    endIcon={<ArrowForwardIcon />}
                  >
                    Pending Queues
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    component={RouterLink}
                    to="/applied-jobs"
                    endIcon={<ArrowForwardIcon />}
                  >
                    Applied Jobs
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          </Grid>
        )}

        <Grid size={{ xs: 12, md: 6 }}>
          <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', height: '100%' }}>
            <CardContent>
              <Stack
                direction="row"
                sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <ApiIcon color="primary" />
                  <Typography variant="h6" fontWeight={600}>
                    Backend API Status
                  </Typography>
                </Stack>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<RefreshIcon />}
                  onClick={checkHealth}
                  disabled={loading}
                >
                  Refresh
                </Button>
              </Stack>

              <Divider sx={{ mb: 2 }} />

              {loading ? (
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center', py: 2 }}>
                  <CircularProgress size={22} />
                  <Typography color="text.secondary">Checking /api/health...</Typography>
                </Stack>
              ) : error ? (
                <Alert severity="error" icon={<ErrorIcon />}>
                  Backend unreachable: {error}
                </Alert>
              ) : (
                <Stack spacing={1.5}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography color="text.secondary">API Status</Typography>
                    <Chip
                      icon={backendUp ? <CheckCircleIcon /> : <ErrorIcon />}
                      label={health.status}
                      color={backendUp ? 'success' : 'error'}
                      size="small"
                    />
                  </Stack>
                  <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                    <Typography color="text.secondary">Service</Typography>
                    <Typography fontWeight={500}>{health.service}</Typography>
                  </Stack>
                  <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                    <Typography color="text.secondary">Version</Typography>
                    <Typography fontWeight={500}>{health.version}</Typography>
                  </Stack>
                  <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                    <Typography color="text.secondary">Checked At</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {new Date(health.timestamp).toLocaleString()}
                    </Typography>
                  </Stack>
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', height: '100%' }}>
            <CardContent>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
                <StorageIcon color="primary" />
                <Typography variant="h6" fontWeight={600}>
                  Database Connectivity
                </Typography>
              </Stack>

              <Divider sx={{ mb: 2 }} />

              {loading ? (
                <Typography color="text.secondary" py={2}>
                  Waiting for backend response...
                </Typography>
              ) : error ? (
                <Typography color="text.secondary" py={2}>
                  Database status unavailable until backend is running.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography color="text.secondary">Connection</Typography>
                    <Chip
                      icon={dbUp ? <CheckCircleIcon /> : <ErrorIcon />}
                      label={health.databaseStatus}
                      color={dbUp ? 'success' : 'warning'}
                      size="small"
                    />
                  </Stack>
                  <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                    <Typography color="text.secondary">Database Engine</Typography>
                    <Typography fontWeight={500}>{health.databaseProduct}</Typography>
                  </Stack>
                  <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                    <Typography color="text.secondary">Schema Management</Typography>
                    <Typography fontWeight={500}>Flyway (validate mode)</Typography>
                  </Stack>
                  <Typography variant="body2" color="text.secondary" pt={0.5}>
                    Core tables and application tracking history are managed via Flyway (V1–V6).
                  </Typography>
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Paper elevation={0} sx={{ p: 3, border: '1px solid', borderColor: 'divider' }}>
            <Typography variant="h6" fontWeight={600} mb={2}>
              Implementation Roadmap
            </Typography>
            <Grid container spacing={1.5}>
              {IMPLEMENTATION_PHASES.map((phase) => {
                const isDone = phase.status === 'COMPLETED';
                return (
                  <Grid size={{ xs: 12, sm: 6, md: 4 }} key={phase.number}>
                    <Box
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        border: '1px solid',
                        borderColor: isDone ? 'success.main' : 'divider',
                        bgcolor: isDone ? 'rgba(46, 125, 50, 0.06)' : 'background.paper',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 1,
                      }}
                    >
                      <Typography variant="body2" fontWeight={isDone ? 600 : 400}>
                        Phase {phase.number}: {phase.title}
                      </Typography>
                      <Chip
                        label={isDone ? 'Ready' : 'Pending'}
                        color={isDone ? 'success' : 'default'}
                        size="small"
                        variant={isDone ? 'filled' : 'outlined'}
                      />
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
          </Paper>
        </Grid>
      </Grid>
    </>
  );
}

export default DashboardOverviewPage;
