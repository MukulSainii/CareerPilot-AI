import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Alert,
  Avatar,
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
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import AssignmentTurnedInOutlinedIcon from '@mui/icons-material/AssignmentTurnedInOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import SendIcon from '@mui/icons-material/Send';
import VisibilityIcon from '@mui/icons-material/Visibility';
import {
  applyAllApproved,
  approveApplication,
  batchApproveApplications,
  confirmManualSubmission,
  fetchApplications,
  fetchAuditLogs,
  fillMissingForPending,
  getApplicationsCsvExportUrl,
  prepareApplication,
  rejectApplication,
  submitApplication,
  updateApplicationType,
} from '../services/applicationService';
import { fetchJobs } from '../services/jobService';
import { fetchResumes } from '../services/resumeService';
import { useAppData } from '../contexts/AppDataContext';
import StatusBadge from '../components/StatusBadge';
import MatchScoreIndicator from '../components/MatchScoreIndicator';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import {
  APPLICATION_TYPE_OPTIONS,
  formatApplicationType,
  getCompanyAccentColor,
  getCompanyInitials,
} from '../utils/applicationFormatters';

function ApplicationsPage() {
  const theme = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { refreshShellData } = useAppData();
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
  const [activeTab, setActiveTab] = useState('AI_APPLY');
  const [applyingAll, setApplyingAll] = useState(false);
  const [applyAllResult, setApplyAllResult] = useState(null);
  const [manualConfirmTarget, setManualConfirmTarget] = useState(null);
  const [manualConfirmedCheck, setManualConfirmedCheck] = useState(false);
  const [manualRef, setManualRef] = useState('');
  const [manualCareerUrl, setManualCareerUrl] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [confirmingManual, setConfirmingManual] = useState(false);
  const [manualConfirmError, setManualConfirmError] = useState(null);
  const [editAppType, setEditAppType] = useState('DIRECT_APPLY');
  const [editCareerUrl, setEditCareerUrl] = useState('');
  const [savingAppType, setSavingAppType] = useState(false);

  const getMissingDetails = (app) => {
    if (Array.isArray(app?.missingFieldDetails) && app.missingFieldDetails.length > 0) {
      return app.missingFieldDetails;
    }
    return (app?.missingFields || []).map((fieldName) => {
      const lower = String(fieldName).trim().toLowerCase();
      if (['full name', 'email', 'phone', 'resume file'].includes(lower)) {
        return { fieldName, source: 'RESUME', description: 'Missing in your uploaded resume.' };
      }
      if (
        ['notice period', 'current ctc', 'expected ctc', 'preferred location', 'experience range (yrs)'].includes(
          lower
        )
      ) {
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

  const appliedCount = applications.filter((a) => a.applicationStatus === 'APPLIED').length;
  const aiQueueApps = applications.filter(
    (a) => a.applicationStatus !== 'APPLIED' && a.applicationType !== 'EXTERNAL_WEBSITE'
  );
  const manualQueueApps = applications.filter(
    (a) => a.applicationStatus !== 'APPLIED' && a.applicationType === 'EXTERNAL_WEBSITE'
  );
  const activeQueueApps = activeTab === 'MANUAL_APPLY' ? manualQueueApps : aiQueueApps;

  const pendingApps = activeQueueApps.filter((a) => a.applicationStatus === 'PENDING_APPROVAL');
  const approvedAiApps = aiQueueApps.filter((a) => a.applicationStatus === 'APPROVED');
  const approvedAppsWithUrl = activeQueueApps.filter(
    (a) => a.applicationStatus === 'APPROVED' && (a.companyCareerUrl || a.jobUrl)
  );

  const uniquePendingMissingMap = new Map();
  pendingApps.forEach((app) => {
    getMissingDetails(app).forEach((detail) => {
      if (!uniquePendingMissingMap.has(detail.fieldName)) {
        uniquePendingMissingMap.set(detail.fieldName, detail);
      }
    });
  });
  const uniquePendingMissing = Array.from(uniquePendingMissingMap.values());

  const filteredApplications = activeQueueApps.filter((app) => {
    const matchesStatus = !statusFilter || app.applicationStatus === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (app.jobTitle && app.jobTitle.toLowerCase().includes(q)) ||
      (app.companyName && app.companyName.toLowerCase().includes(q));
    return matchesStatus && matchesSearch;
  });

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

  const openApplicationPreview = useCallback(async (app) => {
    setSelectedApp(app);
    setActionError(null);
    setReasonNote('');
    setSubmissionRef('');
    setMissingAnswers({});
    setEditAppType(app.applicationType || 'DIRECT_APPLY');
    setEditCareerUrl(app.companyCareerUrl || '');
    try {
      const logs = await fetchAuditLogs(app.id);
      setAuditLogs(Array.isArray(logs) ? logs : []);
    } catch {
      setAuditLogs([]);
    }
  }, []);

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
      refreshShellData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Batch approval failed.');
    } finally {
      setBatchApproving(false);
    }
  };

  const handleOpenSelectedApprovedLinks = () => {
    const list = selectedApprovedWithUrl.length > 0 ? selectedApprovedWithUrl : approvedAppsWithUrl;
    list.forEach((app) => {
      const targetUrl = app.companyCareerUrl || app.jobUrl;
      if (targetUrl) window.open(targetUrl, '_blank', 'noopener,noreferrer');
    });
  };

  const handleOpenAllApprovedLinks = () => {
    approvedAppsWithUrl.forEach((app) => {
      const targetUrl = app.companyCareerUrl || app.jobUrl;
      if (targetUrl) window.open(targetUrl, '_blank', 'noopener,noreferrer');
    });
  };

  const handleApplyAll = async () => {
    setApplyingAll(true);
    setError(null);
    setApplyAllResult(null);
    try {
      const result = await applyAllApproved();
      setApplyAllResult(result);
      await loadAll();
      refreshShellData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Apply All failed.');
    } finally {
      setApplyingAll(false);
    }
  };

  const openManualConfirmDialog = (app) => {
    setManualConfirmTarget(app);
    setManualConfirmedCheck(false);
    setManualRef('');
    setManualCareerUrl(app.companyCareerUrl || app.jobUrl || '');
    setManualNotes('');
    setManualConfirmError(null);
  };

  const handleConfirmManualSubmit = async () => {
    if (!manualConfirmTarget || !manualConfirmedCheck) {
      setManualConfirmError('Please confirm that you have successfully submitted the application.');
      return;
    }
    setConfirmingManual(true);
    setManualConfirmError(null);
    try {
      const updated = await confirmManualSubmission(manualConfirmTarget.id, {
        confirmed: true,
        submissionReference: manualRef.trim() || undefined,
        companyCareerUrl: manualCareerUrl.trim() || undefined,
        notes: manualNotes.trim() || undefined,
      });
      setManualConfirmTarget(null);
      setInfoMessage(`"${updated.jobTitle}" moved to Applied Jobs with tracking status APPLIED.`);
      await loadAll();
      refreshShellData();
    } catch (err) {
      setManualConfirmError(
        err.response?.data?.message || err.message || 'Could not confirm manual submission.'
      );
    } finally {
      setConfirmingManual(false);
    }
  };

  const handleSaveApplicationType = async () => {
    if (!selectedApp) return;
    setSavingAppType(true);
    setActionError(null);
    try {
      const updated = await updateApplicationType(selectedApp.id, {
        applicationType: editAppType,
        companyCareerUrl: editCareerUrl.trim() || undefined,
      });
      setSelectedApp(updated);
      setInfoMessage(
        `Updated "${updated.jobTitle}" application type to ${formatApplicationType(updated.applicationType)}.`
      );
      setAuditLogs(await fetchAuditLogs(updated.id));
      await loadAll();
      refreshShellData();
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || 'Failed to update application type.');
    } finally {
      setSavingAppType(false);
    }
  };

  const handleSaveMissingDetails = async () => {
    if (!selectedApp) return;
    setSavingMissing(true);
    setActionError(null);
    try {
      const mergedAnswers = { ...(selectedApp.preparedFields || {}) };
      Object.entries(missingAnswers).forEach(([key, value]) => {
        if (value && value.trim()) mergedAnswers[key] = value.trim();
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
      refreshShellData();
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
      refreshShellData();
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
      setInfoMessage(
        `Recorded verified submission for "${updated.jobTitle}" and moved it to Applied Jobs.`
      );
      setAuditLogs(await fetchAuditLogs(updated.id));
      await loadAll();
      refreshShellData();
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
      refreshShellData();
    } catch (err) {
      setPrepareError(err.response?.data?.message || err.message || 'Failed to prepare application.');
    } finally {
      setPreparing(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', lg: 'center' } }}
          >
            <Box>
              <Typography variant="h5" fontWeight={700}>
                Approval Queue & Application Review
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Preparing an application never approves or submits it. Review generated fields and
                explicitly confirm each version before submission.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                color="success"
                component={RouterLink}
                to="/applied-jobs"
                startIcon={<CheckCircleOutlineIcon />}
              >
                Applied Jobs ({appliedCount})
              </Button>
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

          <Box sx={{ borderBottom: 1, borderColor: 'divider', mt: 2.5 }}>
            <Tabs
              value={activeTab}
              onChange={(_, val) => {
                setActiveTab(val);
                setSelectedIds([]);
                setStatusFilter('');
              }}
            >
              <Tab value="AI_APPLY" label={`AI Apply Jobs (${aiQueueApps.length})`} />
              <Tab value="MANUAL_APPLY" label={`Manual Apply Jobs (${manualQueueApps.length})`} />
            </Tabs>
          </Box>

          <Grid container spacing={2} sx={{ mt: 1.5 }}>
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
                <MenuItem value="">All Pending/Active</MenuItem>
                <MenuItem value="PENDING_APPROVAL">Pending Approval</MenuItem>
                <MenuItem value="APPROVED">Approved</MenuItem>
                <MenuItem value="FAILED">Failed (Retry)</MenuItem>
                <MenuItem value="REJECTED">Rejected</MenuItem>
              </TextField>
            </Grid>
          </Grid>

          {applyAllResult && (
            <Alert severity="info" sx={{ mt: 2 }} onClose={() => setApplyAllResult(null)}>
              <strong>Apply All Summary:</strong> Processed {applyAllResult.processedCount} approved
              AI job(s) &bull; Applied: {applyAllResult.appliedCount} &bull; Needs attention:{' '}
              {applyAllResult.needsAttentionCount} &bull; Failed: {applyAllResult.failedCount} &bull;
              Skipped external (Manual Apply): {applyAllResult.skippedExternalCount} &bull; Skipped
              already applied: {applyAllResult.skippedAlreadyAppliedCount}. Only verified
              submissions move to Applied Jobs.
            </Alert>
          )}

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
          sx={{
            p: 2.5,
            border: '1px solid',
            borderColor: 'warning.main',
            borderRadius: '14px',
            bgcolor: alpha(theme.palette.warning.main, 0.05),
          }}
        >
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>
            Fill Missing Details Once for All Pending Jobs ({uniquePendingMissing.length} field(s))
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Saved permanently to your profile and automatically applied across all pending and
            future job openings.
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
          <strong>{approvedAppsWithUrl.length} approved job(s) ready.</strong> Open each approved
          link to apply in your logged-in browser, then record your confirmation ID to move it to
          Applied Jobs.
        </Alert>
      )}

      <Card>
        <Box
          sx={{
            px: 2.5,
            py: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <AssignmentTurnedInOutlinedIcon color="primary" fontSize="small" />
            <Typography variant="h6" fontWeight={700}>
              {activeTab === 'MANUAL_APPLY'
                ? `Manual Apply Jobs (${filteredApplications.length})`
                : `AI Apply Jobs (${filteredApplications.length})`}
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {activeTab === 'AI_APPLY' && approvedAiApps.length > 0 && (
              <Button
                variant="outlined"
                color="primary"
                size="small"
                startIcon={
                  applyingAll ? <CircularProgress size={14} color="inherit" /> : <RocketLaunchIcon />
                }
                disabled={applyingAll}
                onClick={handleApplyAll}
              >
                {applyingAll ? 'Checking...' : `Apply All Approved (${approvedAiApps.length})`}
              </Button>
            )}
            {selectedApprovedWithUrl.length > 0 && (
              <Button
                variant="outlined"
                color="success"
                size="small"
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
                size="small"
                startIcon={
                  batchApproving ? (
                    <CircularProgress size={14} color="inherit" />
                  ) : (
                    <CheckCircleOutlineIcon />
                  )
                }
                disabled={batchApproving || selectedPendingApps.length === 0}
                onClick={handleBatchApprove}
              >
                {batchApproving
                  ? 'Approving...'
                  : `Approve Selected (${selectedPendingApps.length})`}
              </Button>
            )}
          </Stack>
        </Box>
        <Divider />

        {loading ? (
          <LoadingState variant="table" rows={5} />
        ) : filteredApplications.length === 0 ? (
          <EmptyState
            icon={<AssignmentTurnedInOutlinedIcon />}
            title="No applications in queue"
            description="Prepare an application draft from Job Discovery or AI Match Analysis to review it here before approval."
            actionLabel="Prepare Application"
            onAction={() => {
              setPrepareError(null);
              setPrepareOpen(true);
            }}
          />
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
                  <TableCell>Type</TableCell>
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
                    <TableCell>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Avatar
                          variant="rounded"
                          sx={{
                            width: 26,
                            height: 26,
                            borderRadius: '6px',
                            bgcolor: getCompanyAccentColor(app.companyName),
                            color: '#fff',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                          }}
                        >
                          {getCompanyInitials(app.companyName)}
                        </Avatar>
                        <Typography variant="body2">{app.companyName}</Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={app.applicationType || 'DIRECT_APPLY'} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{app.resumeFileName}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {app.resumeIsOriginal ? 'Original' : 'Customized'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <MatchScoreIndicator score={app.matchScore} />
                    </TableCell>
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
                              <Typography
                                variant="caption"
                                sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}
                              >
                                Missing Fields (click to add):
                              </Typography>
                              <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2 }}>
                                {getMissingDetails(app).map((detail) => (
                                  <Typography component="li" variant="caption" key={detail.fieldName}>
                                    <strong>{detail.fieldName}</strong> —{' '}
                                    {formatSourceLabel(detail.source)}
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
                        <StatusBadge status="COMPLETED" label="Complete" />
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={app.applicationStatus} label={app.applicationStatus} />
                    </TableCell>
                    <TableCell>
                      {activeTab === 'MANUAL_APPLY' ? (
                        <Stack direction="row" spacing={1}>
                          {(app.companyCareerUrl || app.jobUrl) && (
                            <Button
                              variant="outlined"
                              color="warning"
                              size="small"
                              endIcon={<OpenInNewIcon fontSize="small" />}
                              component="a"
                              href={app.companyCareerUrl || app.jobUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              sx={{ whiteSpace: 'nowrap' }}
                            >
                              Career Page
                            </Button>
                          )}
                          <Button
                            variant="contained"
                            color="success"
                            size="small"
                            onClick={() => openManualConfirmDialog(app)}
                            sx={{ whiteSpace: 'nowrap' }}
                          >
                            Confirm Applied
                          </Button>
                        </Stack>
                      ) : app.applicationStatus === 'APPROVED' ? (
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
                          <Button
                            variant="outlined"
                            color="success"
                            size="small"
                            disabled
                            sx={{ whiteSpace: 'nowrap' }}
                          >
                            Apply Job
                          </Button>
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
      </Card>

      {/* Prepare Dialog */}
      <Dialog open={prepareOpen} onClose={() => setPrepareOpen(false)} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handlePrepareSubmit}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6" fontWeight={700}>
              Prepare Application Draft
            </Typography>
            <IconButton onClick={() => setPrepareOpen(false)} aria-label="Close" size="small">
              <CloseIcon fontSize="small" />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              <Alert severity="info">
                Preparing creates a reviewable preview in <strong>PENDING_APPROVAL</strong> status.
                Nothing is approved or submitted automatically.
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
          <DialogActions sx={{ px: 2.5, py: 1.75 }}>
            <Button variant="outlined" onClick={() => setPrepareOpen(false)}>
              Cancel
            </Button>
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
                <Typography variant="h6" fontWeight={700}>
                  {selectedApp.jobTitle} (v{selectedApp.applicationVersion})
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedApp.companyName} &bull; Mode: {selectedApp.preparationMode}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedApp(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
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
                  sx={{
                    p: 2,
                    mb: 2.5,
                    borderColor: 'warning.main',
                    bgcolor: alpha(theme.palette.warning.main, 0.05),
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Missing Details — Add Before Approving
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                    Each field shows whether it comes from your resume, your profile, the job
                    listing, or a recruiter screening question.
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

              {selectedApp.applicationStatus !== 'APPLIED' && (
                <Paper variant="outlined" sx={{ p: 2, mb: 2.5, bgcolor: 'background.default' }}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Application Routing (AI Apply vs Manual Apply)
                  </Typography>
                  <Grid container spacing={1.5} sx={{ alignItems: 'center' }}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <TextField
                        select
                        size="small"
                        fullWidth
                        label="Application Type"
                        value={editAppType}
                        onChange={(e) => setEditAppType(e.target.value)}
                      >
                        {APPLICATION_TYPE_OPTIONS.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 5 }}>
                      <TextField
                        size="small"
                        fullWidth
                        label="Company Career URL (for External Website)"
                        value={editCareerUrl}
                        onChange={(e) => setEditCareerUrl(e.target.value)}
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 3 }}>
                      <Button
                        variant="outlined"
                        size="small"
                        fullWidth
                        disabled={savingAppType}
                        onClick={handleSaveApplicationType}
                      >
                        {savingAppType ? 'Saving...' : 'Update Type'}
                      </Button>
                    </Grid>
                  </Grid>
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
                      <Typography variant="body2" fontWeight={600} sx={{ wordBreak: 'break-word' }}>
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
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button variant="contained" onClick={() => setSelectedApp(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Manual Submission Confirmation Dialog */}
      <Dialog
        open={Boolean(manualConfirmTarget)}
        onClose={() => setManualConfirmTarget(null)}
        maxWidth="sm"
        fullWidth
      >
        {manualConfirmTarget && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  Confirm Manual Application Submission
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {manualConfirmTarget.jobTitle} — {manualConfirmTarget.companyName}
                </Typography>
              </Box>
              <IconButton onClick={() => setManualConfirmTarget(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Alert severity="info">
                  Opening the company career website does not mark a job as applied. Move it to
                  Applied Jobs only after you successfully submit your application.
                </Alert>
                {manualConfirmError && <Alert severity="error">{manualConfirmError}</Alert>}
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={manualConfirmedCheck}
                      onChange={(e) => setManualConfirmedCheck(e.target.checked)}
                    />
                  }
                  label="I confirm that I have successfully submitted this application on the external company website."
                />
                <TextField
                  label="Confirmation Reference ID (optional)"
                  placeholder="e.g. WORKDAY-2026-8841"
                  size="small"
                  fullWidth
                  value={manualRef}
                  onChange={(e) => setManualRef(e.target.value)}
                />
                <TextField
                  label="Company Career Page URL (optional)"
                  size="small"
                  fullWidth
                  value={manualCareerUrl}
                  onChange={(e) => setManualCareerUrl(e.target.value)}
                />
                <TextField
                  label="Notes (optional)"
                  size="small"
                  multiline
                  rows={2}
                  fullWidth
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button variant="outlined" onClick={() => setManualConfirmTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="contained"
                color="success"
                disabled={confirmingManual || !manualConfirmedCheck}
                onClick={handleConfirmManualSubmit}
              >
                {confirmingManual ? 'Moving...' : 'Move to Applied Jobs'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  );
}

export default ApplicationsPage;
