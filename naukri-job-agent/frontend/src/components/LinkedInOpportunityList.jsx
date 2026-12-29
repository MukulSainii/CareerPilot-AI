import React from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Link,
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
import BookmarkIcon from '@mui/icons-material/Bookmark';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import VisibilityIcon from '@mui/icons-material/Visibility';
import MatchScoreIndicator from './MatchScoreIndicator';
import StatusBadge from './StatusBadge';
import { formatExperience } from '../utils/applicationFormatters';

const CONTENT_TYPE_META = {
  JOBS: { label: 'Job', color: 'primary' },
  POSTS: { label: 'Post', color: 'info' },
  GROUPS: { label: 'Group', color: 'secondary' },
};

function LinkedInOpportunityList({
  opportunities = [],
  contentTypeFilter = 'ALL',
  analyzingId = null,
  preparingId = null,
  deleting = false,
  onViewDetails,
  onAnalyzeWithAi,
  onToggleShortlist,
  onPrepareApplication,
  onDelete,
}) {
  if (opportunities.length === 0) {
    const emptyLabel =
      contentTypeFilter && contentTypeFilter !== 'ALL'
        ? `No LinkedIn ${contentTypeFilter.toLowerCase()} results found`
        : 'No LinkedIn results yet';
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
          {emptyLabel}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Try running &ldquo;Search LinkedIn&rdquo; with your selected Content Type, switch to &ldquo;All&rdquo;, or import a public LinkedIn link directly.
        </Typography>
      </Box>
    );
  }

  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Company / Position</TableCell>
            <TableCell>Experience</TableCell>
            <TableCell>Location / Mode</TableCell>
            <TableCell>Recruiter Contact</TableCell>
            <TableCell>AI Match</TableCell>
            <TableCell>Posted</TableCell>
            <TableCell>Source</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {opportunities.map((opp) => {
            const rec = opp.recruiter;
            const email = rec?.email || 'Not Available';
            const phone = rec?.phone || 'Not Available';
            const recName = rec?.name || opp.postAuthor || 'Not Available';
            const isGroup = opp.contentType === 'GROUPS';
            const typeMeta = CONTENT_TYPE_META[opp.contentType] || CONTENT_TYPE_META.POSTS;

            return (
              <TableRow key={opp.id} hover>
                <TableCell sx={{ minWidth: 220 }}>
                  <Typography variant="body2" fontWeight={700}>
                    {opp.jobTitle}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {opp.companyName || 'Not Available'}
                  </Typography>
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  {formatExperience(opp.experienceMin, opp.experienceMax)}
                </TableCell>
                <TableCell>
                  <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                    <Typography variant="body2">{opp.location || 'Not Available'}</Typography>
                    {opp.workMode && opp.workMode !== 'UNKNOWN' && (
                      <Chip size="small" variant="outlined" label={opp.workMode.replace('_', '-')} sx={{ height: 20, fontSize: '0.68rem' }} />
                    )}
                  </Stack>
                </TableCell>
                <TableCell sx={{ minWidth: 190 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {recName}
                  </Typography>
                  <Typography variant="caption" color={rec?.email ? 'success.main' : 'text.secondary'} display="block">
                    Email: {email}
                  </Typography>
                  <Typography variant="caption" color={rec?.phone ? 'success.main' : 'text.secondary'} display="block">
                    Phone: {phone}
                  </Typography>
                </TableCell>
                <TableCell>
                  {opp.matchScore != null ? (
                    <MatchScoreIndicator score={opp.matchScore} label={opp.recommendation} />
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      Not analyzed
                    </Typography>
                  )}
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  {opp.postedDate || 'Not Available'}
                </TableCell>
                <TableCell>
                  <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                      <StatusBadge status="LINKEDIN" />
                      <Chip
                        size="small"
                        variant="outlined"
                        color={typeMeta.color}
                        label={typeMeta.label}
                        sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600 }}
                      />
                    </Stack>
                    {opp.originalPostUrl && (
                      <Link
                        href={opp.originalPostUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="caption"
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.3 }}
                      >
                        {isGroup ? 'Open Group' : 'Original Post'} <OpenInNewIcon sx={{ fontSize: 12 }} />
                      </Link>
                    )}
                  </Stack>
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
                    {opp.originalPostUrl && (
                      <Tooltip title="View Post">
                        <IconButton
                          size="small"
                          component="a"
                          href={opp.originalPostUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`View post for ${opp.jobTitle}`}
                        >
                          <OpenInNewIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="View Details & Recruiter Contact">
                      <IconButton
                        size="small"
                        onClick={() => onViewDetails?.(opp)}
                        aria-label={`View details for ${opp.jobTitle}`}
                      >
                        <VisibilityIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Analyze with AI & Match Resume">
                      <span>
                        <IconButton
                          size="small"
                          color="primary"
                          disabled={analyzingId === opp.id}
                          onClick={() => onAnalyzeWithAi?.(opp)}
                          aria-label={`Analyze ${opp.jobTitle}`}
                        >
                          {analyzingId === opp.id ? <CircularProgress size={16} /> : <AutoAwesomeIcon fontSize="small" />}
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title={opp.shortlisted ? 'Remove from Shortlist' : 'Add to Shortlist'}>
                      <IconButton
                        size="small"
                        color={opp.shortlisted ? 'warning' : 'default'}
                        onClick={() => onToggleShortlist?.(opp)}
                        aria-label={`Shortlist ${opp.jobTitle}`}
                      >
                        {opp.shortlisted ? <BookmarkIcon fontSize="small" /> : <BookmarkBorderIcon fontSize="small" />}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Prepare Application for Manual Approval (never auto-applies)">
                      <span>
                        <Button
                          size="small"
                          variant="outlined"
                          color="success"
                          startIcon={
                            preparingId === opp.id ? (
                              <CircularProgress size={14} color="inherit" />
                            ) : (
                              <PlaylistAddCheckIcon fontSize="small" />
                            )
                          }
                          disabled={preparingId === opp.id || !opp.jobId}
                          onClick={() => onPrepareApplication?.(opp)}
                        >
                          Prepare
                        </Button>
                      </span>
                    </Tooltip>
                    <Tooltip title="Delete Opportunity">
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={deleting}
                          onClick={() => onDelete?.(opp)}
                          aria-label={`Delete ${opp.jobTitle}`}
                        >
                          <DeleteOutlinedIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default LinkedInOpportunityList;
