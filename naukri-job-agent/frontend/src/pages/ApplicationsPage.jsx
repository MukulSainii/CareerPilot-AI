import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
import AssignmentTurnedInOutlinedIcon from '@mui/icons-material/AssignmentTurnedInOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import SendIcon from '@mui/icons-material/Send';
import VisibilityIcon from '@mui/icons-material/Visibility';
import {
  approveApplication,
  batchApproveApplications,
  fetchApplications,
  fetchAuditLogs,
  fillMissingForPending,
  getApplicationsCsvExportUrl,
  prepareApplication,
  rejectApplication,
  submitApplication,
} from '../services/applicationService';
import { fetchJobs } from '../services/jobService';
import { fetchResumes } from '../services/resumeService';

function ApplicationsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const openedFromNavRef = useRef(null);
  const [applications, setApplications] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);

  const [prepareOpen, setPrepareOpen] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [prepareError, setPrepareError] = useState(null);
  const [jobId, setJobId] = useState('');
  const [resumeId, setResumeId] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [currentCtc, setCurrentCtc] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [selectedApp, setSelectedApp] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [reasonNote, setReasonNote] = useState('');
  const [submissionRef, setSubmissionRef] = useState('');
  const [missingAnswers, setMissingAnswers] = useState({});
  const [savingMissing, setSavingMissing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchApproving, setBatchApproving] = useState(false);
  const [bulkMissingAnswers, setBulkMissingAnswers] = useState({});
  const [savingBulkMissing, setSavingBulkMissing] = useState(false);

  const getMissingDetails = (app) => {
    if (Array.isArray(app?.missingFieldDetails) && app.missingFieldDetails.length > 0) {
      return app.missingFieldDetails;
    }
    return (app?.missingFields || []).map((fieldName) => {
      const lower = String(fieldName).trim().toLowerCase();
      if (['full name', 'email', 'phone', 'resume file'].includes(lower)) {
        return { fieldName, source: 'RESUME', description: 'Missing in your uploaded resume.' };
      }
      if (['notice period', 'current ctc', 'expected ctc', 'preferred location', 'experience range (yrs)'].includes(lower)) {
        return { fieldName, source: 'NAUKRI_PROFILE', description: 'Missing from your candidate / Naukri profile.' };
      }
      if (lower === 'job url') {
        return { fieldName, source: 'JOB_LISTING', description: 'Missing from the imported job listing.' };
      }
      return { fieldName, source: 'RECRUITER_QUESTION', description: 'Recruiter screening question.' };
    });
  };

  const formatSourceLabel = (source) => {
    if (source === 'RESUME') return 'Resume';
    if (source === 'NAUKRI_PROFILE') return 'Naukri Profile';
    if (source === 'JOB_LISTING') return 'Job Listing';
    return 'Recruiter Question';
  };

  const sourceChipColor = (source) => {
    if (source === 'RESUME') return 'error';
    if (source === 'NAUKRI_PROFILE') return 'warning';
    if (source === 'JOB_LISTING') return 'default';
    return 'info';
  };

  const pendingApps = applications.filter((a) => a.applicationStatus === 'PENDING_APPROVAL');
  const approvedAppsWithUrl = applications.filter(
    (a) => a.applicationStatus === 'APPROVED' && a.jobUrl
  );

  // Collect all unique missing fields across all pending applications so user fills them ONCE
  const uniquePendingMissingMap = new Map();
  pendingApps.forEach((app) => {
    getMissingDetails(app).forEach((detail) => {
      if (!uniquePendingMissingMap.has(detail.fieldName)) {
        uniquePendingMissingMap.set(detail.fieldName, detail);
      }
    });
  });
  const uniquePendingMissing = Array.from(uniquePendingMissingMap.values());

  const filteredApplications = applications.filter((app) => {
    const matchesStatus = !statusFilter || app.applicationStatus === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (app.jobTitle && app.jobTitle.toLowerCase().includes(q)) ||
      (app.companyName && app.companyName.toLowerCase().includes(q));
    return matchesStatus && matchesSearch;
  });

  // Allow selecting both PENDING_APPROVAL and APPROVED rows (only APPLIED/REJECTED rows are locked)
  const isSelectable = (app) =>
    app.applicationStatus === 'PENDING_APPROVAL' || app.applicationStatus === 'APPROVED';

  const selectableVisibleApps = filteredApplications.filter(isSelectable);
  const allVisibleSelected =
    selectableVisibleApps.length > 0 &&
    selectableVisibleApps.every((a) => selectedIds.includes(a.id));
  const someVisibleSelected =
    selectableVisibleApps.some((a) => selectedIds.includes(a.id)) && !allVisibleSelected;

  const selectedPendingApps = pendingApps.filter((a) => selectedIds.includes(a.id));
  const selectedApprovedWithUrl = approvedAppsWithUrl.filter((a) => selectedIds.includes(a.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(selectableVisibleApps.map((a) => a.id));
    }
  };

  const toggleSelectRow = (appId) => {
    setSelectedIds((prev) =>
      prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId]
    );
  };

  const handleBulkFillMissing = async () => {
    const payload = {};
    Object.entries(bulkMissingAnswers).forEach(([k, v]) => {
      if (v && v.trim()) payload[k] = v.trim();
    });
    if (Object.keys(payload).length === 0) return;

    setSavingBulkMissing(true);
    setError(null);
    try {
      const result = await fillMissingForPending(payload);
      setBulkMissingAnswers({});
      setSelectedIds([]);
      setInfoMessage(
        `Saved missing details once and auto-filled ${result.succeededCount} pending job(s). Review and approve selected jobs below.`
      );
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to update pending applications.');
    } finally {
      setSavingBulkMissing(false);
    }
  };

  const handleBatchApprove = async () => {
    const targets = selectedPendingApps.map((a) => ({
      applicationId: a.id,
      jobId: a.jobId,
      applicationVersion: a.applicationVersion,
    }));
    if (targets.length === 0) return;

    setBatchApproving(true);
    setError(null);
    try {
      const result = await batchApproveApplications({
        targets,
        reason: 'Explicit batch approval after reviewing pending queue',
      });
      setSelectedIds([]);
      setInfoMessage(
        `Approved ${result.succeededCount} application(s) (${result.skippedCount} skipped). Select approved jobs to open their Naukri links and complete submission.`
      );
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Batch approval failed.');
    } finally {
      setBatchApproving(false);
    }
  };

  const handleOpenSelectedApprovedLinks = () => {
    const list = selectedApprovedWithUrl.length > 0 ? selectedApprovedWithUrl : approvedAppsWithUrl;
    list.forEach((app) => {
      window.open(app.jobUrl, '_blank', 'noopener,noreferrer');
    });
  };

  const handleOpenAllApprovedLinks = () => {
    approvedAppsWithUrl.forEach((app) => {
      window.open(app.jobUrl, '_blank', 'noopener,noreferrer');
    });
  };

  const handleSaveMissingDetails = async () => {
    if (!selectedApp) return;
    setSavingMissing(true);
    setActionError(null);
    try {
      const mergedAnswers = { ...(selectedApp.preparedFields || {}) };
      Object.entries(missingAnswers).forEach(([key, value]) => {
        if (value && value.trim()) {
          mergedAnswers[key] = value.trim();
        }
      });

      const knownFixedKeys = new Set([
        'Full Name',
        'Email',
        'Phone',
        'Preferred Location',
        'Resume File',
        'Experience Range (yrs)',
        'Job URL',
        'Notice Period',
        'Current CTC',
        'Expected CTC',
      ]);
      const screeningQuestions = (selectedApp.missingFields || []).filter(
        (field) => !knownFixedKeys.has(field)
      );

      const updated = await prepareApplication({
        jobId: selectedApp.jobId,
        resumeId: selectedApp.resumeId,
        screeningQuestions,
        additionalAnswers: mergedAnswers,
      });

      setSelectedApp(updated);
      setMissingAnswers({});
      setInfoMessage(
        `Saved missing details and updated "${updated.jobTitle}" to v${updated.applicationVersion}.`
      );
      setAuditLogs(await fetchAuditLogs(updated.id));
      await loadAll();
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || 'Failed to save missing details.');
    } finally {
      setSavingMissing(false);
    }
  };

  const openApplicationPreview = useCallback(async (app) => {
    setSelectedApp(app);
    setActionError(null);
    setReasonNote('');
    setSubmissionRef('');
    setMissingAnswers({});
    try {
      const logs = await fetchAuditLogs(app.id);
      setAuditLogs(Array.isArray(logs) ? logs : []);
    } catch {
      setAuditLogs([]);
    }
  }, []);

  const handleApprove = async () => {
    if (!selectedApp) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const updated = await approveApplication(selectedApp.id, {
        applicationVersion: selectedApp.applicationVersion,
        jobId: selectedApp.jobId,
        reason: reasonNote.trim() || undefined,
      });
      setSelectedApp(updated);
      setInfoMessage(`Explicitly approved v${updated.applicationVersion} for "${updated.jobTitle}".`);
      setAuditLogs(await fetchAuditLogs(updated.id));
      await loadAll();
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || 'Approval failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selectedApp) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const updated = await rejectApplication(selectedApp.id, {
        applicationVersion: selectedApp.applicationVersion,
        jobId: selectedApp.jobId,
        reason: reasonNote.trim() || undefined,
      });
      setSelectedApp(updated);
      setInfoMessage(`Rejected v${updated.applicationVersion} for "${updated.jobTitle}".`);
      setAuditLogs(await fetchAuditLogs(updated.id));
      await loadAll();
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || 'Rejection failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSubmitConfirmed = async () => {
    if (!selectedApp) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const updated = await submitApplication(selectedApp.id, {
        applicationVersion: selectedApp.applicationVersion,
        jobId: selectedApp.jobId,
        manualSubmissionReference: submissionRef.trim() || undefined,
      });
      setSelectedApp(updated);
      setInfoMessage(`Recorded application submission for "${updated.jobTitle}".`);
      setAuditLogs(await fetchAuditLogs(updated.id));
      await loadAll();
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || 'Submission blocked.');
      try {
        setAuditLogs(await fetchAuditLogs(selectedApp.id));
      } catch {
        // ignore log fetch error
      }
    } finally {
      setActionBusy(false);
    }
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appsData, jobsData, resumesData] = await Promise.all([
        fetchApplications(),
        fetchJobs(),
        fetchResumes(),
      ]);
      setApplications(Array.isArray(appsData) ? appsData : []);
      setJobs(Array.isArray(jobsData) ? jobsData : []);
      setResumes(Array.isArray(resumesData) ? resumesData : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const targetId = location.state?.openApplicationId;
    if (!targetId || loading || openedFromNavRef.current === targetId) return;

    const targetApp =
      applications.find((a) => a.id === targetId) ||
      (location.state?.preparedApplication?.id === targetId
        ? location.state.preparedApplication
        : null);

    if (targetApp) {
      openedFromNavRef.current = targetId;
      openApplicationPreview(targetApp);
      setInfoMessage(
        `Prepared "${targetApp.jobTitle}" (v${targetApp.applicationVersion}). Review the details below and explicitly Approve or Reject — nothing is submitted until you approve.`
      );
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [applications, loading, location.pathname, location.state, navigate, openApplicationPreview]);

  const handlePrepareSubmit = async (event) => {
    event.preventDefault();
    if (!jobId) {
      setPrepareError('Please select a job.');
      return;
    }
    setPreparing(true);
    setPrepareError(null);
    try {
      const additionalAnswers = {};
      if (noticePeriod.trim()) additionalAnswers['Notice Period'] = noticePeriod.trim();
      if (currentCtc.trim()) additionalAnswers['Current CTC'] = currentCtc.trim();
      if (expectedCtc.trim()) additionalAnswers['Expected CTC'] = expectedCtc.trim();

      const prepared = await prepareApplication({
        jobId: Number(jobId),
        resumeId: resumeId ? Number(resumeId) : null,
        additionalAnswers,
      });
      setPrepareOpen(false);
      setNoticePeriod('');
      setCurrentCtc('');
      setExpectedCtc('');
      setSelectedApp(prepared);
      setInfoMessage(
        `Prepared application v${prepared.applicationVersion} for "${prepared.jobTitle}" (PENDING_APPROVAL — NOT submitted).`
      );
      await loadAll();
    } catch (err) {
      setPrepareError(err.response?.data?.message || err.message || 'Failed to prepare application.');
    } finally {
      setPreparing(false);
    }
  };

  const statusColor = (status) => {
    if (status === 'APPLIED' || status === 'APPROVED') return 'success';
    if (status === 'PENDING_APPROVAL') return 'warning';
    if (status === 'REJECTED' || status === 'FAILED') return 'error';
    return 'default';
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
            }}
          >
            <Box>
              <Typography variant="h6" fontWeight={600}>
                Application Preparation & Review Queue
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Prepares application previews from verified profile and resume data, flags missing
                fields, and waits for explicit human approval. Applications are never submitted here.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                component="a"
                href={getApplicationsCsvExportUrl()}
              >
                Export CSV
              </Button>
              <Button
                variant="contained"
                startIcon={<PlaylistAddCheckIcon />}
                onClick={() => {
                  setPrepareError(null);
                  setPrepareOpen(true);
                }}
              >
                Prepare Application
              </Button>
            </Stack>
          </Stack>

          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Search company or job title"
                size="small"
                fullWidth
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                label="Status Filter"
                size="small"
                fullWidth
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="PENDING_APPROVAL">Pending Approval</MenuItem>
                <MenuItem value="APPROVED">Approved</MenuItem>
                <MenuItem value="APPLIED">Applied</MenuItem>
                <MenuItem value="REJECTED">Rejected</MenuItem>
              </TextField>
            </Grid>
          </Grid>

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

      {uniquePendingMissing.length > 0 && (
        <Paper
          elevation={0}
          sx={{ p: 2.5, border: '1px solid', borderColor: 'warning.main', bgcolor: 'rgba(237, 108, 2, 0.04)' }}
        >
          <Typography variant="subtitle1" fontWeight={600} gutterBottom>
            Fill Missing Details Once for All Pending Jobs ({uniquePendingMissing.length} field(s))
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Saved permanently to your profile in MySQL and automatically applied across all pending
            and future job openings.
          </Typography>
          <Grid container spacing={2} sx={{ alignItems: 'center' }}>
            {uniquePendingMissing.map((detail) => (
              <Grid size={{ xs: 12, sm: 4 }} key={detail.fieldName}>
                <TextField
                  size="small"
                  fullWidth
                  label={`${detail.fieldName} (${formatSourceLabel(detail.source)})`}
                  value={bulkMissingAnswers[detail.fieldName] || ''}
                  onChange={(e) =>
                    setBulkMissingAnswers((prev) => ({
                      ...prev,
                      [detail.fieldName]: e.target.value,
                    }))
                  }
                />
              </Grid>
            ))}
            <Grid size={{ xs: 12, sm: 4 }}>
              <Button
                variant="contained"
                color="warning"
                disabled={
                  savingBulkMissing ||
                  !Object.values(bulkMissingAnswers).some((v) => v && v.trim())
                }
                onClick={handleBulkFillMissing}
              >
                {savingBulkMissing ? 'Applying to All...' : 'Save & Auto-Fill All Pending'}
              </Button>
            </Grid>
          </Grid>
        </Paper>
      )}

      {approvedAppsWithUrl.length > 0 && (
        <Alert
          severity="success"
          action={
            <Button
              color="inherit"
              size="small"
              startIcon={<OpenInNewIcon />}
              onClick={handleOpenAllApprovedLinks}
            >
              Open All Approved ({approvedAppsWithUrl.length})
            </Button>
          }
        >
          <strong>{approvedAppsWithUrl.length} approved job(s) ready.</strong> Because blind
          automated submission is blocked to protect your Naukri account from CAPTCHAs/bans, open
          each approved link to apply in your logged-in browser, then record your confirmation ID.
        </Alert>
      )}

      <Paper elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <AssignmentTurnedInOutlinedIcon color="primary" />
            <Typography variant="h6" fontWeight={600}>
              Tracked Applications ({filteredApplications.length})
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            {selectedApprovedWithUrl.length > 0 && (
              <Button
                variant="outlined"
                color="success"
                startIcon={<OpenInNewIcon />}
                onClick={handleOpenSelectedApprovedLinks}
              >
                Open Selected Approved ({selectedApprovedWithUrl.length})
              </Button>
            )}
            {pendingApps.length > 0 && (
              <Button
                variant="contained"
                color="success"
                startIcon={batchApproving ? <CircularProgress size={16} color="inherit" /> : <CheckCircleOutlineIcon />}
                disabled={batchApproving || selectedPendingApps.length === 0}
                onClick={handleBatchApprove}
              >
                {batchApproving ? 'Approving...' : `Approve Selected (${selectedPendingApps.length})`}
              </Button>
            )}
          </Stack>
        </Box>
        <Divider />

        {loading ? (
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'center', py: 5 }}>
            <CircularProgress size={24} />
            <Typography color="text.secondary">Loading applications...</Typography>
          </Stack>
        ) : filteredApplications.length === 0 ? (
          <Box sx={{ p: 5, textAlign: 'center' }}>
            <Typography color="text.secondary">
              No matching applications. Click &ldquo;Prepare Application&rdquo; to generate a
              review preview without submitting.
            </Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      disabled={selectableVisibleApps.length === 0}
                      onChange={toggleSelectAllVisible}
                      slotProps={{ input: { 'aria-label': 'Select all applications' } }}
                    />
                  </TableCell>
                  <TableCell>Job Title</TableCell>
                  <TableCell>Company</TableCell>
                  <TableCell>Resume</TableCell>
                  <TableCell>Match</TableCell>
                  <TableCell>Version</TableCell>
                  <TableCell>Missing Fields</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Apply</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredApplications.map((app) => (
                  <TableRow key={app.id} hover>
                    <TableCell padding="checkbox">
                      {isSelectable(app) ? (
                        <Checkbox
                          checked={selectedIds.includes(app.id)}
                          onChange={() => toggleSelectRow(app.id)}
                          slotProps={{ input: { 'aria-label': `Select ${app.jobTitle}` } }}
                        />
                      ) : (
                        <Tooltip title={`${app.applicationStatus} applications cannot be batch-selected`}>
                          <span>
                            <Checkbox
                              checked={false}
                              disabled
                              slotProps={{ input: { 'aria-label': `Select ${app.jobTitle}` } }}
                            />
                          </span>
                        </Tooltip>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {app.jobTitle}
                      </Typography>
                    </TableCell>
                    <TableCell>{app.companyName}</TableCell>
                    <TableCell>
                      <Typography variant="body2">{app.resumeFileName}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {app.resumeIsOriginal ? 'Original' : 'Customized'}
                      </Typography>
                    </TableCell>
                    <TableCell>{app.matchScore != null ? `${app.matchScore}%` : '—'}</TableCell>
                    <TableCell>
                      <Chip label={`v${app.applicationVersion}`} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      {app.missingFields?.length > 0 ? (
                        <Tooltip
                          arrow
                          placement="top"
                          title={
                            <Box sx={{ p: 0.5, maxWidth: 280 }}>
                              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                                Missing Fields (click to add):
                              </Typography>
                              <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2 }}>
                                {getMissingDetails(app).map((detail) => (
                                  <Typography component="li" variant="caption" key={detail.fieldName}>
                                    <strong>{detail.fieldName}</strong> — {formatSourceLabel(detail.source)}
                                  </Typography>
                                ))}
                              </Stack>
                            </Box>
                          }
                        >
                          <Chip
                            label={`${app.missingFields.length} missing`}
                            size="small"
                            color="warning"
                            variant="outlined"
                            onClick={() => openApplicationPreview(app)}
                            sx={{ cursor: 'pointer' }}
                          />
                        </Tooltip>
                      ) : (
                        <Chip label="Complete" size="small" color="success" variant="outlined" />
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={app.applicationStatus}
                        size="small"
                        color={statusColor(app.applicationStatus)}
                      />
                    </TableCell>
                    <TableCell>
                      {app.applicationStatus === 'APPROVED' ? (
                        app.jobUrl ? (
                          <Tooltip title="Open approved job link in a new tab to submit manually">
                            <Button
                              variant="contained"
                              color="success"
                              size="small"
                              endIcon={<OpenInNewIcon fontSize="small" />}
                              component="a"
                              href={app.jobUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Apply to ${app.jobTitle}`}
                              sx={{ whiteSpace: 'nowrap' }}
                            >
                              Apply Job
                            </Button>
                          </Tooltip>
                        ) : (
                          <Tooltip title="Missing job URL — open Preview to add it before applying">
                            <span>
                              <Button
                                variant="outlined"
                                color="success"
                                size="small"
                                disabled
                                sx={{ whiteSpace: 'nowrap' }}
                              >
                                Apply Job
                              </Button>
                            </span>
                          </Tooltip>
                        )
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          —
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Preview Application">
                        <IconButton
                          size="small"
                          onClick={() => openApplicationPreview(app)}
                          aria-label={`Preview ${app.jobTitle}`}
                        >
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Prepare Dialog */}
      <Dialog open={prepareOpen} onClose={() => setPrepareOpen(false)} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handlePrepareSubmit}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6" fontWeight={600}>
              Prepare Application Draft
            </Typography>
            <IconButton onClick={() => setPrepareOpen(false)} aria-label="Close">
              <CloseIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              <Alert severity="info">
                Preparing creates a reviewable preview in <strong>PENDING_APPROVAL</strong> status.
                Nothing is submitted.
              </Alert>
              {prepareError && <Alert severity="error">{prepareError}</Alert>}
              <TextField
                select
                required
                label="Job"
                fullWidth
                value={jobId}
                onChange={(e) => setJobId(e.target.value)}
              >
                {jobs.map((job) => (
                  <MenuItem key={job.id} value={String(job.id)}>
                    {job.title} — {job.companyName}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Resume (optional — defaults to latest)"
                fullWidth
                value={resumeId}
                onChange={(e) => setResumeId(e.target.value)}
              >
                <MenuItem value="">Latest Uploaded Resume</MenuItem>
                {resumes.map((r) => (
                  <MenuItem key={r.id} value={String(r.id)}>
                    {r.originalFileName} (v{r.versionNumber} • {r.isOriginal ? 'Original' : 'Customized'})
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Notice Period (optional)"
                placeholder="e.g. 30 days"
                fullWidth
                value={noticePeriod}
                onChange={(e) => setNoticePeriod(e.target.value)}
              />
              <TextField
                label="Current CTC (optional)"
                placeholder="e.g. 12 LPA"
                fullWidth
                value={currentCtc}
                onChange={(e) => setCurrentCtc(e.target.value)}
              />
              <TextField
                label="Expected CTC (optional)"
                placeholder="e.g. 18 LPA"
                fullWidth
                value={expectedCtc}
                onChange={(e) => setExpectedCtc(e.target.value)}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPrepareOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={preparing || !jobId}>
              {preparing ? 'Preparing...' : 'Prepare Preview'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={Boolean(selectedApp)} onClose={() => setSelectedApp(null)} maxWidth="md" fullWidth>
        {selectedApp && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  {selectedApp.jobTitle} (v{selectedApp.applicationVersion})
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedApp.companyName} &bull; Mode: {selectedApp.preparationMode}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedApp(null)} aria-label="Close">
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              {actionError && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {actionError}
                </Alert>
              )}
              {selectedApp.missingFields?.length > 0 && (
                <Paper
                  variant="outlined"
                  sx={{ p: 2, mb: 2.5, borderColor: 'warning.main', bgcolor: 'rgba(237, 108, 2, 0.04)' }}
                >
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Missing Details — Add Before Approving
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                    Each field shows whether it comes from your resume, your Naukri/candidate profile,
                    the job listing, or a recruiter screening question.
                  </Typography>
                  <Stack spacing={1.5}>
                    {getMissingDetails(selectedApp).map((detail) => (
                      <Box key={detail.fieldName}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
                          <Typography variant="body2" fontWeight={600}>
                            {detail.fieldName}
                          </Typography>
                          <Chip
                            label={formatSourceLabel(detail.source)}
                            size="small"
                            color={sourceChipColor(detail.source)}
                            variant="outlined"
                          />
                        </Stack>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                          {detail.description}
                        </Typography>
                        {selectedApp.applicationStatus !== 'APPLIED' && (
                          <TextField
                            size="small"
                            fullWidth
                            placeholder={`Enter ${detail.fieldName}...`}
                            value={missingAnswers[detail.fieldName] || ''}
                            onChange={(e) =>
                              setMissingAnswers((prev) => ({
                                ...prev,
                                [detail.fieldName]: e.target.value,
                              }))
                            }
                          />
                        )}
                      </Box>
                    ))}
                    {selectedApp.applicationStatus !== 'APPLIED' && (
                      <Box>
                        <Button
                          variant="contained"
                          color="warning"
                          size="small"
                          disabled={
                            savingMissing ||
                            !Object.values(missingAnswers).some((val) => val && val.trim())
                          }
                          onClick={handleSaveMissingDetails}
                        >
                          {savingMissing ? 'Saving...' : 'Save Missing Details'}
                        </Button>
                      </Box>
                    )}
                  </Stack>
                </Paper>
              )}
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Prepared Form Fields (Verified Data Only)
              </Typography>
              <Grid container spacing={1.5}>
                {Object.entries(selectedApp.preparedFields || {}).map(([label, value]) => (
                  <Grid size={{ xs: 12, sm: 6 }} key={label}>
                    <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'background.default' }}>
                      <Typography variant="caption" color="text.secondary">
                        {label}
                      </Typography>
                      <Typography variant="body2" fontWeight={500} sx={{ wordBreak: 'break-word' }}>
                        {value}
                      </Typography>
                    </Paper>
                  </Grid>
                ))}
              </Grid>

              <Divider sx={{ my: 2.5 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Human Approval & Submission Controls (Version v{selectedApp.applicationVersion})
              </Typography>
              <Stack spacing={1.5} mb={2}>
                {selectedApp.applicationStatus === 'PENDING_APPROVAL' && (
                  <>
                    <TextField
                      label="Approval / Rejection Note (optional)"
                      size="small"
                      fullWidth
                      value={reasonNote}
                      onChange={(e) => setReasonNote(e.target.value)}
                    />
                    <Stack direction="row" spacing={1}>
                      <Button
                        variant="contained"
                        color="success"
                        startIcon={<CheckCircleOutlineIcon />}
                        disabled={actionBusy}
                        onClick={handleApprove}
                      >
                        Approve v{selectedApp.applicationVersion}
                      </Button>
                      <Button
                        variant="outlined"
                        color="error"
                        startIcon={<HighlightOffIcon />}
                        disabled={actionBusy}
                        onClick={handleReject}
                      >
                        Reject
                      </Button>
                    </Stack>
                  </>
                )}

                {selectedApp.applicationStatus === 'APPROVED' && (
                  <>
                    <Alert severity="success">
                      Explicitly approved for version v{selectedApp.applicationVersion}. After
                      submitting manually on Naukri, enter the confirmation reference below to
                      record it as APPLIED.
                    </Alert>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                      <TextField
                        label="Manual Submission Reference ID"
                        placeholder="e.g. NAUKRI-CONF-2026-001"
                        size="small"
                        fullWidth
                        value={submissionRef}
                        onChange={(e) => setSubmissionRef(e.target.value)}
                      />
                      <Button
                        variant="contained"
                        startIcon={<SendIcon />}
                        disabled={actionBusy}
                        onClick={handleSubmitConfirmed}
                        sx={{ whiteSpace: 'nowrap' }}
                      >
                        Record Submission
                      </Button>
                    </Stack>
                  </>
                )}

                {selectedApp.applicationStatus === 'APPLIED' && (
                  <Alert severity="success">
                    Submitted on {new Date(selectedApp.appliedAt).toLocaleString()} &bull; Reference:{' '}
                    <strong>{selectedApp.submissionReference || 'Confirmed'}</strong>
                  </Alert>
                )}

                {selectedApp.applicationStatus === 'REJECTED' && (
                  <Alert severity="error">
                    This application version was rejected and cannot be submitted. Re-prepare a new
                    version if you want to reconsider it.
                  </Alert>
                )}
              </Stack>

              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Audit Log ({auditLogs.length})
              </Typography>
              {auditLogs.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No audit events recorded yet.
                </Typography>
              ) : (
                <Stack spacing={1}>
                  {auditLogs.map((log) => (
                    <Paper key={log.id} variant="outlined" sx={{ p: 1.25 }}>
                      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                        <Chip label={log.action} size="small" variant="outlined" />
                        <Typography variant="caption" color="text.secondary">
                          {new Date(log.createdAt).toLocaleString()}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" color="text.secondary" mt={0.5}>
                        {log.actionDetails}
                      </Typography>
                    </Paper>
                  ))}
                </Stack>
              )}
            </DialogContent>
            <DialogActions>
              <Button variant="contained" onClick={() => setSelectedApp(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  );
}

export default ApplicationsPage;
