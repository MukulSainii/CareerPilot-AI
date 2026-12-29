import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import VisibilityIcon from '@mui/icons-material/Visibility';
import MatchScoreIndicator from './MatchScoreIndicator';
import StatusBadge from './StatusBadge';
import {
  formatExperience,
  formatSalary,
  getCompanyAccentColor,
  getCompanyInitials,
  isExternalJob,
} from '../utils/applicationFormatters';

function formatPostedDate(dateStr) {
  if (!dateStr) return 'Unknown';
  const posted = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today - posted) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays <= 30) return `${diffDays} days ago`;
  return dateStr;
}

function JobTable({
  jobs = [],
  analysesByJobId = {},
  applicationsByJobId = {},
  selectedJobIds = [],
  onToggleSelectAll,
  onToggleSelect,
  allSelected = false,
  someSelected = false,
  analyzingJobId = null,
  analyzingAll = false,
  preparingJobId = null,
  deleting = false,
  onAnalyze,
  onViewAnalysis,
  onPrepare,
  onViewDetails,
  onDelete,
}) {
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell padding="checkbox">
              <Checkbox
                checked={allSelected}
                indeterminate={someSelected}
                onChange={onToggleSelectAll}
                slotProps={{ input: { 'aria-label': 'Select all jobs' } }}
              />
            </TableCell>
            <TableCell>Job Title</TableCell>
            <TableCell>Company</TableCell>
            <TableCell>Location</TableCell>
            <TableCell>Experience</TableCell>
            <TableCell>Salary</TableCell>
            <TableCell>Posted</TableCell>
            <TableCell>Match</TableCell>
            <TableCell>Type</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {jobs.map((job) => {
            const analysis = analysesByJobId[job.id];
            const app = applicationsByJobId[job.id];
            const external = isExternalJob(job, app);

            return (
              <TableRow key={job.id} hover>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={selectedJobIds.includes(job.id)}
                    onChange={() => onToggleSelect(job.id)}
                    slotProps={{ input: { 'aria-label': `Select ${job.title}` } }}
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="body2" fontWeight={600} sx={{ maxWidth: 240 }}>
                    {job.title}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Avatar
                      variant="rounded"
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '7px',
                        bgcolor: getCompanyAccentColor(job.companyName),
                        color: '#fff',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                      }}
                    >
                      {getCompanyInitials(job.companyName)}
                    </Avatar>
                    <Typography variant="body2">{job.companyName}</Typography>
                  </Stack>
                </TableCell>
                <TableCell>{job.location || 'Not specified'}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  {formatExperience(job.experienceMin, job.experienceMax)}
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  {formatSalary(job.salaryMin, job.salaryMax)}
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  <Typography variant="body2" color="text.secondary">
                    {formatPostedDate(job.postedDate)}
                  </Typography>
                </TableCell>
                <TableCell>
                  {analysis ? (
                    <MatchScoreIndicator
                      score={analysis.matchScore}
                      label={analysis.recommendation}
                      onClick={() => onViewAnalysis?.(job, analysis)}
                    />
                  ) : (
                    <Button
                      size="small"
                      variant="text"
                      startIcon={
                        analyzingJobId === job.id ? (
                          <CircularProgress size={14} />
                        ) : (
                          <AutoAwesomeIcon fontSize="small" />
                        )
                      }
                      disabled={analyzingJobId === job.id || analyzingAll}
                      onClick={() => onAnalyze?.(job)}
                    >
                      {analyzingJobId === job.id ? 'Analyzing...' : 'Analyze'}
                    </Button>
                  )}
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'flex-start' }}>
                    <StatusBadge status={external ? 'EXTERNAL_WEBSITE' : 'DIRECT_APPLY'} />
                  </Box>
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  <Tooltip title="Prepare Application for Approval (does NOT auto-submit)">
                    <span>
                      <IconButton
                        size="small"
                        color="success"
                        onClick={() => onPrepare?.(job)}
                        disabled={preparingJobId === job.id}
                        aria-label={`Prepare ${job.title}`}
                      >
                        {preparingJobId === job.id ? (
                          <CircularProgress size={16} />
                        ) : (
                          <PlaylistAddCheckIcon fontSize="small" />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="Analyze with AI / Resume Match">
                    <span>
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => onAnalyze?.(job)}
                        disabled={analyzingJobId === job.id}
                        aria-label={`Analyze ${job.title}`}
                      >
                        {analyzingJobId === job.id ? (
                          <CircularProgress size={16} />
                        ) : (
                          <AutoAwesomeIcon fontSize="small" />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="View Job Details">
                    <IconButton
                      size="small"
                      onClick={() => onViewDetails?.(job)}
                      aria-label={`View ${job.title}`}
                    >
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {job.jobUrl && (
                    <Tooltip title="Open Job URL">
                      <IconButton
                        size="small"
                        component="a"
                        href={job.jobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${job.title}`}
                      >
                        <OpenInNewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  <Tooltip title="Delete Job">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => onDelete?.(job)}
                      disabled={deleting}
                      aria-label={`Delete ${job.title}`}
                    >
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default JobTable;
