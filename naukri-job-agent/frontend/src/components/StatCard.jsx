import React from 'react';
import { Box, Card, CardContent, Skeleton, Stack, Typography, alpha, useTheme } from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';

function StatCard({
  title,
  value,
  icon,
  tone = 'primary',
  deltaPercent = null,
  subtitle,
  loading = false,
  onClick,
}) {
  const theme = useTheme();
  const accent = theme.palette[tone]?.main || theme.palette.primary.main;

  const hasDelta = deltaPercent !== null && deltaPercent !== undefined;
  const isPositive = hasDelta && deltaPercent > 0;
  const isNegative = hasDelta && deltaPercent < 0;
  const deltaColor = isPositive
    ? theme.palette.success.main
    : isNegative
      ? theme.palette.error.main
      : theme.palette.text.secondary;

  return (
    <Card
      onClick={onClick}
      sx={{
        height: '100%',
        cursor: onClick ? 'pointer' : 'default',
        position: 'relative',
        overflow: 'hidden',
        '&:hover': {
          borderColor: alpha(accent, 0.55),
          transform: 'translateY(-2px)',
          boxShadow:
            theme.palette.mode === 'dark'
              ? '0 8px 24px rgba(0, 0, 0, 0.45)'
              : '0 8px 24px rgba(99, 91, 255, 0.08)',
        },
      }}
    >
      <CardContent sx={{ p: 2.5 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Typography variant="body2" fontWeight={500} color="text.secondary">
            {title}
          </Typography>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '11px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: alpha(accent, theme.palette.mode === 'dark' ? 0.18 : 0.1),
              color: accent,
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
        </Stack>

        {loading ? (
          <>
            <Skeleton variant="text" width="45%" height={40} />
            <Skeleton variant="text" width="70%" height={20} />
          </>
        ) : (
          <>
            <Typography variant="h4" fontWeight={700} color="text.primary" sx={{ mb: 1 }}>
              {value}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              {hasDelta ? (
                <Box
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.4,
                    px: 0.75,
                    py: 0.2,
                    borderRadius: '6px',
                    bgcolor: alpha(deltaColor, 0.12),
                    color: deltaColor,
                    fontSize: '0.73rem',
                    fontWeight: 600,
                  }}
                >
                  {isPositive ? (
                    <TrendingUpIcon sx={{ fontSize: 14 }} />
                  ) : isNegative ? (
                    <TrendingDownIcon sx={{ fontSize: 14 }} />
                  ) : (
                    <TrendingFlatIcon sx={{ fontSize: 14 }} />
                  )}
                  {isPositive ? `+${deltaPercent}%` : `${deltaPercent}%`}
                </Box>
              ) : null}
              {subtitle && (
                <Typography variant="caption" color="text.secondary">
                  {subtitle}
                </Typography>
              )}
            </Stack>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default StatCard;
