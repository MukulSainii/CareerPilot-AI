import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  Link,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import LoginIcon from '@mui/icons-material/Login';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import SearchIcon from '@mui/icons-material/Search';
import VisibilityIcon from '@mui/icons-material/Visibility';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import {
  analyzeJob,
  batchDeleteJobs,
  deleteJob,
  fetchAnalyses,
  fetchJobs,
  importJob,
  openBrowserLogin,
  searchJobs,
} from '../services/jobService';
import { batchPrepareApplications, prepareApplication } from '../services/applicationService';

const EMPTY_IMPORT_FORM = {
  title: '',
  companyName: '',
  location: '',
  experienceMin: '',
  experienceMax: '',
  salaryMin: '',
  salaryMax: '',
  jobUrl: '',
  postedDate: '',
  source: '',
  jobDescription: '',
};

function JobsPage() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);
  const [filters, setFilters] = useState({
    title: '',
    location: '',
    experience: '',
    source: '',
    postedWithinDays: '',
  });
  const [searching, setSearching] = useState(false);
  const [openingLogin, setOpeningLogin] = useState(false);

  const handleManualLogin = async () => {
    setOpeningLogin(true);
    setError(null);
    setInfoMessage(null);
    try {
      const result = await openBrowserLogin();
      setInfoMessage(result.message);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not open manual login browser.');
    } finally {
      setOpeningLogin(false);
    }
  };

  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importForm, setImportForm] = useState(EMPTY_IMPORT_FORM);
  const [importError, setImportError] = useState(null);

  const [selectedJob, setSelectedJob] = useState(null);
  const [analysesByJobId, setAnalysesByJobId] = useState({});
  const [analyzingJobId, setAnalyzingJobId] = useState(null);
  const [analyzingAll, setAnalyzingAll] = useState(false);
  const [preparingJobId, setPreparingJobId] = useState(null);
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [batchPreparing, setBatchPreparing] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const allJobsSelected = jobs.length > 0 && selectedJobIds.length === jobs.length;
  const someJobsSelected = selectedJobIds.length > 0 && selectedJobIds.length < jobs.length;

  const toggleSelectAllJobs = () => {
    if (allJobsSelected) {
      setSelectedJobIds([]);
    } else {
      setSelectedJobIds(jobs.map((j) => j.id));
    }
  };

  const toggleSelectJob = (jobId) => {
    setSelectedJobIds((prev) =>
      prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId]
    );
  };

  const handleBatchPrepare = async () => {
    if (selectedJobIds.length === 0) return;
    setBatchPreparing(true);
    setError(null);
    try {
      const result = await batchPrepareApplications({ jobIds: selectedJobIds });
      setSelectedJobIds([]);
      setInfoMessage(`Prepared ${result.succeededCount} job(s) for batch review (${result.skippedCount} skipped).`);
      navigate('/applications');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Batch prepare failed.');
    } finally {
      setBatchPreparing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setInfoMessage(null);
    try {
      if (deleteTarget.mode === 'single') {
        const job = deleteTarget.job;
        await deleteJob(job.id);
        setSelectedJobIds((prev) => prev.filter((id) => id !== job.id));
        if (selectedJob?.id === job.id) {
          setSelectedJob(null);
        }
        setInfoMessage(`Deleted "${job.title}" at "${job.companyName}" from your job listing.`);
      } else {
        const ids = deleteTarget.jobIds;
        const result = await batchDeleteJobs(ids);
        const deletedSet = new Set(result.deletedIds || []);
        setSelectedJobIds((prev) => prev.filter((id) => !deletedSet.has(id)));
        if (selectedJob && deletedSet.has(selectedJob.id)) {
          setSelectedJob(null);
        }
        const skipNote =
          result.skippedCount > 0 && result.messages?.length > 0
            ? ` (${result.skippedCount} skipped — already applied jobs cannot be deleted.)`
            : '';
        setInfoMessage(`Deleted ${result.deletedCount} selected job(s).${skipNote}`);
      }
      setDeleteTarget(null);
      await loadJobs(filters);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete job(s).');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleAnalyzeAll = async () => {
    const unanalyzed = jobs.filter((job) => !analysesByJobId[job.id]);
    if (unanalyzed.length === 0) {
      setInfoMessage('All listed jobs are already analyzed.');
      return;
    }
    setAnalyzingAll(true);
    setError(null);
    let completed = 0;
    try {
      for (const job of unanalyzed) {
        setAnalyzingJobId(job.id);
        const result = await analyzeJob(job.id);
        setAnalysesByJobId((prev) => ({ ...prev, [job.id]: result }));
        completed++;
      }
      setInfoMessage(`Analyzed ${completed} job(s). Click any match badge to review details or prepare an application.`);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Stopped analyzing — upload a resume first if missing.');
    } finally {
      setAnalyzingJobId(null);
      setAnalyzingAll(false);
    }
  };

  const handlePrepareApplication = async (job) => {
    setPreparingJobId(job.id);
    setError(null);
    try {
      const prepared = await prepareApplication({ jobId: job.id });
      setSelectedAnalysis(null);
      navigate('/applications', {
        state: {
          openApplicationId: prepared?.id,
          preparedApplication: prepared,
        },
      });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to prepare application.');
    } finally {
      setPreparingJobId(null);
    }
  };

  const loadJobs = useCallback(async (activeFilters = filters) => {
    setLoading(true);
    setError(null);
    try {
      const [jobsData, analysesData] = await Promise.all([
        fetchJobs(activeFilters),
        fetchAnalyses().catch(() => []),
      ]);
      setJobs(Array.isArray(jobsData) ? jobsData : []);
      setSelectedJobIds((prev) =>
        prev.filter((id) => (Array.isArray(jobsData) ? jobsData : []).some((j) => j.id === id))
      );
      const mapped = {};
      if (Array.isArray(analysesData)) {
        analysesData.forEach((item) => {
          if (!mapped[item.jobId]) {
            mapped[item.jobId] = item;
          }
        });
      }
      setAnalysesByJobId(mapped);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load jobs.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const handleAnalyzeJob = async (job) => {
    setAnalyzingJobId(job.id);
    setError(null);
    try {
      const result = await analyzeJob(job.id);
      setAnalysesByJobId((prev) => ({ ...prev, [job.id]: result }));
      setSelectedAnalysis({ job, analysis: result });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to analyze job.');
    } finally {
      setAnalyzingJobId(null);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 70) return 'success';
    if (score >= 55) return 'warning';
    return 'error';
  };

  useEffect(() => {
    loadJobs({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    loadJobs(filters);
  };

  const handleResetFilters = () => {
    const empty = { title: '', location: '', experience: '', source: '', postedWithinDays: '' };
    setFilters(empty);
    loadJobs(empty);
  };

  const handleSearchNaukri = async () => {
    const title = filters.title.trim() || 'Java Full Stack Developer';
    setSearching(true);
    setError(null);
    setInfoMessage(null);
    try {
      const result = await searchJobs({
        title,
        location: filters.location.trim() || undefined,
        experienceYears: filters.experience ? Number(filters.experience) : undefined,
        postedWithinDays: filters.postedWithinDays ? Number(filters.postedWithinDays) : undefined,
        maxResults: 10,
      });
      const hasActiveFilters = Boolean(
        filters.title.trim() ||
        filters.location.trim() ||
        filters.experience ||
        filters.source ||
        filters.postedWithinDays
      );
      if (result.savedCount > 0 || result.duplicateCount > 0) {
        const empty = { title: '', location: '', experience: '', source: '', postedWithinDays: '' };
        setFilters(empty);
        await loadJobs(empty);
      }
      const suffix =
        (result.savedCount > 0 || result.duplicateCount > 0) && hasActiveFilters
          ? ' Filters were cleared so all saved jobs are visible below.'
          : '';
      setInfoMessage(
        `${result.message} (Discovered: ${result.discoveredCount}, Saved: ${result.savedCount}, Duplicates skipped: ${result.duplicateCount})${suffix}`
      );
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Job search request failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleImportSubmit = async (event) => {
    event.preventDefault();
    setImportError(null);
    setImporting(true);
    try {
      const payload = {
        title: importForm.title.trim(),
        companyName: importForm.companyName.trim(),
        location: importForm.location.trim() || null,
        experienceMin: importForm.experienceMin !== '' ? Number(importForm.experienceMin) : null,
        experienceMax: importForm.experienceMax !== '' ? Number(importForm.experienceMax) : null,
        salaryMin: importForm.salaryMin !== '' ? Number(importForm.salaryMin) : null,
        salaryMax: importForm.salaryMax !== '' ? Number(importForm.salaryMax) : null,
        jobUrl: importForm.jobUrl.trim() || null,
        postedDate: importForm.postedDate || null,
        source: importForm.source || null,
        jobDescription: importForm.jobDescription.trim(),
      };
      const created = await importJob(payload);
      setImportOpen(false);
      setImportForm(EMPTY_IMPORT_FORM);
      setInfoMessage(`Imported "${created.title}" at "${created.companyName}" successfully.`);
      await loadJobs(filters);
    } catch (err) {
      setImportError(err.response?.data?.message || err.message || 'Failed to import job.');
    } finally {
      setImporting(false);
    }
  };

  const formatExperience = (job) => {
    if (job.experienceMin == null && job.experienceMax == null) return 'Not specified';
    if (job.experienceMin != null && job.experienceMax != null) {
      return `${job.experienceMin}–${job.experienceMax} yrs`;
    }
    return job.experienceMin != null ? `${job.experienceMin}+ yrs` : `Up to ${job.experienceMax} yrs`;
  };

  const formatPostedDate = (dateStr) => {
    if (!dateStr) return 'Unknown';
    const posted = new Date(`${dateStr}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((today - posted) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays <= 30) return `${diffDays} days ago`;
    return dateStr;
  };

  const formatSalary = (job) => {
    if (job.salaryMin == null && job.salaryMax == null) return 'Not disclosed';
    const min = job.salaryMin != null ? `₹${Number(job.salaryMin).toLocaleString('en-IN')}` : '';
    const max = job.salaryMax != null ? `₹${Number(job.salaryMax).toLocaleString('en-IN')}` : '';
    if (min && max) return `${min} – ${max}`;
    return min || max;
  };

  return (
    <Stack spacing={3}>
      <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
        <CardContent>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{
              justifyContent: 'space-between',
              alignItems: { xs: 'flex-start', sm: 'center' },
              mb: 2,
            }}
          >
            <Box>
              <Typography variant="h6" fontWeight={600}>
                Job Discovery & Manual Import
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Search via permitted Naukri browser session (manual login only) or import jobs
                directly via URL and pasted job description.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', useFlexGap: true }}>
              <Button
                variant="outlined"
                color="secondary"
                startIcon={openingLogin ? <CircularProgress size={16} /> : <LoginIcon />}
                onClick={handleManualLogin}
                disabled={openingLogin}
              >
                Log In Manually
              </Button>
              <Button
                variant="outlined"
                startIcon={searching ? <CircularProgress size={16} /> : <SearchIcon />}
                onClick={handleSearchNaukri}
                disabled={searching}
              >
                {searching ? 'Searching...' : 'Search Naukri'}
              </Button>
              <Button
                variant="outlined"
                color="primary"
                startIcon={analyzingAll ? <CircularProgress size={16} /> : <AutoAwesomeIcon />}
                onClick={handleAnalyzeAll}
                disabled={analyzingAll || jobs.length === 0}
              >
                {analyzingAll ? 'Analyzing...' : 'Analyze All'}
              </Button>
              <Button
                variant="contained"
                color="success"
                startIcon={batchPreparing ? <CircularProgress size={16} color="inherit" /> : <PlaylistAddCheckIcon />}
                onClick={handleBatchPrepare}
                disabled={batchPreparing || selectedJobIds.length === 0}
              >
                {batchPreparing ? 'Preparing...' : `Prepare Selected (${selectedJobIds.length})`}
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteOutlinedIcon />}
                onClick={() => setDeleteTarget({ mode: 'batch', jobIds: [...selectedJobIds] })}
                disabled={deleting || selectedJobIds.length === 0}
              >
                {`Delete Selected (${selectedJobIds.length})`}
              </Button>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => {
                  setImportError(null);
                  setImportOpen(true);
                }}
              >
                Import Job
              </Button>
            </Stack>
          </Stack>

          <Box component="form" onSubmit={handleFilterSubmit}>
            <Grid container spacing={2} sx={{ alignItems: 'center' }}>
              <Grid size={{ xs: 12, sm: 2.5 }}>
                <TextField
                  label="Title / Role"
                  size="small"
                  fullWidth
                  value={filters.title}
                  onChange={(e) => setFilters((prev) => ({ ...prev, title: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 2 }}>
                <TextField
                  label="Location"
                  size="small"
                  fullWidth
                  value={filters.location}
                  onChange={(e) => setFilters((prev) => ({ ...prev, location: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 1.5 }}>
                <TextField
                  label="Exp (yrs)"
                  type="number"
                  size="small"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0, max: 50 } }}
                  value={filters.experience}
                  onChange={(e) => setFilters((prev) => ({ ...prev, experience: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  select
                  label="Posted"
                  size="small"
                  fullWidth
                  value={filters.postedWithinDays}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, postedWithinDays: e.target.value }))
                  }
                >
                  <MenuItem value="">Any time</MenuItem>
                  <MenuItem value="1">Last 1 day</MenuItem>
                  <MenuItem value="3">Last 3 days</MenuItem>
                  <MenuItem value="7">Last 7 days</MenuItem>
                  <MenuItem value="15">Last 15 days</MenuItem>
                  <MenuItem value="30">Last 30 days</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  select
                  label="Source"
                  size="small"
                  fullWidth
                  value={filters.source}
                  onChange={(e) => setFilters((prev) => ({ ...prev, source: e.target.value }))}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="NAUKRI">Naukri</MenuItem>
                  <MenuItem value="MANUAL_URL">Manual URL</MenuItem>
                  <MenuItem value="MANUAL_TEXT">Manual Text</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <Stack direction="row" spacing={1}>
                  <Button type="submit" variant="contained" size="small" fullWidth>
                    Filter
                  </Button>
                  <Button variant="text" size="small" onClick={handleResetFilters}>
                    Reset
                  </Button>
                </Stack>
              </Grid>
            </Grid>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          {infoMessage && (
            <Alert severity="info" sx={{ mt: 2 }} onClose={() => setInfoMessage(null)}>
              {infoMessage}
            </Alert>
          )}
        </CardContent>
      </Card>

      <Paper elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ p: 2.5 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <WorkOutlineOutlinedIcon color="primary" />
            <Typography variant="h6" fontWeight={600}>
              Saved Jobs ({jobs.length})
            </Typography>
          </Stack>
        </Box>
        <Divider />

        {loading ? (
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'center', py: 5 }}>
            <CircularProgress size={24} />
            <Typography color="text.secondary">Loading jobs...</Typography>
          </Stack>
        ) : jobs.length === 0 ? (
          <Box sx={{ p: 5, textAlign: 'center' }}>
            <Typography color="text.secondary">
              No jobs saved yet. Click &ldquo;Import Job&rdquo; to add a listing via URL or pasted
              job description, or enable permitted Playwright search.
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={allJobsSelected}
                      indeterminate={someJobsSelected}
                      onChange={toggleSelectAllJobs}
                      slotProps={{ input: { 'aria-label': 'Select all jobs' } }}
                    />
                  </TableCell>
                  <TableCell>Job Title</TableCell>
                  <TableCell>Company</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Experience</TableCell>
                  <TableCell>Salary</TableCell>
                  <TableCell>Posted</TableCell>
                  <TableCell>Match</TableCell>
                  <TableCell>Source</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {jobs.map((job) => {
                  const analysis = analysesByJobId[job.id];
                  return (
                  <TableRow key={job.id} hover>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selectedJobIds.includes(job.id)}
                        onChange={() => toggleSelectJob(job.id)}
                        slotProps={{ input: { 'aria-label': `Select ${job.title}` } }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {job.title}
                      </Typography>
                    </TableCell>
                    <TableCell>{job.companyName}</TableCell>
                    <TableCell>{job.location || 'Not specified'}</TableCell>
                    <TableCell>{formatExperience(job)}</TableCell>
                    <TableCell>{formatSalary(job)}</TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {formatPostedDate(job.postedDate)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {analysis ? (
                        <Chip
                          label={`${analysis.matchScore}% • ${analysis.recommendation}`}
                          size="small"
                          color={getScoreColor(analysis.matchScore)}
                          onClick={() => setSelectedAnalysis({ job, analysis })}
                          sx={{ cursor: 'pointer' }}
                        />
                      ) : (
                        <Button
                          size="small"
                          variant="text"
                          startIcon={
                            analyzingJobId === job.id ? (
                              <CircularProgress size={14} />
                            ) : (
                              <AutoAwesomeIcon fontSize="small" />
                            )
                          }
                          disabled={analyzingJobId === job.id || analyzingAll}
                          onClick={() => handleAnalyzeJob(job)}
                        >
                          {analyzingJobId === job.id ? 'Analyzing...' : 'Analyze'}
                        </Button>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip label={job.source} size="small" variant="outlined" color="primary" />
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Prepare Application for Approval (does NOT auto-submit)">
                        <span>
                          <IconButton
                            size="small"
                            color="success"
                            onClick={() => handlePrepareApplication(job)}
                            disabled={preparingJobId === job.id}
                            aria-label={`Prepare ${job.title}`}
                          >
                            {preparingJobId === job.id ? (
                              <CircularProgress size={16} />
                            ) : (
                              <PlaylistAddCheckIcon fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Analyze with AI / Resume Match">
                        <span>
                          <IconButton
                            size="small"
                            color="secondary"
                            onClick={() => handleAnalyzeJob(job)}
                            disabled={analyzingJobId === job.id}
                            aria-label={`Analyze ${job.title}`}
                          >
                            {analyzingJobId === job.id ? (
                              <CircularProgress size={16} />
                            ) : (
                              <AutoAwesomeIcon fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="View Job Details">
                        <IconButton
                          size="small"
                          onClick={() => setSelectedJob(job)}
                          aria-label={`View ${job.title}`}
                        >
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {job.jobUrl && (
                        <Tooltip title="Open Job URL">
                          <IconButton
                            size="small"
                            component="a"
                            href={job.jobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${job.title}`}
                          >
                            <OpenInNewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      <Tooltip title="Delete Job">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget({ mode: 'single', job })}
                          disabled={deleting}
                          aria-label={`Delete ${job.title}`}
                        >
                          <DeleteOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Import Job Dialog */}
      <Dialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="md" fullWidth>
        <Box component="form" onSubmit={handleImportSubmit}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6" fontWeight={600}>
              Import Job Listing
            </Typography>
            <IconButton onClick={() => setImportOpen(false)} aria-label="Close">
              <CloseIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            {importError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {importError}
              </Alert>
            )}
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Job Title"
                  required
                  fullWidth
                  value={importForm.title}
                  onChange={(e) => setImportForm((p) => ({ ...p, title: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Company Name"
                  required
                  fullWidth
                  value={importForm.companyName}
                  onChange={(e) => setImportForm((p) => ({ ...p, companyName: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Location"
                  fullWidth
                  value={importForm.location}
                  onChange={(e) => setImportForm((p) => ({ ...p, location: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Min Exp"
                  type="number"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0, max: 50 } }}
                  value={importForm.experienceMin}
                  onChange={(e) => setImportForm((p) => ({ ...p, experienceMin: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Max Exp"
                  type="number"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0, max: 50 } }}
                  value={importForm.experienceMax}
                  onChange={(e) => setImportForm((p) => ({ ...p, experienceMax: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Min Salary"
                  type="number"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0 } }}
                  value={importForm.salaryMin}
                  onChange={(e) => setImportForm((p) => ({ ...p, salaryMin: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Max Salary"
                  type="number"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0 } }}
                  value={importForm.salaryMax}
                  onChange={(e) => setImportForm((p) => ({ ...p, salaryMax: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 8 }}>
                <TextField
                  label="Job URL (optional)"
                  placeholder="https://www.naukri.com/job-listings-..."
                  fullWidth
                  value={importForm.jobUrl}
                  onChange={(e) => setImportForm((p) => ({ ...p, jobUrl: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Posted Date"
                  type="date"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={importForm.postedDate}
                  onChange={(e) => setImportForm((p) => ({ ...p, postedDate: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Job Description"
                  required
                  multiline
                  rows={6}
                  fullWidth
                  placeholder="Paste the complete job description here..."
                  value={importForm.jobDescription}
                  onChange={(e) => setImportForm((p) => ({ ...p, jobDescription: e.target.value }))}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={importing}>
              {importing ? 'Saving...' : 'Save Job'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* AI Analysis Dialog */}
      <Dialog
        open={Boolean(selectedAnalysis)}
        onClose={() => setSelectedAnalysis(null)}
        maxWidth="md"
        fullWidth
      >
        {selectedAnalysis && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  Match Analysis: {selectedAnalysis.job.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedAnalysis.job.companyName} &bull; Source: {selectedAnalysis.analysis.analysisSource}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedAnalysis(null)} aria-label="Close">
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
                <Chip
                  label={`Match Score: ${selectedAnalysis.analysis.matchScore}%`}
                  color={getScoreColor(selectedAnalysis.analysis.matchScore)}
                />
                <Chip
                  label={selectedAnalysis.analysis.recommendation}
                  variant="outlined"
                  color={getScoreColor(selectedAnalysis.analysis.matchScore)}
                />
                <Chip
                  label={selectedAnalysis.analysis.experienceMatch ? 'Experience Match' : 'Experience Gap'}
                  color={selectedAnalysis.analysis.experienceMatch ? 'success' : 'warning'}
                  variant="outlined"
                />
              </Stack>

              {selectedAnalysis.analysis.scoreBreakdown && (
                <Paper variant="outlined" sx={{ p: 2, mb: 2, bgcolor: 'background.default' }}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Deterministic Weighted Score Breakdown
                  </Typography>
                  <Grid container spacing={1.5}>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Technical Skills (40%)</Typography>
                      <Typography fontWeight={600}>
                        {selectedAnalysis.analysis.scoreBreakdown.technicalSkillsScore} / 40
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Experience (25%)</Typography>
                      <Typography fontWeight={600}>
                        {selectedAnalysis.analysis.scoreBreakdown.experienceScore} / 25
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Job Role (20%)</Typography>
                      <Typography fontWeight={600}>
                        {selectedAnalysis.analysis.scoreBreakdown.jobRoleScore} / 20
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Location (10%)</Typography>
                      <Typography fontWeight={600}>
                        {selectedAnalysis.analysis.scoreBreakdown.locationScore} / 10
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Other Req. (5%)</Typography>
                      <Typography fontWeight={600}>
                        {selectedAnalysis.analysis.scoreBreakdown.otherRequirementsScore} / 5
                      </Typography>
                    </Grid>
                  </Grid>
                </Paper>
              )}

              <Box mb={2}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  Matching Skills
                </Typography>
                {selectedAnalysis.analysis.matchingSkills?.length > 0 ? (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedAnalysis.analysis.matchingSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="success" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">None matched</Typography>
                )}
              </Box>

              <Box mb={2}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  Missing Skills
                </Typography>
                {selectedAnalysis.analysis.missingSkills?.length > 0 ? (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedAnalysis.analysis.missingSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="warning" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">No missing skills detected</Typography>
                )}
              </Box>

              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Analysis Explanation
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {selectedAnalysis.analysis.explanation}
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button
                variant="outlined"
                color="success"
                startIcon={
                  preparingJobId === selectedAnalysis.job.id ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <PlaylistAddCheckIcon />
                  )
                }
                disabled={preparingJobId === selectedAnalysis.job.id}
                onClick={() => handlePrepareApplication(selectedAnalysis.job)}
              >
                {preparingJobId === selectedAnalysis.job.id
                  ? 'Preparing...'
                  : 'Prepare & Review for Approval'}
              </Button>
              <Button variant="contained" onClick={() => setSelectedAnalysis(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Job Details Dialog */}
      <Dialog open={Boolean(selectedJob)} onClose={() => setSelectedJob(null)} maxWidth="md" fullWidth>
        {selectedJob && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  {selectedJob.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedJob.companyName} &bull; {selectedJob.location || 'Not specified'}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedJob(null)} aria-label="Close">
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Grid container spacing={2} mb={2}>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">Experience</Typography>
                  <Typography variant="body2" fontWeight={500}>{formatExperience(selectedJob)}</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">Salary</Typography>
                  <Typography variant="body2" fontWeight={500}>{formatSalary(selectedJob)}</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 2 }}>
                  <Typography variant="caption" color="text.secondary">Source</Typography>
                  <Typography variant="body2" fontWeight={500}>{selectedJob.source}</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">Posted Date</Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {selectedJob.postedDate || 'Not specified'}
                  </Typography>
                </Grid>
              </Grid>

              {selectedJob.jobUrl && (
                <Box mb={2}>
                  <Link href={selectedJob.jobUrl} target="_blank" rel="noopener noreferrer">
                    {selectedJob.jobUrl}
                  </Link>
                </Box>
              )}

              <Box mb={2}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  Detected Skills (Matching Your Preferences)
                </Typography>
                {selectedJob.extractedSkills?.length > 0 ? (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedJob.extractedSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="primary" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No configured skills detected yet. Full AI analysis arrives in Phase 5.
                  </Typography>
                )}
              </Box>

              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Job Description
              </Typography>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  maxHeight: 280,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                  bgcolor: 'background.default',
                }}
              >
                <Typography variant="body2">{selectedJob.jobDescription}</Typography>
              </Paper>
            </DialogContent>
            <DialogActions>
              <Button variant="contained" onClick={() => setSelectedJob(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        {deleteTarget && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h6" component="span" fontWeight={600}>
                {deleteTarget.mode === 'single'
                  ? 'Delete Job?'
                  : `Delete ${deleteTarget.jobIds.length} Selected Job(s)?`}
              </Typography>
              <IconButton
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                aria-label="Close delete confirmation"
              >
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={1.5}>
                {deleteTarget.mode === 'single' ? (
                  <Typography variant="body2">
                    Remove <strong>{deleteTarget.job.title}</strong> at{' '}
                    <strong>{deleteTarget.job.companyName}</strong> from your saved job listings?
                  </Typography>
                ) : (
                  <Typography variant="body2">
                    Remove <strong>{deleteTarget.jobIds.length} selected job(s)</strong> from your
                    saved job listings?
                  </Typography>
                )}
                <Alert severity="info">
                  Any unsubmitted drafts and analyses for removed jobs will also be deleted. Jobs
                  that have already been <strong>Applied</strong> are protected and will be skipped
                  to preserve your application history.
                </Alert>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </Button>
              <Button
                variant="contained"
                color="error"
                startIcon={deleting ? <CircularProgress size={16} color="inherit" /> : <DeleteOutlinedIcon />}
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  );
}

export default JobsPage;
