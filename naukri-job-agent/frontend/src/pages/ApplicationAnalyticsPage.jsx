import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useTheme,
} from '@mui/material';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import HourglassEmptyOutlinedIcon from '@mui/icons-material/HourglassEmptyOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import StatCard from '../components/StatCard';
import AnalyticsChart from '../components/AnalyticsChart';
import LoadingState from '../components/LoadingState';
import { useDashboardData } from '../hooks/useDashboardData';
import {
  buildCompanyDistribution,
  buildMatchDistribution,
  buildStatusBreakdown,
  buildTimeSeriesData,
  getLatestAnalysesMap,
} from '../utils/analyticsHelpers';

function ApplicationAnalyticsPage() {
  const theme = useTheme();
  const { summary, jobs, analyses, applications, loading, error, reload } = useDashboardData();
  const [granularity, setGranularity] = useState('weekly');

  const minScore = summary?.minimumMatchScore ?? 70;
  const analysesByJobId = useMemo(() => getLatestAnalysesMap(analyses), [analyses]);

  const metrics = useMemo(() => {
    const discovered = jobs.length || summary?.totalJobsFound || 0;
    const submitted = applications.filter((a) => a.applicationStatus === 'APPLIED').length;
    const pending = applications.filter((a) => a.applicationStatus === 'PENDING_APPROVAL').length;
    const interviews = applications.filter((a) =>
      ['INTERVIEW_SCHEDULED', 'INTERVIEW_IN_PROGRESS', 'INTERVIEW_COMPLETED', 'OFFER_RECEIVED'].includes(
        a.trackingStatus
      )
    ).length;
    const conversionRate = submitted > 0 ? Math.round((interviews / submitted) * 100) : 0;

    return { discovered, submitted, pending, interviews, conversionRate };
  }, [jobs, applications, summary]);

  const timeSeries = useMemo(
    () =>
      buildTimeSeriesData({
        jobs,
        analyses,
        applications,
        granularity,
        minimumMatchScore: minScore,
      }),
    [jobs, analyses, applications, granularity, minScore]
  );

  const matchDistribution = useMemo(
    () => buildMatchDistribution(analysesByJobId),
    [analysesByJobId]
  );

  const companyDistribution = useMemo(
    () => buildCompanyDistribution(applications),
    [applications]
  );

  const statusBreakdown = useMemo(
    () => buildStatusBreakdown(applications),
    [applications]
  );

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
      >
        <Box>
          <Typography variant="h5" fontWeight={700}>
            Application Analytics
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Real-time metrics computed directly from your saved jobs, AI analyses, and application
            records.
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshIcon />} onClick={reload} disabled={loading}>
          Refresh
        </Button>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {loading && jobs.length === 0 && applications.length === 0 ? (
        <LoadingState variant="dashboard" />
      ) : (
        <>
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                title="Total Jobs Discovered"
                value={metrics.discovered}
                icon={<WorkOutlineOutlinedIcon />}
                tone="secondary"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                title="Applications Submitted"
                value={metrics.submitted}
                icon={<SendOutlinedIcon />}
                tone="success"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                title="Pending Applications"
                value={metrics.pending}
                icon={<HourglassEmptyOutlinedIcon />}
                tone="warning"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard
                title="Interview Conversion"
                value={`${metrics.conversionRate}%`}
                icon={<TrendingUpOutlinedIcon />}
                tone="primary"
                subtitle={`${metrics.interviews} interview / offer stage`}
              />
            </Grid>
          </Grid>

          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 2 }}
              >
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Activity & Submission Trends
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Jobs discovered, AI matched (&ge; {minScore}%), submitted, and interviews
                  </Typography>
                </Box>
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  value={granularity}
                  onChange={(_, val) => val && setGranularity(val)}
                >
                  <ToggleButton value="weekly">Weekly</ToggleButton>
                  <ToggleButton value="monthly">Monthly</ToggleButton>
                  <ToggleButton value="quarterly">Quarterly</ToggleButton>
                </ToggleButtonGroup>
              </Stack>

              <AnalyticsChart
                type="area"
                data={timeSeries}
                height={300}
                xKey="period"
                series={[
                  { dataKey: 'discovered', name: 'Discovered', color: theme.palette.secondary.main },
                  { dataKey: 'matched', name: 'AI Matched', color: theme.palette.primary.main },
                  { dataKey: 'applied', name: 'Submitted', color: theme.palette.success.main },
                  { dataKey: 'interviews', name: 'Interviews', color: theme.palette.warning.main },
                ]}
              />
            </CardContent>
          </Card>

          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="h6" fontWeight={700} gutterBottom>
                    AI Match Distribution
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                    Latest analyzed jobs grouped by match score bucket
                  </Typography>
                  <AnalyticsChart
                    type="bar"
                    data={matchDistribution}
                    height={270}
                    xKey="range"
                    series={[{ dataKey: 'count', name: 'Jobs', color: theme.palette.primary.main }]}
                  />
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, lg: 6 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="h6" fontWeight={700} gutterBottom>
                    Application Status Breakdown
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                    Current lifecycle stage across all application records
                  </Typography>
                  <AnalyticsChart
                    type="pie"
                    data={statusBreakdown}
                    height={270}
                    pieNameKey="status"
                    pieValueKey="value"
                  />
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="h6" fontWeight={700} gutterBottom>
                    Company-Wise Application Distribution
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                    Top companies by number of prepared or submitted applications
                  </Typography>
                  <AnalyticsChart
                    type="bar"
                    data={companyDistribution}
                    height={270}
                    xKey="company"
                    series={[{ dataKey: 'count', name: 'Applications', color: theme.palette.secondary.main }]}
                    emptyTitle="No applications by company yet"
                    emptyDescription="Prepare or submit applications to view company-wise distribution."
                  />
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </>
      )}
    </Stack>
  );
}

export default ApplicationAnalyticsPage;
