import React, { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  FormControlLabel,
  Grid,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import ApiOutlinedIcon from '@mui/icons-material/ApiOutlined';
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import { useThemeMode } from '../contexts/ThemeContext';
import { useAppData } from '../contexts/AppDataContext';
import StatusBadge from '../components/StatusBadge';

const NOTIF_PREFS_KEY = 'careerpilot-notification-prefs';

function loadNotifPrefs() {
  try {
    const raw = window.localStorage.getItem(NOTIF_PREFS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return {
    pendingApprovals: true,
    submissionUpdates: true,
    failedAgentTasks: true,
    interviewReminders: true,
  };
}

function SettingsPage() {
  const { mode, setMode } = useThemeMode();
  const { health, userProfile, refreshShellData } = useAppData();

  const [refreshing, setRefreshing] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState(loadNotifPrefs);
  const [savedToast, setSavedToast] = useState(null);

  const handleToggleNotif = (key) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    setSavedToast('Notification preference updated.');
  };

  const handleRefreshHealth = async () => {
    setRefreshing(true);
    try {
      await refreshShellData();
      setSavedToast('System connectivity status refreshed.');
    } finally {
      setRefreshing(false);
    }
  };

  const backendUp = health?.status === 'UP';
  const dbUp = health?.databaseStatus === 'UP';

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" fontWeight={700}>
          Settings
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Configure appearance, notifications, AI agent safeguards, and inspect backend system health.
        </Typography>
      </Box>

      {savedToast && (
        <Alert severity="success" onClose={() => setSavedToast(null)}>
          {savedToast}
        </Alert>
      )}

      <Grid container spacing={2.5}>
        {/* Theme Preferences */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                {mode === 'dark' ? (
                  <DarkModeOutlinedIcon color="primary" fontSize="small" />
                ) : (
                  <LightModeOutlinedIcon color="primary" fontSize="small" />
                )}
                <Typography variant="h6" fontWeight={700}>
                  Theme Preferences
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Choose your preferred workspace appearance. Selection is saved automatically in your
                browser and persists across refreshes.
              </Typography>
              <ToggleButtonGroup
                exclusive
                value={mode}
                onChange={(_, val) => val && setMode(val)}
                fullWidth
              >
                <ToggleButton value="light" aria-label="Light Mode">
                  <LightModeOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
                  Light Mode
                </ToggleButton>
                <ToggleButton value="dark" aria-label="Dark Mode">
                  <DarkModeOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
                  Dark Mode
                </ToggleButton>
              </ToggleButtonGroup>
            </CardContent>
          </Card>
        </Grid>

        {/* Account Summary */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                <PersonOutlineIcon color="primary" fontSize="small" />
                <Typography variant="h6" fontWeight={700}>
                  Account Profile
                </Typography>
              </Stack>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 2 }}>
                <Avatar
                  sx={{
                    width: 48,
                    height: 48,
                    bgcolor: 'primary.main',
                    color: '#fff',
                    fontWeight: 700,
                  }}
                >
                  {userProfile.initials}
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" fontWeight={700}>
                    {userProfile.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {userProfile.email}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="outlined" component={RouterLink} to="/resumes">
                  Manage Resumes
                </Button>
                <Button size="small" variant="outlined" component={RouterLink} to="/preferences">
                  Edit Job Preferences
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Approval Preferences */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                <VerifiedUserOutlinedIcon color="primary" fontSize="small" />
                <Typography variant="h6" fontWeight={700}>
                  AI Agent & Approval Safeguards
                </Typography>
              </Stack>
              <Alert severity="info" sx={{ mb: 2 }}>
                <strong>Human-in-the-Loop Guarantee:</strong> The backend always enforces explicit
                human approval before submitting any job application. Preparing a draft never
                approves or submits it automatically.
              </Alert>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Configure your match score threshold, target roles, and auto-fill profile fields in
                Preferences.
              </Typography>
              <Button variant="outlined" size="small" component={RouterLink} to="/preferences">
                Open Preferences
              </Button>
            </CardContent>
          </Card>
        </Grid>

        {/* Notification Preferences */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
                <NotificationsOutlinedIcon color="primary" fontSize="small" />
                <Typography variant="h6" fontWeight={700}>
                  Notification Preferences
                </Typography>
              </Stack>
              <Stack spacing={0.5}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(notifPrefs.pendingApprovals)}
                      onChange={() => handleToggleNotif('pendingApprovals')}
                    />
                  }
                  label="Pending approval alerts"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(notifPrefs.submissionUpdates)}
                      onChange={() => handleToggleNotif('submissionUpdates')}
                    />
                  }
                  label="Application submission confirmations"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(notifPrefs.failedAgentTasks)}
                      onChange={() => handleToggleNotif('failedAgentTasks')}
                    />
                  }
                  label="Failed agent task warnings"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(notifPrefs.interviewReminders)}
                      onChange={() => handleToggleNotif('interviewReminders')}
                    />
                  }
                  label="Interview status reminders"
                />
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* System Connectivity */}
        <Grid size={{ xs: 12 }}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Stack
                direction="row"
                sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}
              >
                <Typography variant="h6" fontWeight={700}>
                  Backend & Database Connectivity
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<RefreshIcon />}
                  disabled={refreshing}
                  onClick={handleRefreshHealth}
                >
                  {refreshing ? 'Checking...' : 'Check Status'}
                </Button>
              </Stack>
              <Divider sx={{ mb: 2 }} />
              {!health ? (
                <Alert severity="warning">
                  Backend health status is currently unavailable. Verify the Spring Boot server is
                  running on port 8080.
                </Alert>
              ) : (
                <Grid container spacing={2.5}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Stack spacing={1.25}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <ApiOutlinedIcon fontSize="small" color="primary" />
                        <Typography variant="subtitle2" fontWeight={700}>
                          API Server
                        </Typography>
                      </Stack>
                      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Status</Typography>
                        <StatusBadge status={backendUp ? 'UP' : 'DOWN'} label={health.status} />
                      </Stack>
                      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Service</Typography>
                        <Typography variant="body2" fontWeight={600}>{health.service}</Typography>
                      </Stack>
                      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Version</Typography>
                        <Typography variant="body2" fontWeight={600}>{health.version}</Typography>
                      </Stack>
                    </Stack>
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Stack spacing={1.25}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <StorageOutlinedIcon fontSize="small" color="secondary" />
                        <Typography variant="subtitle2" fontWeight={700}>
                          Database
                        </Typography>
                      </Stack>
                      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Connection</Typography>
                        <StatusBadge status={dbUp ? 'UP' : 'DOWN'} label={health.databaseStatus} />
                      </Stack>
                      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Engine</Typography>
                        <Typography variant="body2" fontWeight={600}>{health.databaseProduct}</Typography>
                      </Stack>
                      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                        <Typography variant="body2" color="text.secondary">Checked At</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {new Date(health.timestamp).toLocaleString()}
                        </Typography>
                      </Stack>
                    </Stack>
                  </Grid>
                </Grid>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
}

export default SettingsPage;
