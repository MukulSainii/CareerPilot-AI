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
} from '@mui/material';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DescriptionIcon from '@mui/icons-material/Description';
import DownloadIcon from '@mui/icons-material/Download';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CloseIcon from '@mui/icons-material/Close';
import {
  customizeResume,
  fetchResumes,
  getResumeDownloadUrl,
  uploadResume,
} from '../services/resumeService';
import { fetchJobs } from '../services/jobService';

const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

function ResumeManagementPage() {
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
    } catch (err) {
      setCustomizeError(err.response?.data?.message || err.message || 'Resume customization failed.');
    } finally {
      setCustomizing(false);
    }
  };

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
      <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
        <CardContent>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{
              justifyContent: 'space-between',
              alignItems: { xs: 'flex-start', sm: 'center' },
            }}
          >
            <Box>
              <Typography variant="h6" fontWeight={600}>
                Upload Original Resume
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Supports PDF and DOCX (max 5 MB). Original files are preserved unmodified with
                automatic version numbering. Missing information is never invented.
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

      <Paper elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <DescriptionIcon color="primary" />
            <Typography variant="h6" fontWeight={600}>
              Uploaded Resumes ({resumes.length})
            </Typography>
          </Stack>
        </Box>
        <Divider />

        {loading ? (
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'center', py: 5 }}>
            <CircularProgress size={24} />
            <Typography color="text.secondary">Loading resumes...</Typography>
          </Stack>
        ) : resumes.length === 0 ? (
          <Box sx={{ p: 5, textAlign: 'center' }}>
            <Typography color="text.secondary">
              No resumes uploaded yet. Upload your PDF or DOCX resume to extract skills and
              prepare for AI job matching.
            </Typography>
          </Box>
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
                        <Typography variant="body2" fontWeight={500}>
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
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {new Date(resume.createdAt).toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        {resume.isOriginal && (
                          <Tooltip title="Customize for a Suitable Job (Score >= 70%)">
                            <IconButton
                              size="small"
                              color="secondary"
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
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Customize Resume Dialog */}
      <Dialog
        open={Boolean(customizeSource)}
        onClose={() => setCustomizeSource(null)}
        maxWidth="sm"
        fullWidth
      >
        {customizeSource && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h6" fontWeight={600}>
                Customize Resume: {customizeSource.originalFileName}
              </Typography>
              <IconButton onClick={() => setCustomizeSource(null)} aria-label="Close">
                <CloseIcon />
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
            <DialogActions>
              <Button onClick={() => setCustomizeSource(null)}>Cancel</Button>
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
      <Dialog
        open={Boolean(comparison)}
        onClose={() => setComparison(null)}
        maxWidth="lg"
        fullWidth
      >
        {comparison && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  Original vs Customized Comparison
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {comparison.jobTitle} at {comparison.companyName} &bull; Match: {comparison.matchScore}%
                  &bull; Source: {comparison.customizationSource}
                </Typography>
              </Box>
              <IconButton onClick={() => setComparison(null)} aria-label="Close">
                <CloseIcon />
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
                      bgcolor: 'rgba(46, 125, 50, 0.04)',
                    }}
                  >
                    {comparison.customizedResume.extractedText}
                  </Paper>
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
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

      <Dialog
        open={Boolean(selectedResume)}
        onClose={() => setSelectedResume(null)}
        maxWidth="md"
        fullWidth
      >
        {selectedResume && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  {selectedResume.originalFileName} (v{selectedResume.versionNumber})
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {selectedResume.resumeType} &bull;{' '}
                  {selectedResume.isOriginal ? 'Original' : 'Customized'}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedResume(null)} aria-label="Close">
                <CloseIcon />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Grid container spacing={2} mb={2}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">
                    Name
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {selectedResume.parsedData?.name || 'Not detected'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">
                    Email
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {selectedResume.parsedData?.email || 'Not detected'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">
                    Phone
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>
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
            <DialogActions>
              <Button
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
