import React from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

function ConfirmationDialog({
  open,
  title,
  message,
  alertText,
  alertSeverity = 'info',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmColor = 'primary',
  confirmIcon,
  loading = false,
  onConfirm,
  onClose,
  children,
}) {
  return (
    <Dialog open={open} onClose={() => !loading && onClose?.()} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6" component="span" fontWeight={600}>
          {title}
        </Typography>
        <IconButton
          onClick={onClose}
          disabled={loading}
          aria-label="Close confirmation dialog"
          size="small"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.75}>
          {message && (
            <Typography variant="body2" color="text.primary">
              {message}
            </Typography>
          )}
          {alertText && <Alert severity={alertSeverity}>{alertText}</Alert>}
          {children}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.75 }}>
        <Button onClick={onClose} disabled={loading} variant="outlined">
          {cancelLabel}
        </Button>
        <Button
          variant="contained"
          color={confirmColor}
          disabled={loading}
          onClick={onConfirm}
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : confirmIcon}
        >
          {loading ? 'Processing...' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ConfirmationDialog;
