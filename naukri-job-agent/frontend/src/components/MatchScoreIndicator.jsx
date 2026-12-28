import React from 'react';
import { Box, LinearProgress, Typography, alpha, useTheme } from '@mui/material';

export function getMatchTone(theme, score) {
  if (score == null) return theme.palette.text.secondary;
  if (score >= 80) return theme.palette.success.main;
  if (score >= 70) return theme.palette.primary.main;
  if (score >= 55) return theme.palette.warning.main;
  return theme.palette.error.main;
}

function MatchScoreIndicator({ score, variant = 'pill', label, onClick, size = 'small' }) {
  const theme = useTheme();

  if (score == null) {
    return (
      <Typography variant="caption" color="text.secondary">
        Not analyzed
      </Typography>
    );
  }

  const clamped = Math.max(0, Math.min(100, Math.round(Number(score))));
  const color = getMatchTone(theme, clamped);

  if (variant === 'bar') {
    return (
      <Box
        onClick={onClick}
        sx={{
          minWidth: 110,
          cursor: onClick ? 'pointer' : 'default',
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
          <Typography variant="caption" fontWeight={700} sx={{ color }}>
            {clamped}% Match
          </Typography>
          {label && (
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
              {label}
            </Typography>
          )}
        </Box>
        <LinearProgress
          variant="determinate"
          value={clamped}
          sx={{
            height: 6,
            borderRadius: 999,
            bgcolor: alpha(color, 0.14),
            '& .MuiLinearProgress-bar': {
              borderRadius: 999,
              bgcolor: color,
            },
          }}
        />
      </Box>
    );
  }

  return (
    <Box
      component={onClick ? 'button' : 'span'}
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: size === 'small' ? 1 : 1.5,
        py: size === 'small' ? 0.35 : 0.6,
        borderRadius: '999px',
        border: '1px solid',
        borderColor: alpha(color, 0.35),
        bgcolor: alpha(color, 0.1),
        color,
        fontFamily: 'inherit',
        fontSize: size === 'small' ? '0.75rem' : '0.85rem',
        fontWeight: 700,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.15s ease',
        '&:hover': onClick
          ? {
              bgcolor: alpha(color, 0.18),
              borderColor: color,
            }
          : undefined,
      }}
    >
      <Box
        sx={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          bgcolor: color,
          flexShrink: 0,
        }}
      />
      <span>{clamped}%{label ? ` • ${label}` : ''}</span>
    </Box>
  );
}

export default MatchScoreIndicator;
