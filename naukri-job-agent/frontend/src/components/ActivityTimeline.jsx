import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Stack, Typography, alpha, useTheme } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import AssignmentTurnedInOutlinedIcon from '@mui/icons-material/AssignmentTurnedInOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import EmptyState from './EmptyState';
import StatusBadge from './StatusBadge';
import { formatRelativeTime } from '../utils/applicationFormatters';

function getEventVisual(type, theme) {
  switch (type) {
    case 'JOB_DISCOVERED':
      return { icon: <SearchIcon sx={{ fontSize: 16 }} />, color: theme.palette.secondary.main };
    case 'RESUME_ANALYZED':
      return { icon: <DescriptionOutlinedIcon sx={{ fontSize: 16 }} />, color: theme.palette.primary.main };
    case 'MATCH_GENERATED':
      return { icon: <AutoAwesomeOutlinedIcon sx={{ fontSize: 16 }} />, color: theme.palette.primary.main };
    case 'APPLICATION_PREPARED':
      return { icon: <AssignmentTurnedInOutlinedIcon sx={{ fontSize: 16 }} />, color: theme.palette.warning.main };
    case 'APPLICATION_APPROVED':
      return { icon: <CheckCircleOutlineIcon sx={{ fontSize: 16 }} />, color: theme.palette.success.main };
    case 'APPLICATION_SUBMITTED':
      return { icon: <RocketLaunchOutlinedIcon sx={{ fontSize: 16 }} />, color: theme.palette.success.main };
    case 'APPLICATION_REJECTED':
    case 'APPLICATION_FAILED':
      return { icon: <ErrorOutlineIcon sx={{ fontSize: 16 }} />, color: theme.palette.error.main };
    default:
      return { icon: <AssignmentTurnedInOutlinedIcon sx={{ fontSize: 16 }} />, color: theme.palette.text.secondary };
  }
}

function ActivityTimeline({ events = [], limit, showStatusBadge = false, compact = false }) {
  const theme = useTheme();
  const visibleEvents = limit ? events.slice(0, limit) : events;

  if (!visibleEvents.length) {
    return (
      <EmptyState
        compact
        title="No agent activity recorded yet"
        description="As you discover jobs, analyze matches, upload resumes, or prepare applications, real-time agent events will appear here."
      />
    );
  }

  return (
    <Stack spacing={0}>
      {visibleEvents.map((event, idx) => {
        const { icon, color } = getEventVisual(event.type, theme);
        const isLast = idx === visibleEvents.length - 1;

        return (
          <Stack
            key={event.id}
            direction="row"
            spacing={1.75}
            component={event.link ? RouterLink : 'div'}
            to={event.link || undefined}
            sx={{
              textDecoration: 'none',
              color: 'inherit',
              py: compact ? 1.1 : 1.5,
              px: 1,
              borderRadius: '10px',
              position: 'relative',
              transition: 'background-color 0.15s ease',
              '&:hover': event.link ? { bgcolor: 'action.hover' } : undefined,
            }}
          >
            <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: '10px',
                  bgcolor: alpha(color, theme.palette.mode === 'dark' ? 0.18 : 0.12),
                  color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  zIndex: 1,
                }}
              >
                {icon}
              </Box>
              {!isLast && (
                <Box
                  sx={{
                    width: 2,
                    flexGrow: 1,
                    mt: 0.75,
                    minHeight: 16,
                    bgcolor: 'divider',
                  }}
                />
              )}
            </Box>

            <Box sx={{ flex: 1, minWidth: 0, pt: 0.1 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={0.5}
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
              >
                <Typography
                  variant="body2"
                  fontWeight={600}
                  noWrap
                  sx={{ maxWidth: '100%' }}
                >
                  {event.title}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
                  {showStatusBadge && event.status && <StatusBadge status={event.status} />}
                  <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                    {formatRelativeTime(event.timestamp)}
                  </Typography>
                </Stack>
              </Stack>
              {event.description && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    display: '-webkit-box',
                    WebkitLineClamp: compact ? 1 : 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    mt: 0.25,
                  }}
                >
                  {event.description}
                </Typography>
              )}
            </Box>
          </Stack>
        );
      })}
    </Stack>
  );
}

export default ActivityTimeline;
