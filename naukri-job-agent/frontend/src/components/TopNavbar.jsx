import React, { useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Breadcrumbs,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  Menu,
  MenuItem,
  Popover,
  Stack,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import SearchIcon from '@mui/icons-material/Search';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ThemeToggle from './ThemeToggle';
import { useAppData } from '../contexts/AppDataContext';

const ROUTE_META = {
  '/': { title: 'Dashboard', section: 'Overview' },
  '/jobs': { title: 'Job Discovery', section: 'Workspace' },
  '/ai-match': { title: 'AI Match Analysis', section: 'Workspace' },
  '/applications': { title: 'Approval Queue', section: 'Workflow' },
  '/applied-jobs': { title: 'Applied Jobs', section: 'Workflow' },
  '/external-applications': { title: 'External Applications', section: 'Workflow' },
  '/resumes': { title: 'Resume Management', section: 'Intelligence' },
  '/analytics': { title: 'Application Analytics', section: 'Intelligence' },
  '/agent-activity': { title: 'AI Agent Activity', section: 'Intelligence' },
  '/preferences': { title: 'Preferences', section: 'System' },
  '/settings': { title: 'Settings', section: 'System' },
};

function getRouteMeta(pathname) {
  if (ROUTE_META[pathname]) return ROUTE_META[pathname];
  const match = Object.keys(ROUTE_META).find(
    (key) => key !== '/' && pathname.startsWith(key)
  );
  return match ? ROUTE_META[match] : { title: 'CareerPilot-AI', section: 'Overview' };
}

function getNotifIcon(severity) {
  if (severity === 'warning') return <WarningAmberOutlinedIcon fontSize="small" color="warning" />;
  if (severity === 'error') return <ErrorOutlineIcon fontSize="small" color="error" />;
  if (severity === 'success') return <CheckCircleOutlineIcon fontSize="small" color="success" />;
  return <InfoOutlinedIcon fontSize="small" color="info" />;
}

function TopNavbar({ onMobileMenuClick }) {
  const theme = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { userProfile, notifications, health } = useAppData();

  const [searchValue, setSearchValue] = useState('');
  const [notifAnchor, setNotifAnchor] = useState(null);
  const [profileAnchor, setProfileAnchor] = useState(null);

  const meta = getRouteMeta(location.pathname);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed) {
      navigate(`/jobs?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/jobs');
    }
  };

  const backendOnline = health?.status === 'UP';

  return (
    <AppBar
      position="sticky"
      color="transparent"
      elevation={0}
      sx={{
        bgcolor: alpha(theme.palette.background.paper, 0.88),
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid',
        borderColor: 'divider',
        zIndex: theme.zIndex.appBar,
      }}
    >
      <Toolbar sx={{ minHeight: '68px !important', px: { xs: 2, sm: 3 }, gap: 2 }}>
        {/* Mobile Drawer Toggle */}
        <IconButton
          onClick={onMobileMenuClick}
          aria-label="Open navigation menu"
          sx={{
            display: { xs: 'inline-flex', lg: 'none' },
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '10px',
          }}
        >
          <MenuIcon fontSize="small" />
        </IconButton>

        {/* Page Title & Breadcrumb */}
        <Box sx={{ minWidth: 0, flexShrink: 1 }}>
          <Breadcrumbs
            separator={<NavigateNextIcon sx={{ fontSize: 14 }} />}
            sx={{ display: { xs: 'none', sm: 'flex' }, '& .MuiBreadcrumbs-ol': { flexWrap: 'nowrap' } }}
          >
            <Typography variant="caption" color="text.secondary" noWrap>
              CareerPilot-AI
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {meta.section}
            </Typography>
          </Breadcrumbs>
          <Typography variant="h6" fontWeight={700} color="text.primary" noWrap sx={{ lineHeight: 1.2 }}>
            {meta.title}
          </Typography>
        </Box>

        <Box sx={{ flex: 1 }} />

        {/* Global Job Search */}
        <Box
          component="form"
          onSubmit={handleSearchSubmit}
          sx={{ display: { xs: 'none', md: 'block' }, width: '100%', maxWidth: 320 }}
        >
          <TextField
            size="small"
            fullWidth
            placeholder="Search jobs, skills, companies..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                  </InputAdornment>
                ),
                'aria-label': 'Global job search',
              },
            }}
          />
        </Box>

        {/* Right Controls */}
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
          {health && (
            <Tooltip
              title={
                backendOnline
                  ? `API Operational • ${health.databaseProduct || 'DB Connected'}`
                  : 'Backend status degraded'
              }
            >
              <Box
                sx={{
                  display: { xs: 'none', sm: 'inline-flex' },
                  alignItems: 'center',
                  gap: 0.75,
                  px: 1.25,
                  py: 0.6,
                  borderRadius: '10px',
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: alpha(
                    backendOnline ? theme.palette.success.main : theme.palette.warning.main,
                    0.08
                  ),
                }}
              >
                <Box
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    bgcolor: backendOnline ? 'success.main' : 'warning.main',
                  }}
                />
                <Typography
                  variant="caption"
                  fontWeight={600}
                  sx={{ color: backendOnline ? 'success.main' : 'warning.main', whiteSpace: 'nowrap' }}
                >
                  {backendOnline ? 'Online' : 'Degraded'}
                </Typography>
              </Box>
            </Tooltip>
          )}

          {/* Notifications */}
          <Tooltip title="Notifications">
            <IconButton
              onClick={(e) => setNotifAnchor(e.currentTarget)}
              aria-label="Notifications"
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: '10px',
                color: 'text.primary',
              }}
            >
              <Badge badgeContent={notifications.length} color="primary" max={9}>
                <NotificationsOutlinedIcon fontSize="small" />
              </Badge>
            </IconButton>
          </Tooltip>

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* User Profile Avatar */}
          <Tooltip title="Account menu">
            <IconButton
              onClick={(e) => setProfileAnchor(e.currentTarget)}
              aria-label="User profile menu"
              sx={{ p: 0.4, border: '1px solid', borderColor: 'divider', borderRadius: '10px' }}
            >
              <Avatar
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: '8px',
                  bgcolor: 'primary.main',
                  color: '#FFFFFF',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                }}
              >
                {userProfile.initials}
              </Avatar>
            </IconButton>
          </Tooltip>
        </Stack>
      </Toolbar>

      {/* Notification Popover */}
      <Popover
        open={Boolean(notifAnchor)}
        anchorEl={notifAnchor}
        onClose={() => setNotifAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              width: 340,
              mt: 1,
              borderRadius: '14px',
              border: '1px solid',
              borderColor: 'divider',
            },
          },
        }}
      >
        <Box sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography variant="subtitle2" fontWeight={700}>
            Notifications ({notifications.length})
          </Typography>
        </Box>
        {notifications.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              You&apos;re all caught up! No pending actions right now.
            </Typography>
          </Box>
        ) : (
          <Stack divider={<Divider />}>
            {notifications.map((notif) => (
              <Box
                key={notif.id}
                component={RouterLink}
                to={notif.link}
                onClick={() => setNotifAnchor(null)}
                sx={{
                  display: 'flex',
                  gap: 1.5,
                  px: 2,
                  py: 1.5,
                  textDecoration: 'none',
                  color: 'inherit',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Box sx={{ mt: 0.2 }}>{getNotifIcon(notif.severity)}</Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {notif.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {notif.subtitle}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Stack>
        )}
      </Popover>

      {/* Profile Dropdown */}
      <Menu
        anchorEl={profileAnchor}
        open={Boolean(profileAnchor)}
        onClose={() => setProfileAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              width: 230,
              mt: 1,
              borderRadius: '12px',
              border: '1px solid',
              borderColor: 'divider',
            },
          },
        }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography variant="subtitle2" fontWeight={700} noWrap>
            {userProfile.name}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            {userProfile.email}
          </Typography>
        </Box>
        <Divider />
        <MenuItem component={RouterLink} to="/resumes" onClick={() => setProfileAnchor(null)}>
          <ListItemIcon>
            <DescriptionOutlinedIcon fontSize="small" />
          </ListItemIcon>
          Resume Management
        </MenuItem>
        <MenuItem component={RouterLink} to="/preferences" onClick={() => setProfileAnchor(null)}>
          <ListItemIcon>
            <TuneOutlinedIcon fontSize="small" />
          </ListItemIcon>
          Preferences
        </MenuItem>
        <MenuItem component={RouterLink} to="/settings" onClick={() => setProfileAnchor(null)}>
          <ListItemIcon>
            <SettingsOutlinedIcon fontSize="small" />
          </ListItemIcon>
          Settings
        </MenuItem>
      </Menu>
    </AppBar>
  );
}

export default TopNavbar;
