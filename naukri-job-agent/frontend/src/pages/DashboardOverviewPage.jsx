import React, { useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import HourglassEmptyOutlinedIcon from '@mui/icons-material/HourglassEmptyOutlined';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined';
import ApiOutlinedIcon from '@mui/icons-material/ApiOutlined';
import CloseIcon from '@mui/icons-material/Close';
import StatCard from '../components/StatCard';
import AnalyticsChart from '../components/AnalyticsChart';
import JobCard from '../components/JobCard';
import ActivityTimeline from '../components/ActivityTimeline';
import StatusBadge from '../components/StatusBadge';
import MatchScoreIndicator from '../components/MatchScoreIndicator';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { useDashboardData } from '../hooks/useDashboardData';
import {
  buildActivityEvents,
  buildTimeSeriesData,
  computePercentDelta,
  getDateRangeCutoff,
  getLatestAnalysesMap,
  getLatestApplicationsByJobMap,
  getPreviousPeriodWindow,
  isAfterCutoff,
  isWithinWindow,
} from '../utils/analyticsHelpers';
import { formatExperience, formatSalary } from '../utils/applicationFormatters';

const DATE_RANGE_OPTIONS = [
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '90d', label: 'Last 90 Days' },
  { value: 'all', label: 'All Time' },
];

