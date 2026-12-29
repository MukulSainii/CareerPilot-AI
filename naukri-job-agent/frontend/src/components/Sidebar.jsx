import React from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import {
  Avatar,
  Box,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import { useAppData } from '../contexts/AppDataContext';

export const SIDEBAR_WIDTH = 264;
export const SIDEBAR_COLLAPSED_WIDTH = 76;

export const NAV_SECTIONS = [
  [
    { label: 'Dashboard', path: '/', icon: DashboardOutlinedIcon },
    { label: 'Job Discovery', path: '/jobs', icon: WorkOutlineOutlinedIcon },
    { label: 'AI Match Analysis', path: '/ai-match', icon: AutoAwesomeOutlinedIcon },
    { label: 'Approval Queue', path: '/applications', icon: FactCheckOutlinedIcon, badgeKey: 'pending' },
    { label: 'Applied Jobs', path: '/applied-jobs', icon: CheckCircleOutlineIcon },
    { label: 'External Applications', path: '/external-applications', icon: OpenInNewOutlinedIcon, badgeKey: 'external' },
  ],
  [
    { label: 'Resume Management', path: '/resumes', icon: DescriptionOutlinedIcon },
    { label: 'Application Analytics', path: '/analytics', icon: InsightsOutlinedIcon },
    { label: 'AI Agent Activity', path: '/agent-activity', icon: TimelineOutlinedIcon },
  ],
  [
    { label: 'Preferences', path: '/preferences', icon: TuneOutlinedIcon },
    { label: 'Settings', path: '/settings', icon: SettingsOutlinedIcon },
  ],
];

function isPathActive(currentPath, targetPath) {
  if (targetPath === '/') return currentPath === '/';
  return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
}

function SidebarContent({ collapsed, onToggleCollapse, onNavigate }) {
  const theme = useTheme();
  const location = useLocation();
  const { userProfile, pendingCount, externalPendingCount } = useAppData();

  const getBadgeCount = (badgeKey) => {
    if (badgeKey === 'pending') return pendingCount;
    if (badgeKey === 'external') return externalPendingCount;
    return 0;
  };

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: theme.palette.custom?.sidebar || 'background.paper',
        borderRight: '1px solid',
        borderColor: 'divider',
      }}
    >
      {/* Brand Header */}
      <Box
        sx={{
          height: 68,
          px: collapsed ? 1.5 : 2.25,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          borderBottom: '1px solid',
          borderColor: 'divider',
          flexShrink: 0,
        }}
      >
        <Stack
          direction="row"
          spacing={1.25}
          component={RouterLink}
          to="/"
          onClick={onNavigate}
          sx={{
            alignItems: 'center',
            textDecoration: 'none',
            color: 'inherit',
            minWidth: 0,
          }}
        >
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: '10px',
              bgcolor: 'primary.main',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, 0.35)}`,
            }}
          >
            <FlightTakeoffIcon sx={{ fontSize: 20 }} />
          </Box>
          {!collapsed && (
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="subtitle1"
                fontWeight={800}
                noWrap
                sx={{ letterSpacing: '-0.02em', lineHeight: 1.15 }}
              >
                CareerPilot-AI
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.68rem' }}>
                Job Application Agent
              </Typography>
            </Box>
          )}
        </Stack>

        {!collapsed && onToggleCollapse && (
          <Tooltip title="Collapse sidebar">
            <IconButton
              size="small"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
            >
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* Navigation Sections */}
      <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', py: 1.5, px: 1.25 }}>
        {NAV_SECTIONS.map((section, sectionIdx) => (
          <React.Fragment key={sectionIdx}>
            {sectionIdx > 0 && <Divider sx={{ my: 1.5, mx: 1 }} />}
            <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 0.4 }}>
              {section.map((item) => {
                const Icon = item.icon;
                const active = isPathActive(location.pathname, item.path);
                const badgeCount = getBadgeCount(item.badgeKey);

                const buttonNode = (
                  <ListItemButton
                    key={item.path}
                    component={RouterLink}
                    to={item.path}
                    onClick={onNavigate}
                    selected={active}
                    sx={{
                      borderRadius: '10px',
                      minHeight: 42,
                      px: collapsed ? 1 : 1.5,
                      justifyContent: collapsed ? 'center' : 'flex-start',
                      position: 'relative',
                      color: active ? 'primary.main' : 'text.secondary',
                      bgcolor: active ? alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.09) : 'transparent',
                      '&.Mui-selected': {
                        bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.09),
                        '&:hover': {
                          bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.22 : 0.13),
                        },
                      },
                      '&:hover': {
                        bgcolor: theme.palette.action.hover,
                        color: active ? 'primary.main' : 'text.primary',
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: collapsed ? 0 : 34,
                        color: active ? 'primary.main' : 'inherit',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon sx={{ fontSize: 20 }} />
                    </ListItemIcon>
                    {!collapsed && (
                      <>
                        <ListItemText
                          primary={item.label}
                          slotProps={{
                            primary: {
                              noWrap: true,
                              fontSize: '0.85rem',
                              fontWeight: active ? 600 : 500,
                            },
                          }}
                        />
                        {badgeCount > 0 && (
                          <Chip
                            label={badgeCount > 99 ? '99+' : badgeCount}
                            size="small"
                            color={item.badgeKey === 'pending' ? 'warning' : 'info'}
                            sx={{
                              height: 20,
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              ml: 0.75,
                              '& .MuiChip-label': { px: 0.8 },
                            }}
                          />
                        )}
                      </>
                    )}
                    {collapsed && badgeCount > 0 && (
                      <Box
                        sx={{
                          position: 'absolute',
                          top: 8,
                          right: 10,
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: item.badgeKey === 'pending' ? 'warning.main' : 'info.main',
                        }}
                      />
                    )}
                  </ListItemButton>
                );

                return collapsed ? (
                  <Tooltip key={item.path} title={item.label} placement="right" arrow>
                    <span>{buttonNode}</span>
                  </Tooltip>
                ) : (
                  buttonNode
                );
              })}
            </List>
          </React.Fragment>
        ))}
      </Box>

      {/* Expand Toggle when Collapsed */}
      {collapsed && onToggleCollapse && (
        <Box sx={{ display: 'flex', justifyContent: 'center', pb: 1 }}>
          <Tooltip title="Expand sidebar" placement="right">
            <IconButton size="small" onClick={onToggleCollapse} aria-label="Expand sidebar">
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}

      {/* User Profile Footer */}
      <Divider />
      <Box
        component={RouterLink}
        to="/settings"
        onClick={onNavigate}
        sx={{
          p: collapsed ? 1.25 : 1.75,
          textDecoration: 'none',
          color: 'inherit',
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'flex-start',
          gap: 1.25,
          transition: 'background-color 0.15s ease',
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        <Avatar
          sx={{
            width: 36,
            height: 36,
            bgcolor: alpha(theme.palette.primary.main, 0.16),
            color: 'primary.main',
            fontSize: '0.82rem',
            fontWeight: 700,
            flexShrink: 0,
          }}
        >
          {userProfile.initials}
        </Avatar>
        {!collapsed && (
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" fontWeight={600} noWrap>
              {userProfile.name}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {userProfile.email}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}

function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onMobileClose }) {
  const width = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH;

  return (
    <Box component="nav" sx={{ width: { lg: width }, flexShrink: { lg: 0 }, transition: 'width 0.2s ease' }}>
      {/* Mobile / Tablet Drawer */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onMobileClose}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', lg: 'none' },
          '& .MuiDrawer-paper': {
            width: SIDEBAR_WIDTH,
            border: 'none',
            backgroundImage: 'none',
          },
        }}
      >
        <SidebarContent collapsed={false} onNavigate={onMobileClose} />
      </Drawer>

      {/* Desktop Permanent Sidebar */}
      <Drawer
        variant="permanent"
        open
        sx={{
          display: { xs: 'none', lg: 'block' },
          '& .MuiDrawer-paper': {
            width,
            overflowX: 'hidden',
            border: 'none',
            backgroundImage: 'none',
            transition: 'width 0.2s ease',
          },
        }}
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={onToggleCollapse} />
      </Drawer>
    </Box>
  );
}

export default Sidebar;
