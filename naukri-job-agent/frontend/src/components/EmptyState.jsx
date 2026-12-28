import React from 'react';
import { Box, Button, Stack, Typography, alpha, useTheme } from '@mui/material';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';

function EmptyState({
  icon,
  title = 'No records found',
  description = 'Once data is available, it will appear here automatically.',
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
}) {
  const theme = useTheme();

  return (
    <Box
      sx={{
        py: compact ? 4 : 6,
        px: 3,
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Box
        sx={{
          width: compact ? 44 : 56,
          height: compact ? 44 : 56,
          borderRadius: '14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: alpha(theme.palette.primary.main, 0.1),
          color: 'primary.main',
          mb: 1.5,
        }}
      >
        {icon || <InboxOutlinedIcon fontSize={compact ? 'small' : 'medium'} />}
      </Box>
      <Typography variant={compact ? 'subtitle2' : 'subtitle1'} fontWeight={600} gutterBottom>
        {title}
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ maxWidth: 420, mb: actionLabel || secondaryActionLabel ? 2.5 : 0 }}
      >
        {description}
      </Typography>
      {(actionLabel || secondaryActionLabel) && (
        <Stack direction="row" spacing={1.25} sx={{ flexWrap: 'wrap', justifyContent: 'center' }}>
          {actionLabel && (
            <Button variant="contained" size="small" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && (
            <Button variant="outlined" size="small" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </Stack>
      )}
    </Box>
  );
}

export default EmptyState;