function DashboardOverviewPage() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { health, summary, jobs, analyses, applications, resumes, loading, error, reload } =
    useDashboardData();

  const [dateRange, setDateRange] = useState('30d');
  const [granularity, setGranularity] = useState('weekly');
  const [selectedJob, setSelectedJob] = useState(null);

  const minScore = summary?.minimumMatchScore ?? 70;

  const analysesByJobId = useMemo(() => getLatestAnalysesMap(analyses), [analyses]);
  const appsByJobId = useMemo(() => getLatestApplicationsByJobMap(applications), [applications]);

  const metrics = useMemo(() => {
    const cutoff = getDateRangeCutoff(dateRange);
    const prevWindow = getPreviousPeriodWindow(dateRange);
    const hasDetailedData = jobs.length > 0 || analyses.length > 0 || applications.length > 0;

    if (!hasDetailedData && summary) {
      return {
        discovered: summary.totalJobsFound ?? 0,
        discoveredDelta: null,
        matched: summary.matchingJobs ?? 0,
        matchedDelta: null,
        pending: summary.pendingAiApplications ?? summary.pendingApprovals ?? 0,
        pendingDelta: null,
        submitted: summary.successfullyApplied ?? summary.applicationsSubmitted ?? 0,
        submittedDelta: null,
      };
    }

    const discoveredCurrent =
      dateRange === 'all' && summary
        ? Math.max(jobs.length, summary.totalJobsFound ?? 0)
        : jobs.filter((j) => isAfterCutoff(j.createdAt || j.postedDate, cutoff)).length;
    const discoveredPrev = prevWindow
      ? jobs.filter((j) => isWithinWindow(j.createdAt || j.postedDate, prevWindow)).length
      : null;

    const matchedList = Object.values(analysesByJobId).filter(
      (a) => (a.matchScore ?? 0) >= minScore
    );
    const matchedCurrent =
      dateRange === 'all' && summary
        ? Math.max(matchedList.length, summary.matchingJobs ?? 0)
        : matchedList.filter((a) => isAfterCutoff(a.createdAt, cutoff)).length;
    const matchedPrev = prevWindow
      ? matchedList.filter((a) => isWithinWindow(a.createdAt, prevWindow)).length
      : null;

    const pendingList = applications.filter((a) => a.applicationStatus === 'PENDING_APPROVAL');
    const pendingCurrent =
      dateRange === 'all' && summary
        ? Math.max(pendingList.length, summary.pendingApprovals ?? 0)
        : pendingList.filter((a) => isAfterCutoff(a.createdAt || a.updatedAt, cutoff)).length;
    const pendingPrev = prevWindow
      ? pendingList.filter((a) => isWithinWindow(a.createdAt || a.updatedAt, prevWindow)).length
      : null;

    const submittedList = applications.filter((a) => a.applicationStatus === 'APPLIED');
    const submittedCurrent =
      dateRange === 'all' && summary
        ? Math.max(submittedList.length, summary.successfullyApplied ?? summary.applicationsSubmitted ?? 0)
        : submittedList.filter((a) => isAfterCutoff(a.appliedAt || a.updatedAt, cutoff)).length;
    const submittedPrev = prevWindow
      ? submittedList.filter((a) => isWithinWindow(a.appliedAt || a.updatedAt, prevWindow)).length
      : null;

    return {
      discovered: discoveredCurrent,
      discoveredDelta: computePercentDelta(discoveredCurrent, discoveredPrev),
      matched: matchedCurrent,
      matchedDelta: computePercentDelta(matchedCurrent, matchedPrev),
      pending: pendingCurrent,
      pendingDelta: computePercentDelta(pendingCurrent, pendingPrev),
      submitted: submittedCurrent,
      submittedDelta: computePercentDelta(submittedCurrent, submittedPrev),
    };
  }, [dateRange, jobs, analysesByJobId, applications, summary, minScore, analyses.length]);

  const pipelineStages = useMemo(() => {
    const discovered = jobs.length || summary?.totalJobsFound || 0;
    const matched =
      Object.values(analysesByJobId).filter((a) => (a.matchScore ?? 0) >= minScore).length ||
      summary?.matchingJobs ||
      0;
    const pendingApproval =
      applications.filter((a) => a.applicationStatus === 'PENDING_APPROVAL').length ||
      summary?.pendingApprovals ||
      0;
    const approved = applications.filter((a) => a.applicationStatus === 'APPROVED').length;
    const applied =
      applications.filter((a) => a.applicationStatus === 'APPLIED').length ||
      summary?.successfullyApplied ||
      summary?.applicationsSubmitted ||
      0;

    const maxCount = Math.max(discovered, matched, pendingApproval, approved, applied, 1);

    return [
      { key: 'discovered', label: 'Discovered', count: discovered, color: theme.palette.secondary.main, maxCount, link: '/jobs' },
      { key: 'matched', label: 'AI Matched', count: matched, color: theme.palette.primary.main, maxCount, link: '/ai-match' },
      { key: 'pending', label: 'Approval Pending', count: pendingApproval, color: theme.palette.warning.main, maxCount, link: '/applications' },
      { key: 'approved', label: 'Approved', count: approved, color: '#8B5CF6', maxCount, link: '/applications' },
      { key: 'applied', label: 'Applied', count: applied, color: theme.palette.success.main, maxCount, link: '/applied-jobs' },
    ];
  }, [jobs, analysesByJobId, applications, summary, minScore, theme]);

  const chartData = useMemo(
    () =>
      buildTimeSeriesData({
        jobs,
        analyses,
        applications,
        granularity,
        minimumMatchScore: minScore,
      }),
    [jobs, analyses, applications, granularity, minScore]
  );

  const recentMatches = useMemo(() => {
    const withScores = jobs.map((job) => ({
      job,
      analysis: analysesByJobId[job.id] || null,
      application: appsByJobId[job.id] || null,
    }));
    withScores.sort((a, b) => {
      const scoreA = a.analysis?.matchScore ?? -1;
      const scoreB = b.analysis?.matchScore ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return new Date(b.job.createdAt || 0) - new Date(a.job.createdAt || 0);
    });
    return withScores.slice(0, 6);
  }, [jobs, analysesByJobId, appsByJobId]);

  const activityEvents = useMemo(
    () =>
      buildActivityEvents({
        jobs,
        analyses,
        resumes,
        applications,
      }),
    [jobs, analyses, resumes, applications]
  );

  const periodSubtitle =
    dateRange === 'all' ? 'All time total' : 'vs previous period';

  const backendUp = health?.status === 'UP';
  const dbUp = health?.databaseStatus === 'UP';

  return (
    <Stack spacing={3}>
      {/* A. Welcome Section */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
      >
        <Box>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 0.5, flexWrap: 'wrap' }}>
            <Typography variant="h4" fontWeight={700} color="text.primary">
              Welcome back!
            </Typography>
            <Chip
              icon={<VerifiedUserOutlinedIcon sx={{ fontSize: 15 }} />}
              label="Human Approval Enforced"
              size="small"
              color="primary"
              variant="outlined"
              sx={{ fontWeight: 600 }}
            />
          </Stack>
          <Typography variant="body1" color="text.secondary">
            Here&apos;s an overview of your AI-powered job search journey.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            select
            size="small"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            sx={{ minWidth: 160 }}
            slotProps={{
              input: {
                startAdornment: (
                  <CalendarTodayOutlinedIcon sx={{ fontSize: 15, mr: 1, color: 'text.secondary' }} />
                ),
                'aria-label': 'Date range',
              },
            }}
          >
            {DATE_RANGE_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshIcon fontSize="small" />}
            onClick={reload}
            disabled={loading}
            sx={{ height: 40 }}
          >
            Refresh
          </Button>
        </Stack>
      </Stack>

      {error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={reload}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {loading && !summary && jobs.length === 0 ? (
        <LoadingState variant="dashboard" />
      ) : (
        <>
          {/* B. Statistics Cards */}
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                title="Jobs Discovered"
                value={metrics.discovered}
                icon={<WorkOutlineOutlinedIcon />}
                tone="secondary"
                deltaPercent={metrics.discoveredDelta}
                subtitle={periodSubtitle}
                loading={loading}
                onClick={() => navigate('/jobs')}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                title="AI Matched Jobs"
                value={metrics.matched}
                icon={<AutoAwesomeOutlinedIcon />}
                tone="primary"
                deltaPercent={metrics.matchedDelta}
                subtitle={`≥ ${minScore}% match`}
                loading={loading}
                onClick={() => navigate('/ai-match')}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                title="Pending Approvals"
                value={metrics.pending}
                icon={<HourglassEmptyOutlinedIcon />}
                tone="warning"
                deltaPercent={metrics.pendingDelta}
                subtitle="Awaiting manual review"
                loading={loading}
                onClick={() => navigate('/applications')}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                title="Applications Submitted"
                value={metrics.submitted}
                icon={<SendOutlinedIcon />}
                tone="success"
                deltaPercent={metrics.submittedDelta}
                subtitle={periodSubtitle}
                loading={loading}
                onClick={() => navigate('/applied-jobs')}
              />
            </Grid>
          </Grid>

          {/* C. Application Analytics + D. Application Pipeline */}
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, lg: 8 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 2 }}
                  >
                    <Box>
                      <Typography variant="h6" fontWeight={700}>
                        Application Analytics
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Jobs discovered, AI-matched, submitted applications, and interview trends
                      </Typography>
                    </Box>
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={granularity}
                      onChange={(_, val) => {
                        if (val) setGranularity(val);
                      }}
                    >
                      <ToggleButton value="weekly">Weekly</ToggleButton>
                      <ToggleButton value="monthly">Monthly</ToggleButton>
                      <ToggleButton value="quarterly">Quarterly</ToggleButton>
                    </ToggleButtonGroup>
                  </Stack>

                  <AnalyticsChart
                    type="area"
                    data={chartData}
                    height={290}
                    xKey="period"
                    series={[
                      { dataKey: 'discovered', name: 'Jobs Discovered', color: theme.palette.secondary.main },
                      { dataKey: 'matched', name: 'AI Matched', color: theme.palette.primary.main },
                      { dataKey: 'applied', name: 'Submitted', color: theme.palette.success.main },
                      { dataKey: 'interviews', name: 'Interviews', color: theme.palette.warning.main },
                    ]}
                    emptyTitle="No trend data yet"
                    emptyDescription="Discover jobs and run AI analysis to visualize weekly, monthly, and quarterly activity."
                  />
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, lg: 4 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box>
                      <Typography variant="h6" fontWeight={700}>
                        Application Pipeline
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Live counts from backend records
                      </Typography>
                    </Box>
                    <Button size="small" component={RouterLink} to="/analytics" endIcon={<ArrowForwardIcon />}>
                      Details
                    </Button>
                  </Stack>

                  <Stack spacing={2}>
                    {pipelineStages.map((stage) => {
                      const pct = Math.round((stage.count / stage.maxCount) * 100);
                      return (
                        <Box
                          key={stage.key}
                          component={RouterLink}
                          to={stage.link}
                          sx={{
                            textDecoration: 'none',
                            color: 'inherit',
                            display: 'block',
                            p: 1,
                            mx: -1,
                            borderRadius: '10px',
                            transition: 'background-color 0.15s ease',
                            '&:hover': { bgcolor: 'action.hover' },
                          }}
                        >
                          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                              <Box
                                sx={{
                                  width: 9,
                                  height: 9,
                                  borderRadius: '50%',
                                  bgcolor: stage.color,
                                }}
                              />
                              <Typography variant="body2" fontWeight={600}>
                                {stage.label}
                              </Typography>
                            </Stack>
                            <Typography variant="body2" fontWeight={700} sx={{ color: stage.color }}>
                              {stage.count}
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            value={stage.count > 0 ? Math.max(pct, 6) : 0}
                            sx={{
                              height: 7,
                              borderRadius: 999,
                              bgcolor: alpha(stage.color, 0.14),
                              '& .MuiLinearProgress-bar': {
                                borderRadius: 999,
                                bgcolor: stage.color,
                              },
                            }}
                          />
                        </Box>
                      );
                    })}
                  </Stack>

                  <Divider sx={{ my: 2 }} />
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>
                    Discovered &rarr; AI Matched &rarr; Approval Pending &rarr; Approved &rarr; Applied
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* E. Recent Job Matches + F. AI Agent Activity Center */}
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, lg: 8 }}>
              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}
                  >
                    <Box>
                      <Typography variant="h6" fontWeight={700}>
                        Recent Job Matches
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Top AI-scored and recently discovered opportunities
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      variant="outlined"
                      component={RouterLink}
                      to="/jobs"
                      endIcon={<ArrowForwardIcon />}
                    >
                      View All Jobs
                    </Button>
                  </Stack>

                  {recentMatches.length === 0 ? (
                    <EmptyState
                      title="No job listings yet"
                      description="Discover jobs from Naukri or import a job description to see AI match scores here."
                      actionLabel="Go to Job Discovery"
                      onAction={() => navigate('/jobs')}
                    />
                  ) : (
                    <Grid container spacing={2}>
                      {recentMatches.map(({ job, analysis, application }) => (
                        <Grid size={{ xs: 12, md: 6 }} key={job.id}>
                          <JobCard
                            compact
                            job={job}
                            analysis={analysis}
                            application={application}
                            onViewDetails={(j) => setSelectedJob({ job: j, analysis, application })}
                            onViewAnalysis={() => navigate('/ai-match', { state: { jobId: job.id } })}
                          />
                        </Grid>
                      ))}
                    </Grid>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, lg: 4 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                    <Box>
                      <Typography variant="h6" fontWeight={700}>
                        AI Agent Activity
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Latest recorded operations
                      </Typography>
                    </Box>
                    <Button
                      size="small"
                      component={RouterLink}
                      to="/agent-activity"
                      endIcon={<ArrowForwardIcon />}
                    >
                      All Logs
                    </Button>
                  </Stack>

                  <ActivityTimeline events={activityEvents} limit={7} compact />
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Compact System Health Strip
          {health && (
            <Card>
              <CardContent sx={{ py: 2, px: 2.5 }}>
                <Stack
                  direction={{ xs: 'column', md: 'row' }}
                  spacing={2}
                  sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
                >
                  <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <ApiOutlinedIcon fontSize="small" color="primary" />
                      <Typography variant="body2" fontWeight={600}>
                        {health.service}
                      </Typography>
                      <StatusBadge status={backendUp ? 'UP' : 'DOWN'} label={health.status} />
                    </Stack>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <StorageOutlinedIcon fontSize="small" color="secondary" />
                      <Typography variant="body2" fontWeight={500}>
                        {health.databaseProduct}
                      </Typography>
                      <StatusBadge status={dbUp ? 'UP' : 'DOWN'} label={health.databaseStatus} />
                    </Stack>
                  </Stack>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary">
                      v{health.version} &bull; {summary?.totalResumes ?? resumes.length} resume(s) stored
                    </Typography>
                    <Button size="small" component={RouterLink} to="/settings">
                      System Settings
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          )} */}
        </>
      )}

      {/* Quick Job Details Modal */}
      <Dialog
        open={Boolean(selectedJob)}
        onClose={() => setSelectedJob(null)}
        maxWidth="sm"
        fullWidth
      >
        {selectedJob && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  {selectedJob.job.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedJob.job.companyName} &bull; {selectedJob.job.location || 'Not specified'}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedJob(null)} size="small" aria-label="Close">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  {selectedJob.analysis && (
                    <MatchScoreIndicator
                      score={selectedJob.analysis.matchScore}
                      label={selectedJob.analysis.recommendation}
                    />
                  )}
                  <StatusBadge status={selectedJob.job.source} />
                  <Typography variant="caption" color="text.secondary">
                    {formatExperience(selectedJob.job.experienceMin, selectedJob.job.experienceMax)} &bull;{' '}
                    {formatSalary(selectedJob.job.salaryMin, selectedJob.job.salaryMax)}
                  </Typography>
                </Stack>
                {selectedJob.job.extractedSkills?.length > 0 && (
                  <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedJob.job.extractedSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" variant="outlined" />
                    ))}
                  </Stack>
                )}
                <Box
                  sx={{
                    p: 2,
                    borderRadius: '10px',
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.default',
                    maxHeight: 240,
                    overflowY: 'auto',
                  }}
                >
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {selectedJob.job.jobDescription || 'No job description available.'}
                  </Typography>
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button variant="outlined" onClick={() => setSelectedJob(null)}>
                Close
              </Button>
              <Button
                variant="contained"
                onClick={() => {
                  const id = selectedJob.job.id;
                  setSelectedJob(null);
                  navigate('/ai-match', { state: { jobId: id } });
                }}
              >
                Open AI Match Analysis
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  );
}

export default DashboardOverviewPage;
