import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  LinearProgress,
  List,
  ListItemButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import { analyzeJob, fetchAnalyses, fetchJobs } from '../services/jobService';
import { fetchResumes } from '../services/resumeService';
import { prepareApplication } from '../services/applicationService';
import { useAppData } from '../contexts/AppDataContext';
import MatchScoreIndicator, { getMatchTone } from '../components/MatchScoreIndicator';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { getLatestAnalysesMap } from '../utils/analyticsHelpers';
import { formatExperience } from '../utils/applicationFormatters';

function AiMatchAnalysisPage() {
  const theme = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshShellData } = useAppData();

  const [jobs, setJobs] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [jobsRes, analysesRes, resumesRes] = await Promise.all([
        fetchJobs(),
        fetchAnalyses().catch(() => []),
        fetchResumes().catch(() => []),
      ]);
      const normalizedJobs = Array.isArray(jobsRes) ? jobsRes : [];
      const normalizedAnalyses = Array.isArray(analysesRes) ? analysesRes : [];
      const normalizedResumes = Array.isArray(resumesRes) ? resumesRes : [];

      setJobs(normalizedJobs);
      setAnalyses(normalizedAnalyses);
      setResumes(normalizedResumes);

      const navJobId = location.state?.jobId;
      if (navJobId && normalizedJobs.some((j) => j.id === navJobId)) {
        setSelectedJobId(navJobId);
      } else if (normalizedJobs.length > 0 && !selectedJobId) {
        const map = getLatestAnalysesMap(normalizedAnalyses);
        const firstAnalyzed = normalizedJobs.find((j) => map[j.id]);
        setSelectedJobId((firstAnalyzed || normalizedJobs[0]).id);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load match analysis data.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state?.jobId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const analysesByJobId = useMemo(() => getLatestAnalysesMap(analyses), [analyses]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs
      .filter(
        (j) =>
          !q ||
          (j.title || '').toLowerCase().includes(q) ||
          (j.companyName || '').toLowerCase().includes(q)
      )
      .sort((a, b) => (analysesByJobId[b.id]?.matchScore ?? -1) - (analysesByJobId[a.id]?.matchScore ?? -1));
  }, [jobs, searchQuery, analysesByJobId]);

  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) || null,
    [jobs, selectedJobId]
  );

  const selectedAnalysis = selectedJob ? analysesByJobId[selectedJob.id] || null : null;

  const handleRunAnalysis = async () => {
    if (!selectedJob) return;
    setAnalyzing(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await analyzeJob(
        selectedJob.id,
        selectedResumeId ? Number(selectedResumeId) : undefined
      );
      setAnalyses((prev) => [result, ...prev.filter((a) => a.jobId !== selectedJob.id)]);
      setSuccess(`Generated match analysis (${result.matchScore}%) for "${selectedJob.title}".`);
      refreshShellData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Analysis failed. Please ensure at least one resume is uploaded.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePrepare = async () => {
    if (!selectedJob) return;
    setPreparing(true);
    setError(null);
    try {
      const prepared = await prepareApplication({
        jobId: selectedJob.id,
        resumeId: selectedResumeId ? Number(selectedResumeId) : undefined,
      });
      refreshShellData();
      navigate('/applications', {
        state: {
          openApplicationId: prepared?.id,
          preparedApplication: prepared,
        },
      });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to prepare application.');
    } finally {
      setPreparing(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <LoadingState variant="dashboard" />
      </Card>
    );
  }

  if (jobs.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<AutoAwesomeOutlinedIcon />}
          title="No jobs available for analysis"
          description="Discover or import jobs first, and upload your resume to run AI match analysis."
          actionLabel="Go to Job Discovery"
          onAction={() => navigate('/jobs')}
          secondaryActionLabel="Upload Resume"
          onSecondaryAction={() => navigate('/resumes')}
        />
      </Card>
    );
  }

  const scoreTone = selectedAnalysis
    ? getMatchTone(theme, selectedAnalysis.matchScore)
    : theme.palette.text.secondary;

  const breakdownRows = selectedAnalysis?.scoreBreakdown
    ? [
        { label: 'Technical Skills', score: selectedAnalysis.scoreBreakdown.technicalSkillsScore, max: 40 },
        { label: 'Experience Compatibility', score: selectedAnalysis.scoreBreakdown.experienceScore, max: 25 },
        { label: 'Job Role Alignment', score: selectedAnalysis.scoreBreakdown.jobRoleScore, max: 20 },
        { label: 'Location Preference', score: selectedAnalysis.scoreBreakdown.locationScore, max: 10 },
        { label: 'Other Requirements', score: selectedAnalysis.scoreBreakdown.otherRequirementsScore, max: 5 },
      ]
    : [];

  return (
    <Stack spacing={3}>
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
          >
            <Box>
              <Typography variant="h5" fontWeight={700}>
                AI Match Analysis
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Compare your resume against any job description with deterministic scoring, skill
                gaps, and approval-ready preparation.
              </Typography>
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ width: { xs: '100%', md: 'auto' } }}>
              <TextField
                select
                size="small"
                label="Resume"
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                sx={{ minWidth: 210 }}
              >
                <MenuItem value="">Latest Uploaded Resume</MenuItem>
                {resumes.map((r) => (
                  <MenuItem key={r.id} value={String(r.id)}>
                    {r.originalFileName} (v{r.versionNumber})
                  </MenuItem>
                ))}
              </TextField>
              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={loadData}
              >
                Refresh
              </Button>
            </Stack>
          </Stack>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          {success && (
            <Alert severity="success" sx={{ mt: 2 }} onClose={() => setSuccess(null)}>
              {success}
            </Alert>
          )}
        </CardContent>
      </Card>

      <Grid container spacing={2.5}>
        {/* Left Job Selector List */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
              <TextField
                size="small"
                fullWidth
                placeholder="Filter jobs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </Box>
            <List disablePadding sx={{ maxHeight: 580, overflowY: 'auto' }}>
              {filteredJobs.map((job) => {
                const a = analysesByJobId[job.id];
                const active = job.id === selectedJobId;
                return (
                  <ListItemButton
                    key={job.id}
                    selected={active}
                    onClick={() => setSelectedJobId(job.id)}
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      py: 1.5,
                      px: 2,
                      borderBottom: '1px solid',
                      borderColor: 'divider',
                      gap: 0.75,
                    }}
                  >
                    <Stack direction="row" sx={{ width: '100%', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={600} noWrap>
                          {job.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {job.companyName}
                        </Typography>
                      </Box>
                      {a ? (
                        <MatchScoreIndicator score={a.matchScore} />
                      ) : (
                        <Chip label="Pending" size="small" variant="outlined" />
                      )}
                    </Stack>
                  </ListItemButton>
                );
              })}
            </List>
          </Card>
        </Grid>

        {/* Right Analysis Breakdown */}
        <Grid size={{ xs: 12, lg: 8 }}>
          {!selectedJob ? (
            <Card sx={{ height: '100%' }}>
              <EmptyState
                icon={<WorkOutlineOutlinedIcon />}
                title="Select a job to inspect"
                description="Choose any job from the list on the left to review or generate its AI match analysis."
              />
            </Card>
          ) : (
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={2}
                  sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'flex-start' }, mb: 2.5 }}
                >
                  <Box>
                    <Typography variant="h5" fontWeight={700}>
                      {selectedJob.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                      {selectedJob.companyName} &bull; {selectedJob.location || 'Not specified'} &bull;{' '}
                      {formatExperience(selectedJob.experienceMin, selectedJob.experienceMax)}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                    <Button
                      variant="outlined"
                      startIcon={analyzing ? <CircularProgress size={16} /> : <AutoAwesomeOutlinedIcon />}
                      disabled={analyzing}
                      onClick={handleRunAnalysis}
                    >
                      {analyzing
                        ? 'Analyzing...'
                        : selectedAnalysis
                          ? 'Re-analyze'
                          : 'Run AI Analysis'}
                    </Button>
                    <Button
                      variant="contained"
                      color="success"
                      startIcon={
                        preparing ? (
                          <CircularProgress size={16} color="inherit" />
                        ) : (
                          <PlaylistAddCheckIcon />
                        )
                      }
                      disabled={preparing}
                      onClick={handlePrepare}
                    >
                      {preparing ? 'Preparing...' : 'Prepare Application for Approval'}
                    </Button>
                  </Stack>
                </Stack>

                <Divider sx={{ mb: 2.5 }} />

                {!selectedAnalysis ? (
                  <EmptyState
                    compact
                    icon={<AutoAwesomeOutlinedIcon />}
                    title="Not yet analyzed"
                    description="Click 'Run AI Analysis' to compare your resume against this job description and calculate weighted match scores."
                    actionLabel={analyzing ? 'Analyzing...' : 'Run AI Analysis'}
                    onAction={handleRunAnalysis}
                  />
                ) : (
                  <Stack spacing={3}>
                    {/* Match Summary Hero */}
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 2.5,
                        borderRadius: '14px',
                        bgcolor: alpha(scoreTone, theme.palette.mode === 'dark' ? 0.08 : 0.04),
                        borderColor: alpha(scoreTone, 0.35),
                      }}
                    >
                      <Grid container spacing={2} sx={{ alignItems: 'center' }}>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <Typography variant="caption" color="text.secondary" fontWeight={600}>
                            OVERALL MATCH SCORE
                          </Typography>
                          <Typography variant="h3" fontWeight={800} sx={{ color: scoreTone, my: 0.5 }}>
                            {selectedAnalysis.matchScore}%
                          </Typography>
                          <MatchScoreIndicator
                            score={selectedAnalysis.matchScore}
                            label={selectedAnalysis.recommendation}
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 8 }}>
                          <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap' }}>
                            <StatusBadge
                              status={selectedAnalysis.experienceMatch ? 'COMPLETED' : 'PENDING'}
                              label={
                                selectedAnalysis.experienceMatch
                                  ? 'Experience Compatible'
                                  : 'Experience Gap Detected'
                              }
                            />
                            <Chip
                              label={`Source: ${selectedAnalysis.analysisSource || 'AI'}`}
                              size="small"
                              variant="outlined"
                            />
                          </Stack>
                          <Typography variant="body2" color="text.primary">
                            {selectedAnalysis.explanation}
                          </Typography>
                        </Grid>
                      </Grid>
                    </Paper>

                    {/* Weighted Breakdown */}
                    {breakdownRows.length > 0 && (
                      <Box>
                        <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                          Weighted Score Breakdown
                        </Typography>
                        <Grid container spacing={2}>
                          {breakdownRows.map((row) => {
                            const pct = Math.round((row.score / row.max) * 100);
                            return (
                              <Grid size={{ xs: 12, sm: 6 }} key={row.label}>
                                <Box sx={{ p: 1.5, borderRadius: '10px', border: '1px solid', borderColor: 'divider' }}>
                                  <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.75 }}>
                                    <Typography variant="body2" fontWeight={500}>
                                      {row.label}
                                    </Typography>
                                    <Typography variant="body2" fontWeight={700}>
                                      {row.score} / {row.max}
                                    </Typography>
                                  </Stack>
                                  <LinearProgress
                                    variant="determinate"
                                    value={pct}
                                    sx={{
                                      height: 6,
                                      borderRadius: 999,
                                      bgcolor: alpha(theme.palette.primary.main, 0.14),
                                      '& .MuiLinearProgress-bar': {
                                        borderRadius: 999,
                                        bgcolor: 'primary.main',
                                      },
                                    }}
                                  />
                                </Box>
                              </Grid>
                            );
                          })}
                        </Grid>
                      </Box>
                    )}

                    {/* Matching & Missing Skills */}
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Paper variant="outlined" sx={{ p: 2, height: '100%', borderRadius: '12px' }}>
                          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                            <CheckCircleOutlineIcon color="success" fontSize="small" />
                            <Typography variant="subtitle2" fontWeight={700}>
                              Matching Skills ({selectedAnalysis.matchingSkills?.length || 0})
                            </Typography>
                          </Stack>
                          {selectedAnalysis.matchingSkills?.length > 0 ? (
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                              {selectedAnalysis.matchingSkills.map((skill) => (
                                <Chip key={skill} label={skill} size="small" color="success" variant="outlined" />
                              ))}
                            </Stack>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              No direct skill overlaps detected.
                            </Typography>
                          )}
                        </Paper>
                      </Grid>

                      <Grid size={{ xs: 12, md: 6 }}>
                        <Paper variant="outlined" sx={{ p: 2, height: '100%', borderRadius: '12px' }}>
                          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                            <WarningAmberOutlinedIcon color="warning" fontSize="small" />
                            <Typography variant="subtitle2" fontWeight={700}>
                              Missing Skills ({selectedAnalysis.missingSkills?.length || 0})
                            </Typography>
                          </Stack>
                          {selectedAnalysis.missingSkills?.length > 0 ? (
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                              {selectedAnalysis.missingSkills.map((skill) => (
                                <Chip key={skill} label={skill} size="small" color="warning" variant="outlined" />
                              ))}
                            </Stack>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              No missing skills detected — strong match!
                            </Typography>
                          )}
                        </Paper>
                      </Grid>
                    </Grid>

                    {/* Alert about human approval */}
                    <Alert severity="info">
                      Clicking <strong>Prepare Application for Approval</strong> creates a draft in
                      the Approval Queue (<code>PENDING_APPROVAL</code>). It never approves or
                      submits automatically.
                    </Alert>
                  </Stack>
                )}
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>
    </Stack>
  );
}

export default AiMatchAnalysisPage;
