import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DescriptionIcon from '@mui/icons-material/Description';
import DownloadIcon from '@mui/icons-material/Download';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import {
  customizeResume,
  fetchResumes,
  getResumeDownloadUrl,
  uploadResume,
} from '../services/resumeService';
import { fetchJobs } from '../services/jobService';
import { useAppData } from '../contexts/AppDataContext';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';

const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

function ResumeManagementPage() {
  const theme = useTheme();
  const { refreshShellData } = useAppData();

  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [selectedResume, setSelectedResume] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [customizeSource, setCustomizeSource] = useState(null);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [outputFormat, setOutputFormat] = useState('PDF');
  const [customizing, setCustomizing] = useState(false);
  const [customizeError, setCustomizeError] = useState(null);
  const [comparison, setComparison] = useState(null);
  const fileInputRef = useRef(null);

  const loadResumes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchResumes();
      setResumes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  const openCustomizeDialog = async (resume) => {
    setCustomizeSource(resume);
    setCustomizeError(null);
    setSelectedJobId('');
    setOutputFormat('PDF');
    try {
      const jobsList = await fetchJobs();
      setJobs(Array.isArray(jobsList) ? jobsList : []);
    } catch {
      setJobs([]);
    }
  };

  const handleCustomizeSubmit = async () => {
    if (!customizeSource || !selectedJobId) {
      setCustomizeError('Please select a target job.');
      return;
    }
    setCustomizing(true);
    setCustomizeError(null);
    try {
      const result = await customizeResume(customizeSource.id, {
        jobId: Number(selectedJobId),
        outputFormat,
      });
      setCustomizeSource(null);
      setComparison(result);
      setSuccessMessage(result.comparisonSummary);
      await loadResumes();
      refreshShellData();
    } catch (err) {
      setCustomizeError(err.response?.data?.message || err.message || 'Resume customization failed.');
    } finally {
      setCustomizing(false);
    }
  };

  const validateFile = (file) => {
    if (!file) return 'Please select a file.';
    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!validExt) return 'Only PDF and DOCX resume files are supported.';
    if (file.size === 0) return 'Selected file is empty.';
    if (file.size > MAX_SIZE_BYTES) return 'File exceeds the 5 MB size limit.';
    return null;
  };

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      setSuccessMessage(null);
      return;
    }

    setUploading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const uploaded = await uploadResume(file);
      setSuccessMessage(
        `Uploaded "${uploaded.originalFileName}" (v${uploaded.versionNumber}) and extracted resume details.`
      );
      await loadResumes();
      refreshShellData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Resume upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const renderListSection = (title, items) => (
    <Box mb={2}>
      <Typography variant="subtitle2" fontWeight={600} gutterBottom>
        {title}
      </Typography>
      {items && items.length > 0 ? (
        <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2.5 }}>
          {items.map((item, idx) => (
            <Typography component="li" variant="body2" key={`${title}-${idx}`}>
              {item}
            </Typography>
          ))}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Not detected in resume
        </Typography>
      )}
    </Box>
  );

  return (
    <Stack spacing={3}>
      {/* Upload Card */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
          >
            <Box>
              <Typography variant="h5" fontWeight={700}>
                Resume Management
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Upload PDF or DOCX resumes (max 5 MB). Uploading a new file creates a versioned
                original while preserving older versions used in past applications.
              </Typography>
            </Box>

            <Box>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx"
                style={{ display: 'none' }}
                onChange={handleFileSelected}
                data-testid="resume-file-input"
              />
              <Button
                variant="contained"
                startIcon={
                  uploading ? <CircularProgress size={18} color="inherit" /> : <CloudUploadIcon />
                }
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? 'Uploading...' : 'Upload PDF / DOCX'}
              </Button>
            </Box>
          </Stack>

          <Box
            onClick={() => !uploading && fileInputRef.current?.click()}
            sx={{
              mt: 2.5,
              p: 3,
              border: '2px dashed',
              borderColor: alpha(theme.palette.primary.main, 0.35),
              borderRadius: '12px',
              bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.08 : 0.03),
              textAlign: 'center',
              cursor: uploading ? 'default' : 'pointer',
              transition: 'border-color 0.15s ease, background-color 0.15s ease',
              '&:hover': {
                borderColor: theme.palette.primary.main,
                bgcolor: alpha(theme.palette.primary.main, 0.08),
              },
            }}
          >
            <CloudUploadIcon sx={{ fontSize: 32, color: 'primary.main', mb: 0.75 }} />
            <Typography variant="subtitle2" fontWeight={600}>
              Click to upload or replace your resume
            </Typography>
            <Typography variant="caption" color="text.secondary">
              PDF or DOCX up to 5 MB &bull; Skills, contact info, and experience are extracted automatically
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          {successMessage && (
            <Alert severity="success" sx={{ mt: 2 }} onClose={() => setSuccessMessage(null)}>
              {successMessage}
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Resumes Table */}
      <Card>
        <Box sx={{ px: 2.5, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <DescriptionIcon color="primary" fontSize="small" />
            <Typography variant="h6" fontWeight={700}>
              Uploaded Resumes ({resumes.length})
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Historical versions are preserved for audit traceability
          </Typography>
        </Box>
        <Divider />

        {loading ? (
          <LoadingState variant="table" rows={4} />
        ) : resumes.length === 0 ? (
          <EmptyState
            icon={<DescriptionIcon />}
            title="No resumes uploaded yet"
            description="Upload your PDF or DOCX resume to extract skills and enable AI job matching."
            actionLabel="Upload Resume"
            onAction={() => fileInputRef.current?.click()}
          />
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>File Name</TableCell>
                  <TableCell>Version</TableCell>
                  <TableCell>Format</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Detected Skills</TableCell>
                  <TableCell>Uploaded</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {resumes.map((resume) => {
                  const skills = resume.parsedData?.technicalSkills || [];
                  return (
                    <TableRow key={resume.id} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {resume.originalFileName}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={`v${resume.versionNumber}`} size="small" variant="outlined" />
                      </TableCell>
                      <TableCell>
                        <Chip label={resume.resumeType} size="small" color="primary" variant="outlined" />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={resume.isOriginal ? 'Original' : 'Customized'}
                          size="small"
                          color={resume.isOriginal ? 'success' : 'secondary'}
                        />
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                          {skills.slice(0, 4).map((skill) => (
                            <Chip key={skill} label={skill} size="small" />
                          ))}
                          {skills.length > 4 && (
                            <Chip label={`+${skills.length - 4}`} size="small" variant="outlined" />
                          )}
                          {skills.length === 0 && (
                            <Typography variant="caption" color="text.secondary">
                              None detected
                            </Typography>
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Typography variant="body2" color="text.secondary">
                          {new Date(resume.createdAt).toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {resume.isOriginal && (
                          <Tooltip title="Customize for a Suitable Job (Score >= 70%)">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() => openCustomizeDialog(resume)}
                              aria-label={`Customize ${resume.originalFileName}`}
                            >
                              <AutoFixHighIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title="View Extracted Details">
                          <IconButton
                            size="small"
                            onClick={() => setSelectedResume(resume)}
                            aria-label={`View ${resume.originalFileName}`}
                          >
                            <VisibilityIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Download File">
                          <IconButton
                            size="small"
                            component="a"
                            href={getResumeDownloadUrl(resume.id)}
                            aria-label={`Download ${resume.originalFileName}`}
                          >
                            <DownloadIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Resume deletion is disabled by the backend to preserve application version history">
                          <span>
                            <IconButton size="small" disabled aria-label={`Delete ${resume.originalFileName}`}>
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {/* Customize Resume Dialog */}
      <Dialog open={Boolean(customizeSource)} onClose={() => setCustomizeSource(null)} maxWidth="sm" fullWidth>
        {customizeSource && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h6" fontWeight={700}>
                Customize Resume: {customizeSource.originalFileName}
              </Typography>
              <IconButton onClick={() => setCustomizeSource(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Alert severity="info">
                  Only factual information from your original resume is used. The original file is
                  never modified. Jobs must meet your minimum match score threshold.
                </Alert>
                {customizeError && <Alert severity="error">{customizeError}</Alert>}
                <TextField
                  select
                  label="Target Job"
                  fullWidth
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                >
                  {jobs.length === 0 ? (
                    <MenuItem value="" disabled>
                      No jobs saved yet — import a job first
                    </MenuItem>
                  ) : (
                    jobs.map((job) => (
                      <MenuItem key={job.id} value={String(job.id)}>
                        {job.title} — {job.companyName}
                      </MenuItem>
                    ))
                  )}
                </TextField>
                <TextField
                  select
                  label="Output Format"
                  fullWidth
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value)}
                >
                  <MenuItem value="PDF">PDF (.pdf)</MenuItem>
                  <MenuItem value="DOCX">DOCX (.docx)</MenuItem>
                </TextField>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button variant="outlined" onClick={() => setCustomizeSource(null)}>
                Cancel
              </Button>
              <Button
                variant="contained"
                onClick={handleCustomizeSubmit}
                disabled={customizing || !selectedJobId}
              >
                {customizing ? 'Generating...' : 'Generate Customized Resume'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Original vs Customized Comparison Dialog */}
      <Dialog open={Boolean(comparison)} onClose={() => setComparison(null)} maxWidth="lg" fullWidth>
        {comparison && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  Original vs Customized Comparison
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {comparison.jobTitle} at {comparison.companyName} &bull; Match: {comparison.matchScore}%
                  &bull; Source: {comparison.customizationSource}
                </Typography>
              </Box>
              <IconButton onClick={() => setComparison(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Alert severity="success" sx={{ mb: 2 }}>
                {comparison.comparisonSummary}
              </Alert>
              {comparison.highlightedSkills?.length > 0 && (
                <Box mb={2}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Prioritized Matching Skills
                  </Typography>
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {comparison.highlightedSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="success" />
                    ))}
                  </Stack>
                </Box>
              )}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Original Resume ({comparison.originalResume.originalFileName})
                  </Typography>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2,
                      height: 360,
                      overflow: 'auto',
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'monospace',
                      fontSize: '0.8rem',
                      bgcolor: 'background.default',
                    }}
                  >
                    {comparison.originalResume.extractedText}
                  </Paper>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Customized Resume ({comparison.customizedResume.originalFileName})
                  </Typography>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2,
                      height: 360,
                      overflow: 'auto',
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'monospace',
                      fontSize: '0.8rem',
                      bgcolor: alpha(theme.palette.success.main, 0.05),
                    }}
                  >
                    {comparison.customizedResume.extractedText}
                  </Paper>
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button
                startIcon={<DownloadIcon />}
                component="a"
                href={getResumeDownloadUrl(comparison.customizedResume.id)}
                variant="outlined"
              >
                Download Customized ({comparison.customizedResume.resumeType})
              </Button>
              <Button variant="contained" onClick={() => setComparison(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* View Resume Dialog */}
      <Dialog open={Boolean(selectedResume)} onClose={() => setSelectedResume(null)} maxWidth="md" fullWidth>
        {selectedResume && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  {selectedResume.originalFileName} (v{selectedResume.versionNumber})
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {selectedResume.resumeType} &bull;{' '}
                  {selectedResume.isOriginal ? 'Original' : 'Customized'}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedResume(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Grid container spacing={2} mb={2}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">Name</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedResume.parsedData?.name || 'Not detected'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">Email</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedResume.parsedData?.email || 'Not detected'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">Phone</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedResume.parsedData?.phone || 'Not detected'}
                  </Typography>
                </Grid>
              </Grid>

              <Divider sx={{ mb: 2 }} />

              <Box mb={2}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  Technical Skills
                </Typography>
                {selectedResume.parsedData?.technicalSkills?.length > 0 ? (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedResume.parsedData.technicalSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="primary" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Not detected in resume
                  </Typography>
                )}
              </Box>

              {renderListSection('Professional Experience', selectedResume.parsedData?.experience)}
              {renderListSection('Projects', selectedResume.parsedData?.projects)}
              {renderListSection('Education', selectedResume.parsedData?.education)}
              {renderListSection('Certifications', selectedResume.parsedData?.certifications)}

              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Raw Extracted Text
              </Typography>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  maxHeight: 240,
                  overflow: 'auto',
                  bgcolor: 'background.default',
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'monospace',
                  fontSize: '0.8rem',
                }}
              >
                {selectedResume.extractedText || '(No text extracted)'}
              </Paper>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                component="a"
                href={getResumeDownloadUrl(selectedResume.id)}
              >
                Download
              </Button>
              <Button variant="contained" onClick={() => setSelectedResume(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  );
}

export default ResumeManagementPage;
