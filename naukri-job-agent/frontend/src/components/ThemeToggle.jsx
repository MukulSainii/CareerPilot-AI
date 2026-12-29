import React from 'react';
import { IconButton, Tooltip } from '@mui/material';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import { useThemeMode } from '../contexts/ThemeContext';

function ThemeToggle({ size = 'medium' }) {
  const { mode, toggleTheme } = useThemeMode();
  const isDark = mode === 'dark';

  return (
    <Tooltip title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
      <IconButton
        onClick={toggleTheme}
        size={size}
        aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: '10px',
          color: 'text.primary',
          '&:hover': {
            bgcolor: 'action.hover',
            borderColor: 'primary.main',
          },
        }}
      >
        {isDark ? (
          <LightModeOutlinedIcon fontSize="small" sx={{ color: 'warning.main' }} />
        ) : (
          <DarkModeOutlinedIcon fontSize="small" />
        )}
      </IconButton>
    </Tooltip>
  );
}

export default ThemeToggle;
