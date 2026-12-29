import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  confirmManualSubmission,
  fetchApplications,
} from '../services/applicationService';
import { useAppData } from '../contexts/AppDataContext';
import StatusBadge from '../components/StatusBadge';
import MatchScoreIndicator from '../components/MatchScoreIndicator';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import {
  formatDateTime,
  formatTrackingStatus,
  getCompanyAccentColor,
  getCompanyInitials,
} from '../utils/applicationFormatters';

function ExternalApplicationsPage() {
  const navigate = useNavigate();
  const { refreshShellData } = useAppData();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);
  const [search, setSearch] = useState('');

  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmedCheck, setConfirmedCheck] = useState(false);
  const [submissionRef, setSubmissionRef] = useState('');
  const [careerUrl, setCareerUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmError, setConfirmError] = useState(null);

  const loadExternal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchApplications();
      const list = Array.isArray(data) ? data : [];
      setApplications(list.filter((app) => app.applicationType === 'EXTERNAL_WEBSITE'));
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load external applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExternal();
  }, [loadExternal]);

  const filtered = applications.filter((app) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (app.jobTitle || '').toLowerCase().includes(q) ||
      (app.companyName || '').toLowerCase().includes(q)
    );
  });

  const pendingList = filtered.filter((a) => a.applicationStatus !== 'APPLIED');
  const submittedList = filtered.filter((a) => a.applicationStatus === 'APPLIED');

  const openConfirmDialog = (app) => {
    setConfirmTarget(app);
    setConfirmedCheck(false);
    setSubmissionRef('');
    setCareerUrl(app.companyCareerUrl || app.jobUrl || '');
    setNotes('');
    setConfirmError(null);
  };

  const handleConfirm = async () => {
    if (!confirmTarget || !confirmedCheck) {
      setConfirmError('Please confirm that you personally submitted this application on the company website.');
      return;
    }
    setSubmitting(true);
    setConfirmError(null);
    try {
      const updated = await confirmManualSubmission(confirmTarget.id, {
        confirmed: true,
        submissionReference: submissionRef.trim() || undefined,
        companyCareerUrl: careerUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setConfirmTarget(null);
      setInfoMessage(`Confirmed manual submission for "${updated.jobTitle}".`);
      await loadExternal();
      refreshShellData();
    } catch (err) {
      setConfirmError(err.response?.data?.message || err.message || 'Could not confirm submission.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderTable = (rows, showConfirmAction) => (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Company</TableCell>
            <TableCell>Job Title</TableCell>
            <TableCell>Match</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Updated / Applied</TableCell>
            <TableCell>External Portal</TableCell>
            {showConfirmAction && <TableCell align="right">Action</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((app) => {
            const url = app.companyCareerUrl || app.jobUrl;
            return (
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
                    <Typography variant="body2" fontWeight={600}>
                      {app.companyName}
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" fontWeight={600}>
                    {app.jobTitle}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {app.location || 'Location not specified'}
                  </Typography>
                </TableCell>
                <TableCell>
                  <MatchScoreIndicator score={app.matchScore} />
                </TableCell>
                <TableCell>
                  <StatusBadge
                    status={
                      app.applicationStatus === 'APPLIED'
                        ? app.trackingStatus || 'APPLIED'
                        : app.applicationStatus
                    }
                    label={
                      app.applicationStatus === 'APPLIED'
                        ? formatTrackingStatus(app.trackingStatus)
                        : app.applicationStatus
                    }
                  />
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  {formatDateTime(app.appliedAt || app.updatedAt || app.createdAt)}
                </TableCell>
                <TableCell>
                  {url ? (
                    <Button
                      size="small"
                      variant="outlined"
                      color="warning"
                      component="a"
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      endIcon={<OpenInNewIcon fontSize="small" />}
                    >
                      Open Portal
                    </Button>
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      No URL provided
                    </Typography>
                  )}
                </TableCell>
                {showConfirmAction && (
                  <TableCell align="right">
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      startIcon={<CheckCircleOutlineIcon />}
                      onClick={() => openConfirmDialog(app)}
                    >
                      Confirm Applied
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );

  return (
    <Stack spacing={3}>
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 2 }}
          >
            <Box>
              <Typography variant="h5" fontWeight={700}>
                External Applications
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Jobs requiring direct application on company websites. Kept strictly separate from
                the AI Apply workflow and never auto-marked as submitted.
              </Typography>
            </Box>
            <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadExternal}>
              Refresh
            </Button>
          </Stack>

          <Alert severity="warning" sx={{ mb: 2 }}>
            <strong>Manual Verification Policy:</strong> External career portal applications are
            submitted directly by you. Opening a portal URL does not mark an application as applied.
          </Alert>

          <TextField
            size="small"
            placeholder="Search external applications by company or job title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ maxWidth: 420 }}
            fullWidth
          />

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

      {/* Pending External Applications */}
      <Card>
        <Box sx={{ px: 2.5, py: 2 }}>
          <Typography variant="h6" fontWeight={700}>
            Pending External Submissions ({pendingList.length})
          </Typography>
        </Box>
        <Divider />
        {loading ? (
          <LoadingState variant="table" rows={4} />
        ) : pendingList.length === 0 ? (
          <EmptyState
            compact
            icon={<OpenInNewIcon />}
            title="No pending external applications"
            description="When a prepared application is routed to External Website in the Approval Queue, it appears here."
            actionLabel="Open Approval Queue"
            onAction={() => navigate('/applications')}
          />
        ) : (
          renderTable(pendingList, true)
        )}
      </Card>

      {/* Completed Manual External Submissions */}
      {submittedList.length > 0 && (
        <Card>
          <Box sx={{ px: 2.5, py: 2 }}>
            <Typography variant="h6" fontWeight={700}>
              Manually Confirmed External Applications ({submittedList.length})
            </Typography>
          </Box>
          <Divider />
          {renderTable(submittedList, false)}
        </Card>
      )}

      {/* Confirmation Dialog */}
      <Dialog open={Boolean(confirmTarget)} onClose={() => setConfirmTarget(null)} maxWidth="sm" fullWidth>
        {confirmTarget && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  Confirm External Submission
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {confirmTarget.jobTitle} — {confirmTarget.companyName}
                </Typography>
              </Box>
              <IconButton onClick={() => setConfirmTarget(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Alert severity="info">
                  Confirm only after completing and submitting the application on the external
                  company career portal.
                </Alert>
                {confirmError && <Alert severity="error">{confirmError}</Alert>}
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={confirmedCheck}
                      onChange={(e) => setConfirmedCheck(e.target.checked)}
                    />
                  }
                  label="I confirm that I personally submitted this application on the external company website."
                />
                <TextField
                  label="Confirmation Reference ID (optional)"
                  size="small"
                  fullWidth
                  value={submissionRef}
                  onChange={(e) => setSubmissionRef(e.target.value)}
                />
                <TextField
                  label="Company Career Page URL (optional)"
                  size="small"
                  fullWidth
                  value={careerUrl}
                  onChange={(e) => setCareerUrl(e.target.value)}
                />
                <TextField
                  label="Notes (optional)"
                  size="small"
                  multiline
                  rows={2}
                  fullWidth
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button variant="outlined" onClick={() => setConfirmTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="contained"
                color="success"
                disabled={submitting || !confirmedCheck}
                onClick={handleConfirm}
              >
                {submitting ? 'Confirming...' : 'Confirm & Record Submission'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  );
}

export default ExternalApplicationsPage;
