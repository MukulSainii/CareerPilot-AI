import React from 'react';
import { Box, alpha, useTheme } from '@mui/material';

const STATUS_META = {
  APPLIED: { label: 'Applied', tone: 'primary' },
  APPROVED: { label: 'Approved', tone: 'success' },
  PENDING_APPROVAL: { label: 'Pending Approval', tone: 'warning' },
  PENDING: { label: 'Pending', tone: 'warning' },
  REJECTED: { label: 'Rejected', tone: 'error' },
  FAILED: { label: 'Failed', tone: 'error' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  APPLICATION_VIEWED: { label: 'Viewed', tone: 'info' },
  SHORTLISTED: { label: 'Shortlisted', tone: 'secondary' },
  INTERVIEW_SCHEDULED: { label: 'Interview', tone: 'warning' },
  INTERVIEW_IN_PROGRESS: { label: 'Interviewing', tone: 'warning' },
  INTERVIEW_COMPLETED: { label: 'Interview Done', tone: 'info' },
  OFFER_RECEIVED: { label: 'Selected / Offer', tone: 'success' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'default' },
  NO_RESPONSE: { label: 'No Response', tone: 'default' },
  UP: { label: 'Operational', tone: 'success' },
  DOWN: { label: 'Offline', tone: 'error' },
  DIRECT_APPLY: { label: 'AI Apply', tone: 'primary' },
  RECRUITER_QUESTIONS: { label: 'AI + Questions', tone: 'info' },
  EXTERNAL_WEBSITE: { label: 'Company Website', tone: 'warning' },
  NAUKRI: { label: 'Naukri', tone: 'primary' },
  LINKEDIN: { label: 'LinkedIn', tone: 'info' },
  MANUAL_URL: { label: 'Manual URL', tone: 'info' },
  MANUAL_TEXT: { label: 'Manual Text', tone: 'default' },
};

function StatusBadge({ status, label, size = 'small' }) {
  const theme = useTheme();
  const key = String(status || '').toUpperCase();
  const meta = STATUS_META[key] || { label: label || status || 'Unknown', tone: 'default' };
  const displayLabel = label || meta.label;

  const toneColor =
    meta.tone === 'default'
      ? theme.palette.text.secondary
      : theme.palette[meta.tone]?.main || theme.palette.primary.main;

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.6,
        px: size === 'small' ? 1 : 1.25,
        py: size === 'small' ? 0.25 : 0.45,
        borderRadius: '8px',
        bgcolor: alpha(toneColor, theme.palette.mode === 'dark' ? 0.16 : 0.1),
        border: '1px solid',
        borderColor: alpha(toneColor, theme.palette.mode === 'dark' ? 0.35 : 0.22),
        color: toneColor,
        fontSize: size === 'small' ? '0.72rem' : '0.8rem',
        fontWeight: 600,
        lineHeight: 1.35,
        whiteSpace: 'nowrap',
      }}
    >
      <Box
        sx={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          bgcolor: toneColor,
          flexShrink: 0,
        }}
      />
      {displayLabel}
    </Box>
  );
}

export default StatusBadge;
