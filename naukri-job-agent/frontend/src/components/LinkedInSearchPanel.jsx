import React, { useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import BookmarkAddOutlinedIcon from '@mui/icons-material/BookmarkAddOutlined';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import PostAddIcon from '@mui/icons-material/PostAdd';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import SearchIcon from '@mui/icons-material/Search';

export const DEFAULT_LINKEDIN_QUERY =
  '("Java Developer" OR "Java Full Stack Developer" OR "Spring Boot Developer") AND (Hiring OR Opening OR Recruitment)';

export const LINKEDIN_LOCATION_OPTIONS = [
  'India',
  'Delhi NCR',
  'Bangalore',
  'Hyderabad',
  'Pune',
  'Mumbai',
  'Chennai',
  'Noida',
  'Gurgaon',
  'Remote',
];

export const EXPERIENCE_PRESETS = [
  { label: 'Any', min: '', max: '' },
  { label: '0–1 years', min: '0', max: '1' },
  { label: '1–2 years', min: '1', max: '2' },
  { label: '2–3 years', min: '2', max: '3' },
  { label: '3–5 years', min: '3', max: '5' },
  { label: '5–8 years', min: '5', max: '8' },
  { label: '8+ years', min: '8', max: '' },
];

export const LINKEDIN_CONTENT_TYPE_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'JOBS', label: 'Jobs' },
  { value: 'POSTS', label: 'Posts' },
  { value: 'GROUPS', label: 'Groups' },
];

const EMPTY_POST_IMPORT = {
  postUrl: '',
  content: '',
  contentType: '',
  postedDate: '',
  authorName: '',
  authorProfileUrl: '',
  authorDesignation: '',
  companyName: '',
  runAiAnalysis: true,
};

