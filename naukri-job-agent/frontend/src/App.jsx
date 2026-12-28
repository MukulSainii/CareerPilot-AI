
import React from 'react';
import { Link as RouterLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';

import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  Stack,
  Toolbar,
  Typography
} from '@mui/material';

import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import DashboardIcon from '@mui/icons-material/Dashboard';
import DescriptionIcon from '@mui/icons-material/Description';
import AssignmentTurnedInOutlinedIcon from '@mui/icons-material/AssignmentTurnedInOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import TuneIcon from '@mui/icons-material/Tune';

import DashboardOverviewPage from './pages/DashboardOverviewPage.jsx';
import ResumeManagementPage from './pages/ResumeManagementPage.jsx';
import JobsPage from './pages/JobsPage.jsx';
import ApplicationsPage from './pages/ApplicationsPage.jsx';
import AppliedJobsPage from './pages/AppliedJobsPage.jsx';
import PreferencesPage from './pages/PreferencesPage.jsx';

function App() {
  const location = useLocation();

  const isResumes = location.pathname.startsWith('/resumes');
  const isJobs = location.pathname.startsWith('/jobs');
  const isApplications = location.pathname.startsWith('/applications');
  const isAppliedJobs = location.pathname.startsWith('/applied-jobs');
  const isPreferences = location.pathname.startsWith('/preferences');

  const isDashboard =
    location.pathname === '/';

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', pb: 6 }}>
      <AppBar
        position="static"
        elevation={0}
        sx={{ borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <Toolbar>
          <WorkOutlineOutlinedIcon sx={{ mr: 1.5 }} />

          <Typography
            variant="h6"
            component="div"
            sx={{ flexGrow: 1, fontWeight: 600 }}
          >
            AI-Powered Naukri Job Application Agent
          </Typography>

          <Stack direction="row" spacing={1} sx={{ mr: 2, flexWrap: 'wrap' }}>

            <Button
              component={RouterLink}
              to="/"
              color="inherit"
              startIcon={<DashboardIcon />}
              variant={isDashboard ? 'outlined' : 'text'}
              size="small"
              sx={{ borderColor: 'rgba(255,255,255,0.5)' }}
            >
              Dashboard
            </Button>

            <Button
              component={RouterLink}
              to="/jobs"
              color="inherit"
              startIcon={<WorkOutlineOutlinedIcon />}
              variant={isJobs ? 'outlined' : 'text'}
              size="small"
              sx={{ borderColor: 'rgba(255,255,255,0.5)' }}
            >
              Jobs
            </Button>

            <Button
              component={RouterLink}
              to="/resumes"
              color="inherit"
              startIcon={<DescriptionIcon />}
              variant={isResumes ? 'outlined' : 'text'}
              size="small"
              sx={{ borderColor: 'rgba(255,255,255,0.5)' }}
            >
              Resumes
            </Button>

            <Button
              component={RouterLink}
              to="/applications"
              color="inherit"
              startIcon={<AssignmentTurnedInOutlinedIcon />}
              variant={isApplications ? 'outlined' : 'text'}
              size="small"
              sx={{ borderColor: 'rgba(255,255,255,0.5)' }}
            >
              Applications
            </Button>

            <Button
              component={RouterLink}
              to="/applied-jobs"
              color="inherit"
              startIcon={<CheckCircleOutlineIcon />}
              variant={isAppliedJobs ? 'outlined' : 'text'}
              size="small"
              sx={{ borderColor: 'rgba(255,255,255,0.5)' }}
            >
              Applied Jobs
            </Button>

            <Button
              component={RouterLink}
              to="/preferences"
              color="inherit"
              startIcon={<TuneIcon />}
              variant={isPreferences ? 'outlined' : 'text'}
              size="small"
              sx={{ borderColor: 'rgba(255,255,255,0.5)' }}
            >
              Preferences
            </Button>

          </Stack>

          <Chip
            label="Ready"
            color="success"
            size="small"
            sx={{ color: 'white', fontWeight: 600 }}
          />

        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Routes>
          <Route path="/" element={<DashboardOverviewPage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/resumes" element={<ResumeManagementPage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/applied-jobs" element={<AppliedJobsPage />} />
          <Route path="/preferences" element={<PreferencesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Container>
    </Box>
  );
}

export default App;
