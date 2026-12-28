import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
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
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import HistoryIcon from '@mui/icons-material/History';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import VisibilityIcon from '@mui/icons-material/Visibility';
import WorkOutlineIcon from '@mui/icons-material/WorkOutlineOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import {
  fetchAppliedApplications,
  fetchStatusHistory,
  getApplicationsCsvExportUrl,
  updateTrackingStatus,
} from '../services/applicationService';
import { useAppData } from '../contexts/AppDataContext';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import {
  APPLICATION_TYPE_OPTIONS,
  NEXT_RECOMMENDED_STATUS,
  TRACKING_STATUS_OPTIONS,
  formatApplicationMethod,
  formatApplicationType,
  formatDateTime,
  formatExperience,
  formatSalary,
  formatTrackingStatus,
  getCompanyAccentColor,
  getCompanyInitials,
} from '../utils/applicationFormatters';

function AppliedJobsPage() {
  const navigate = useNavigate();
  const { refreshShellData } = useAppData();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [selectedApp, setSelectedApp] = useState(null);
  const [statusHistory, setStatusHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [updateTarget, setUpdateTarget] = useState(null);
  const [newStatus, setNewStatus] = useState('APPLIED');
  const [statusNotes, setStatusNotes] = useState('');
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState(null);

  const loadAppliedJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAppliedApplications({
        search,
        applicationType: typeFilter,
        trackingStatus: statusFilter,
        fromDate,
        toDate,
      });
      setApplications(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load applied jobs.');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter, fromDate, toDate]);

  useEffect(() => {
    loadAppliedJobs();
  }, [loadAppliedJobs]);

  const stats = useMemo(() => {
    const counts = { total: applications.length, shortlisted: 0, interviews: 0, offers: 0, rejected: 0 };
    applications.forEach((app) => {
      const st = app.trackingStatus || 'APPLIED';
      if (st === 'SHORTLISTED') counts.shortlisted += 1;
      if (st === 'INTERVIEW_SCHEDULED' || st === 'INTERVIEW_IN_PROGRESS') counts.interviews += 1;
      if (st === 'OFFER_RECEIVED') counts.offers += 1;
      if (st === 'REJECTED') counts.rejected += 1;
    });
    return counts;
  }, [applications]);

  const openDetails = async (app) => {
    setSelectedApp(app);
    setHistoryLoading(true);
    try {
      const history = await fetchStatusHistory(app.id);
      setStatusHistory(Array.isArray(history) ? history : []);
    } catch {
      setStatusHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const openUpdateDialog = (app) => {
    const currentStatus = app.trackingStatus || 'APPLIED';
    setUpdateTarget(app);
    setNewStatus(NEXT_RECOMMENDED_STATUS[currentStatus] || currentStatus);
    setStatusNotes('');
    setUpdateError(null);
  };

  const handleUpdateStatus = async () => {
    if (!updateTarget) return;
    setUpdating(true);
    setUpdateError(null);
    try {
      const updated = await updateTrackingStatus(updateTarget.id, {
        trackingStatus: newStatus,
        notes: statusNotes.trim() || undefined,
        updatedBy: 'User',
      });
      setUpdateTarget(null);
      setInfoMessage(
        `Updated "${updated.jobTitle}" tracking status to ${formatTrackingStatus(updated.trackingStatus)}.`
      );
      await loadAppliedJobs();
      refreshShellData();
      if (selectedApp && selectedApp.id === updated.id) {
        setSelectedApp(updated);
        const history = await fetchStatusHistory(updated.id);
        setStatusHistory(Array.isArray(history) ? history : []);
      }
    } catch (err) {
      setUpdateError(err.response?.data?.message || err.message || 'Failed to update tracking status.');
    } finally {
      setUpdating(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('');
    setStatusFilter('');
    setFromDate('');
    setToDate('');
  };

  const hasFilters = Boolean(search || typeFilter || statusFilter || fromDate || toDate);

  return (
    <Stack spacing={3}>
      {/* Summary KPIs */}
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Total Applied" value={stats.total} icon={<WorkOutlineIcon />} tone="primary" loading={loading} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Interviews" value={stats.interviews} icon={<EventAvailableOutlinedIcon />} tone="warning" loading={loading} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Selected / Offers" value={stats.offers} icon={<EmojiEventsOutlinedIcon />} tone="success" loading={loading} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Rejected" value={stats.rejected} icon={<HighlightOffIcon />} tone="error" loading={loading} />
        </Grid>
      </Grid>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 2 }}
          >
            <Box>
              <Typography variant="h5" fontWeight={700}>
                Applied Jobs & Tracking
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Verified submissions only — applications enter this view after confirmed submission.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" component={RouterLink} to="/applications">
                Approval Queue
              </Button>
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                component="a"
                href={getApplicationsCsvExportUrl()}
              >
                Export CSV
              </Button>
            </Stack>
          </Stack>

          <Grid container spacing={1.5}>
            <Grid size={{ xs: 12, md: 3 }}>
              <TextField
                label="Search company or job title"
                size="small"
                fullWidth
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
              <TextField
                select
                label="Application Type"
                size="small"
                fullWidth
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <MenuItem value="">All Types</MenuItem>
                {APPLICATION_TYPE_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
              <TextField
                select
                label="Tracking Status"
                size="small"
                fullWidth
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <MenuItem value="">All Statuses</MenuItem>
                {TRACKING_STATUS_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6, md: 2 }}>
              <TextField
                label="From Date"
                type="date"
                size="small"
                fullWidth
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
            <Grid size={{ xs: 6, md: 2 }}>
              <TextField
                label="To Date"
                type="date"
                size="small"
                fullWidth
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
          </Grid>

          {hasFilters && (
            <Box sx={{ mt: 1.5 }}>
              <Button size="small" onClick={clearFilters}>
                Clear Filters
              </Button>
            </Box>
          )}

          {error && (
            <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          {infoMessage && (
            <Alert severity="success" sx={{ mt: 2 }} onClose={() => setInfoMessage(null)}>
              {infoMessage}
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        {loading ? (
          <LoadingState variant="table" rows={5} />
        ) : applications.length === 0 ? (
          <EmptyState
            icon={<CheckCircleOutlineIcon />}
            title="No applied jobs found"
            description={
              hasFilters
                ? 'Try clearing your filters to view all submitted applications.'
                : 'Successfully submitted applications automatically move here from the Approval Queue and External Applications.'
            }
            actionLabel={hasFilters ? 'Clear Filters' : 'Go to Approval Queue'}
            onAction={hasFilters ? clearFilters : () => navigate('/applications')}
          />
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Company</TableCell>
                  <TableCell>Job Title</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Experience</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Applied Date</TableCell>
                  <TableCell>Method</TableCell>
                  <TableCell>Tracking Status</TableCell>
                  <TableCell>Job Link</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {applications.map((app) => (
                  <TableRow key={app.id} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Avatar
                          variant="rounded"
                          sx={{
                            width: 28,
                            height: 28,
                            borderRadius: '7px',
                            bgcolor: getCompanyAccentColor(app.companyName),
                            color: '#fff',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                          }}
                        >
                          {getCompanyInitials(app.companyName)}
                        </Avatar>
                        <Typography variant="body2" fontWeight={500}>
                          {app.companyName}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Link
                        component="button"
                        type="button"
                        variant="body2"
                        fontWeight={600}
                        underline="hover"
                        onClick={() => openDetails(app)}
                        sx={{ textAlign: 'left' }}
                      >
                        {app.jobTitle}
                      </Link>
                    </TableCell>
                    <TableCell>{app.location || '—'}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {formatExperience(app.experienceMin, app.experienceMax)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={app.applicationType || 'DIRECT_APPLY'}
                        label={formatApplicationType(app.applicationType)}
                      />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(app.appliedAt)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={formatApplicationMethod(app.applicationMethod)}
                        size="small"
                        color={app.applicationMethod === 'AI_AGENT' ? 'primary' : 'default'}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={app.trackingStatus || 'APPLIED'}
                        label={formatTrackingStatus(app.trackingStatus)}
                      />
                    </TableCell>
                    <TableCell>
                      {app.jobUrl ? (
                        <Button
                          size="small"
                          href={app.jobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          endIcon={<OpenInNewIcon fontSize="small" />}
                        >
                          Open
                        </Button>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="View Details & History">
                        <IconButton
                          size="small"
                          aria-label={`View details for ${app.jobTitle}`}
                          onClick={() => openDetails(app)}
                        >
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Update Status">
                        <IconButton
                          size="small"
                          color="primary"
                          aria-label={`Update status for ${app.jobTitle}`}
                          onClick={() => openUpdateDialog(app)}
                        >
                          <EditOutlinedIcon fontSize="small" />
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

      {/* Details Dialog */}
      <Dialog open={Boolean(selectedApp)} onClose={() => setSelectedApp(null)} maxWidth="md" fullWidth>
        {selectedApp && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  {selectedApp.jobTitle}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedApp.companyName} &bull; {selectedApp.location || 'Location not specified'}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedApp(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2.5}>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  <StatusBadge
                    size="medium"
                    status={selectedApp.trackingStatus || 'APPLIED'}
                    label={formatTrackingStatus(selectedApp.trackingStatus)}
                  />
                  <StatusBadge
                    size="medium"
                    status={selectedApp.applicationType || 'DIRECT_APPLY'}
                    label={formatApplicationType(selectedApp.applicationType)}
                  />
                  <Chip
                    label={`Method: ${formatApplicationMethod(selectedApp.applicationMethod)}`}
                    variant="outlined"
                    size="small"
                  />
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<EditOutlinedIcon />}
                    onClick={() => openUpdateDialog(selectedApp)}
                  >
                    Update Status
                  </Button>
                </Stack>

                <Grid container spacing={2}>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography variant="caption" color="text.secondary">Experience</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {formatExperience(selectedApp.experienceMin, selectedApp.experienceMax)}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography variant="caption" color="text.secondary">Salary</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {formatSalary(selectedApp.salaryMin, selectedApp.salaryMax)}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography variant="caption" color="text.secondary">Applied Date</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {formatDateTime(selectedApp.appliedAt)}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography variant="caption" color="text.secondary">Reference ID</Typography>
                    <Typography variant="body2" fontWeight={600} sx={{ wordBreak: 'break-word' }}>
                      {selectedApp.submissionReference || 'Confirmed'}
                    </Typography>
                  </Grid>
                </Grid>

                <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
                  {selectedApp.jobUrl && (
                    <Button
                      size="small"
                      variant="outlined"
                      href={selectedApp.jobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      endIcon={<OpenInNewIcon fontSize="small" />}
                    >
                      Original Job URL
                    </Button>
                  )}
                  {selectedApp.companyCareerUrl && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="warning"
                      href={selectedApp.companyCareerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      endIcon={<OpenInNewIcon fontSize="small" />}
                    >
                      Company Career Page
                    </Button>
                  )}
                </Stack>

                {selectedApp.trackingNotes && (
                  <Alert severity="info">
                    <strong>Latest Notes:</strong> {selectedApp.trackingNotes}
                  </Alert>
                )}

                <Box>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Job Description
                  </Typography>
                  <Paper
                    variant="outlined"
                    sx={{ p: 2, maxHeight: 200, overflowY: 'auto', bgcolor: 'background.default' }}
                  >
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {selectedApp.jobDescription || 'No description stored.'}
                    </Typography>
                  </Paper>
                </Box>

                <Divider />

                <Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                    <HistoryIcon color="primary" fontSize="small" />
                    <Typography variant="subtitle2" fontWeight={600}>
                      Application Status History ({statusHistory.length})
                    </Typography>
                  </Stack>

                  {historyLoading ? (
                    <CircularProgress size={20} />
                  ) : statusHistory.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No status history entries recorded yet.
                    </Typography>
                  ) : (
                    <TableContainer component={Paper} variant="outlined">
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Date</TableCell>
                            <TableCell>Previous Status</TableCell>
                            <TableCell>Status</TableCell>
                            <TableCell>Updated By</TableCell>
                            <TableCell>Notes</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {statusHistory.map((entry) => (
                            <TableRow key={entry.id}>
                              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                                {formatDateTime(entry.updatedAt)}
                              </TableCell>
                              <TableCell>
                                {entry.previousStatus ? formatTrackingStatus(entry.previousStatus) : '—'}
                              </TableCell>
                              <TableCell>
                                <StatusBadge
                                  status={entry.newStatus}
                                  label={formatTrackingStatus(entry.newStatus)}
                                />
                              </TableCell>
                              <TableCell>{entry.updatedBy}</TableCell>
                              <TableCell>{entry.notes || '—'}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button variant="contained" onClick={() => setSelectedApp(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Update Status Dialog */}
      <Dialog open={Boolean(updateTarget)} onClose={() => setUpdateTarget(null)} maxWidth="sm" fullWidth>
        {updateTarget && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  Update Tracking Status
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {updateTarget.jobTitle} — {updateTarget.companyName}
                </Typography>
              </Box>
              <IconButton onClick={() => setUpdateTarget(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Alert severity="info">
                  Changing the tracking status preserves full history and never triggers another job
                  application.
                </Alert>
                {updateError && <Alert severity="error">{updateError}</Alert>}
                <Typography variant="body2" color="text.secondary">
                  Current status:{' '}
                  <strong>{formatTrackingStatus(updateTarget.trackingStatus)}</strong>
                </Typography>
                <TextField
                  select
                  label="New Tracking Status"
                  fullWidth
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  {TRACKING_STATUS_OPTIONS.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Notes (optional)"
                  placeholder="e.g. Recruiter called to schedule technical round on Monday"
                  multiline
                  rows={3}
                  fullWidth
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button variant="outlined" onClick={() => setUpdateTarget(null)}>
                Cancel
              </Button>
              <Button variant="contained" disabled={updating} onClick={handleUpdateStatus}>
                {updating ? 'Saving...' : 'Save Status Update'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  );
}

export default AppliedJobsPage;