function LinkedInSearchPanel({
  queryState,
  onChangeQueryState,
  onContentTypeChange,
  onDatePostedChange,
  capabilities,
  configurations = [],
  searching = false,
  onSearch,
  onClear,
  onSaveConfig,
  onDeleteConfig,
  onApplyConfig,
  onImportPost,
}) {
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [configName, setConfigName] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [selectedConfigId, setSelectedConfigId] = useState('');

  const [importOpen, setImportOpen] = useState(false);
  const [importForm, setImportForm] = useState(EMPTY_POST_IMPORT);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState(null);

  const liveSearchAvailable = Boolean(capabilities?.liveSearchAvailable);
  const supportsCustomDate = Boolean(capabilities?.supportsCustomDateRange);
  const supportsPostedBy = Boolean(capabilities?.supportsPostedByFilter);

  const handlePresetChange = (label) => {
    const preset = EXPERIENCE_PRESETS.find((p) => p.label === label);
    if (!preset) return;
    onChangeQueryState((prev) => ({
      ...prev,
      experiencePreset: label,
      experienceMin: preset.min,
      experienceMax: preset.max,
    }));
  };

  const handleSelectSavedConfig = (id) => {
    setSelectedConfigId(id);
    if (!id) return;
    const cfg = configurations.find((c) => String(c.id) === String(id));
    if (cfg) {
      onApplyConfig?.(cfg);
    }
  };

  const handleSaveSubmit = async (e) => {
    e.preventDefault();
    if (!configName.trim()) return;
    setSavingConfig(true);
    try {
      await onSaveConfig?.(configName.trim());
      setConfigName('');
      setSaveDialogOpen(false);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    setImportError(null);
    setImporting(true);
    try {
      await onImportPost?.({
        postUrl: importForm.postUrl.trim() || null,
        content: importForm.content.trim(),
        postedDate: importForm.postedDate || null,
        authorName: importForm.authorName.trim() || null,
        authorProfileUrl: importForm.authorProfileUrl.trim() || null,
        authorDesignation: importForm.authorDesignation.trim() || null,
        companyName: importForm.companyName.trim() || null,
        searchQuery: queryState.booleanQuery,
        source: 'LINKEDIN',
        contentType: importForm.contentType || null,
        runAiAnalysis: importForm.runAiAnalysis,
      });
      setImportForm(EMPTY_POST_IMPORT);
      setImportOpen(false);
    } catch (err) {
      setImportError(err.response?.data?.message || err.message || 'Failed to import LinkedIn post.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Box
      sx={{
        mt: 2,
        p: 2,
        borderRadius: '12px',
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'rgba(14, 165, 233, 0.06)' : 'rgba(14, 165, 233, 0.04)'),
      }}
    >
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, mb: 1.5 }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="subtitle1" fontWeight={700}>
            LinkedIn Hiring Posts Discovery
          </Typography>
          <Chip
            size="small"
            color={liveSearchAvailable ? 'success' : 'warning'}
            variant="outlined"
            label={
              liveSearchAvailable
                ? `Live API: ${capabilities?.providerId}`
                : 'Live Search API Not Configured'
            }
          />
        </Stack>

        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<PostAddIcon />}
            onClick={() => {
              setImportError(null);
              setImportOpen(true);
            }}
          >
            Import Public Post
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<BookmarkAddOutlinedIcon />}
            onClick={() => setSaveDialogOpen(true)}
          >
            Save Query
          </Button>
        </Stack>
      </Stack>

      {capabilities?.configurationHint && (
        <Alert
          severity={liveSearchAvailable ? 'info' : 'warning'}
          icon={<InfoOutlinedIcon fontSize="small" />}
          sx={{ mb: 2 }}
        >
          <strong>{liveSearchAvailable ? 'Authorized Provider:' : 'Compliance & Setup Notice:'}</strong>{' '}
          {capabilities.configurationHint}
        </Alert>
      )}

      <Grid container spacing={1.5} sx={{ alignItems: 'center' }}>
        <Grid size={{ xs: 12, md: 9 }}>
          <TextField
            label="Boolean Hiring Search Query"
            size="small"
            fullWidth
            value={queryState.booleanQuery}
            onChange={(e) => onChangeQueryState((prev) => ({ ...prev, booleanQuery: e.target.value }))}
            placeholder={DEFAULT_LINKEDIN_QUERY}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 3 }}>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <TextField
              select
              label="Saved Searches"
              size="small"
              fullWidth
              value={selectedConfigId}
              onChange={(e) => handleSelectSavedConfig(e.target.value)}
            >
              <MenuItem value="">Select saved query...</MenuItem>
              {configurations.map((cfg) => (
                <MenuItem key={cfg.id} value={String(cfg.id)}>
                  {cfg.name}
                </MenuItem>
              ))}
            </TextField>
            {selectedConfigId && (
              <Tooltip title="Delete selected saved search">
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => {
                    onDeleteConfig?.(Number(selectedConfigId));
                    setSelectedConfigId('');
                  }}
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        </Grid>

        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <TextField
            select
            label="Content Type"
            size="small"
            fullWidth
            value={queryState.contentType || 'ALL'}
            onChange={(e) => {
              const nextType = e.target.value;
              onChangeQueryState((prev) => ({
                ...prev,
                contentType: nextType,
                searchType: nextType === 'JOBS' ? 'JOBS' : 'POSTS',
              }));
              onContentTypeChange?.(nextType);
            }}
          >
            {LINKEDIN_CONTENT_TYPE_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
        </Grid>

        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <TextField
            select
            label="Date Posted"
            size="small"
            fullWidth
            value={queryState.datePosted}
            onChange={(e) => {
              const nextDate = e.target.value;
              onChangeQueryState((prev) => ({ ...prev, datePosted: nextDate }));
              onDatePostedChange?.(nextDate);
            }}
          >
            <MenuItem value="PAST_24H">Past 24 hours</MenuItem>
            <MenuItem value="PAST_WEEK">Past week</MenuItem>
            <MenuItem value="PAST_MONTH">Past month</MenuItem>
            <MenuItem value="ANY">Any time</MenuItem>
            <MenuItem value="CUSTOM" disabled={!supportsCustomDate}>
              Custom range {!supportsCustomDate ? '(Unsupported)' : ''}
            </MenuItem>
          </TextField>
        </Grid>

        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Tooltip
            title={
              supportsPostedBy
                ? 'Filter by post author category'
                : 'Active public-index provider does not support native author-type filtering.'
            }
          >
            <TextField
              select
              label="Posted By"
              size="small"
              fullWidth
              value={queryState.postedBy}
              onChange={(e) => onChangeQueryState((prev) => ({ ...prev, postedBy: e.target.value }))}
            >
              <MenuItem value="ANYONE">Anyone</MenuItem>
              <MenuItem value="RECRUITERS" disabled={!supportsPostedBy}>
                Recruiters {!supportsPostedBy ? '(Unsupported)' : ''}
              </MenuItem>
              <MenuItem value="COMPANIES" disabled={!supportsPostedBy}>
                Companies {!supportsPostedBy ? '(Unsupported)' : ''}
              </MenuItem>
              <MenuItem value="HIRING_MANAGERS" disabled={!supportsPostedBy}>
                Hiring managers {!supportsPostedBy ? '(Unsupported)' : ''}
              </MenuItem>
            </TextField>
          </Tooltip>
        </Grid>

        <Grid size={{ xs: 12, sm: 8, md: 6 }}>
          <Autocomplete
            multiple
            freeSolo
            size="small"
            options={LINKEDIN_LOCATION_OPTIONS}
            value={queryState.locations}
            onChange={(_, next) =>
              onChangeQueryState((prev) => ({
                ...prev,
                locations: next.length > 0 ? next : ['India'],
              }))
            }
            renderInput={(params) => (
              <TextField {...params} label="Locations (multi-select)" placeholder="Add city..." />
            )}
          />
        </Grid>

        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <TextField
            select
            label="Experience Preset"
            size="small"
            fullWidth
            value={queryState.experiencePreset}
            onChange={(e) => handlePresetChange(e.target.value)}
            helperText="Post-extracted filter"
          >
            {EXPERIENCE_PRESETS.map((p) => (
              <MenuItem key={p.label} value={p.label}>
                {p.label}
              </MenuItem>
            ))}
          </TextField>
        </Grid>

        <Grid size={{ xs: 3, sm: 2, md: 1.5 }}>
          <TextField
            label="Min Exp"
            type="number"
            size="small"
            fullWidth
            slotProps={{ htmlInput: { min: 0, max: 50 } }}
            value={queryState.experienceMin}
            onChange={(e) =>
              onChangeQueryState((prev) => ({
                ...prev,
                experiencePreset: 'Any',
                experienceMin: e.target.value,
              }))
            }
          />
        </Grid>

        <Grid size={{ xs: 3, sm: 2, md: 1.5 }}>
          <TextField
            label="Max Exp"
            type="number"
            size="small"
            fullWidth
            slotProps={{ htmlInput: { min: 0, max: 50 } }}
            value={queryState.experienceMax}
            onChange={(e) =>
              onChangeQueryState((prev) => ({
                ...prev,
                experiencePreset: 'Any',
                experienceMax: e.target.value,
              }))
            }
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 12, md: 7 }}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: { xs: 'flex-start', md: 'flex-end' } }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<RestartAltIcon />}
              onClick={onClear}
            >
              Clear Filters
            </Button>
            <Button
              variant="contained"
              size="small"
              startIcon={searching ? <CircularProgress size={14} color="inherit" /> : <SearchIcon />}
              disabled={searching}
              onClick={onSearch}
            >
              {searching ? 'Searching LinkedIn...' : 'Search LinkedIn'}
            </Button>
          </Stack>
        </Grid>
      </Grid>

      {/* Save Query Dialog */}
      <Dialog open={saveDialogOpen} onClose={() => setSaveDialogOpen(false)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={handleSaveSubmit}>
          <DialogTitle>Save LinkedIn Search Query</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              fullWidth
              required
              label="Configuration Name"
              placeholder="e.g., Spring Boot Pune 3-5 yrs"
              value={configName}
              onChange={(e) => setConfigName(e.target.value)}
              sx={{ mt: 1 }}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSaveDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingConfig || !configName.trim()}>
              {savingConfig ? 'Saving...' : 'Save'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Import Permitted Public Post Dialog */}
      <Dialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="md" fullWidth>
        <Box component="form" onSubmit={handleImportSubmit}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6" fontWeight={700}>
              Import Public LinkedIn Hiring Post
            </Typography>
            <IconButton size="small" onClick={() => setImportOpen(false)} aria-label="Close">
              <CloseIcon fontSize="small" />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            <Alert severity="info" sx={{ mb: 2 }}>
              Paste only publicly visible hiring post content you are permitted to review. Contact details are extracted strictly from the text and never invented.
            </Alert>
            {importError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {importError}
              </Alert>
            )}
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Original LinkedIn Post URL"
                  placeholder="https://www.linkedin.com/posts/..."
                  fullWidth
                  value={importForm.postUrl}
                  onChange={(e) => setImportForm((p) => ({ ...p, postUrl: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField
                  select
                  label="Content Type"
                  fullWidth
                  value={importForm.contentType}
                  onChange={(e) => setImportForm((p) => ({ ...p, contentType: e.target.value }))}
                >
                  <MenuItem value="">Auto-detect</MenuItem>
                  <MenuItem value="JOBS">Jobs</MenuItem>
                  <MenuItem value="POSTS">Posts</MenuItem>
                  <MenuItem value="GROUPS">Groups</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField
                  label="Posted Date"
                  type="date"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={importForm.postedDate}
                  onChange={(e) => setImportForm((p) => ({ ...p, postedDate: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Company Name (optional)"
                  fullWidth
                  value={importForm.companyName}
                  onChange={(e) => setImportForm((p) => ({ ...p, companyName: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Author / Recruiter Name"
                  fullWidth
                  value={importForm.authorName}
                  onChange={(e) => setImportForm((p) => ({ ...p, authorName: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Recruiter Designation"
                  fullWidth
                  value={importForm.authorDesignation}
                  onChange={(e) => setImportForm((p) => ({ ...p, authorDesignation: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Recruiter Profile URL (optional)"
                  placeholder="https://www.linkedin.com/in/..."
                  fullWidth
                  value={importForm.authorProfileUrl}
                  onChange={(e) => setImportForm((p) => ({ ...p, authorProfileUrl: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Post Content"
                  required
                  multiline
                  rows={6}
                  fullWidth
                  placeholder="Paste the full public LinkedIn hiring announcement here..."
                  value={importForm.content}
                  onChange={(e) => setImportForm((p) => ({ ...p, content: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={importForm.runAiAnalysis}
                      onChange={(e) => setImportForm((p) => ({ ...p, runAiAnalysis: e.target.checked }))}
                    />
                  }
                  label="Analyze post immediately with Spring AI (safe deterministic fallback if API key is not configured)"
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 2.5, py: 1.75 }}>
            <Button variant="outlined" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={importing || !importForm.content.trim()}>
              {importing ? 'Extracting...' : 'Import & Extract'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}

export default LinkedInSearchPanel;
