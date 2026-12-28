import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import WorkHistoryOutlinedIcon from '@mui/icons-material/WorkHistoryOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import MatchScoreIndicator from './MatchScoreIndicator';
import StatusBadge from './StatusBadge';
import {
  formatExperience,
  formatSalary,
  getCompanyAccentColor,
  getCompanyInitials,
  isExternalJob,
} from '../utils/applicationFormatters';

function JobCard({
  job,
  analysis,
  application,
  selected = false,
  onToggleSelect,
  onViewDetails,
  onViewAnalysis,
  onAnalyze,
  analyzing = false,
  compact = false,
}) {
  const external = isExternalJob(job, application);
  const avatarBg = getCompanyAccentColor(job.companyName);
  const status = application?.applicationStatus
    ? application.applicationStatus
    : analysis
      ? 'ANALYZED'
      : null;

  return (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderColor: selected ? 'primary.main' : 'divider',
        '&:hover': {
          borderColor: 'primary.main',
          boxShadow: (theme) =>
            theme.palette.mode === 'dark'
              ? '0 8px 24px rgba(0,0,0,0.4)'
              : '0 8px 24px rgba(99,91,255,0.08)',
        },
      }}
    >
      <CardContent sx={{ p: compact ? 2 : 2.5, flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start', mb: 1.5 }}>
          {onToggleSelect && (
            <Checkbox
              size="small"
              checked={selected}
              onChange={() => onToggleSelect(job.id)}
              sx={{ p: 0.25, mt: 0.25 }}
              slotProps={{ input: { 'aria-label': `Select ${job.title}` } }}
            />
          )}
          <Avatar
            variant="rounded"
            sx={{
              width: 42,
              height: 42,
              borderRadius: '10px',
              bgcolor: avatarBg,
              color: '#FFFFFF',
              fontSize: '0.85rem',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {getCompanyInitials(job.companyName)}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight={700} noWrap title={job.title}>
              {job.title}
            </Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
              {job.companyName}
            </Typography>
          </Box>
          {analysis ? (
            <MatchScoreIndicator
              score={analysis.matchScore}
              onClick={onViewAnalysis ? () => onViewAnalysis(job, analysis) : undefined}
            />
          ) : onAnalyze ? (
            <Button size="small" variant="outlined" disabled={analyzing} onClick={() => onAnalyze(job)}>
              {analyzing ? 'Analyzing...' : 'Analyze'}
            </Button>
          ) : null}
        </Stack>

        <Stack
          direction="row"
          spacing={1.5}
          useFlexGap
          sx={{ flexWrap: 'wrap', color: 'text.secondary', mb: 1.5 }}
        >
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <LocationOnOutlinedIcon sx={{ fontSize: 15 }} />
            <Typography variant="caption">{job.location || 'Not specified'}</Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <WorkHistoryOutlinedIcon sx={{ fontSize: 15 }} />
            <Typography variant="caption">
              {formatExperience(job.experienceMin, job.experienceMax)}
            </Typography>
          </Stack>
          {(job.salaryMin != null || job.salaryMax != null) && (
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
              <PaymentsOutlinedIcon sx={{ fontSize: 15 }} />
              <Typography variant="caption">
                {formatSalary(job.salaryMin, job.salaryMax)}
              </Typography>
            </Stack>
          )}
        </Stack>

        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }}>
          <StatusBadge status={external ? 'EXTERNAL_WEBSITE' : 'DIRECT_APPLY'} />
          {status && status !== 'ANALYZED' && <StatusBadge status={status} />}
          {job.source && (
            <Chip label={job.source.replace('_', ' ')} size="small" variant="outlined" />
          )}
        </Stack>

        {!compact && job.extractedSkills?.length > 0 && (
          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }}>
            {job.extractedSkills.slice(0, 4).map((skill) => (
              <Chip
                key={skill}
                label={skill}
                size="small"
                sx={{ fontSize: '0.7rem', height: 22 }}
              />
            ))}
            {job.extractedSkills.length > 4 && (
              <Chip
                label={`+${job.extractedSkills.length - 4}`}
                size="small"
                variant="outlined"
                sx={{ fontSize: '0.7rem', height: 22 }}
              />
            )}
          </Stack>
        )}

        <Box sx={{ mt: 'auto' }}>
          <Divider sx={{ mb: 1.5 }} />
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              {job.postedDate ? `Posted ${job.postedDate}` : 'Saved listing'}
            </Typography>
            <Button
              size="small"
              endIcon={<ArrowForwardIcon sx={{ fontSize: 15 }} />}
              onClick={() => onViewDetails?.(job)}
            >
              View Details
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}

export default JobCard;
