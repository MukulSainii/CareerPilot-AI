import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ThemeModeProvider } from '../contexts/ThemeContext';
import App from '../App.jsx';
import * as healthService from '../services/healthService';
import * as dashboardService from '../services/dashboardService';
import * as jobService from '../services/jobService';
import * as applicationService from '../services/applicationService';
import * as resumeService from '../services/resumeService';

describe('CareerPilot-AI App Dashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(jobService, 'fetchJobs').mockResolvedValue([]);
    vi.spyOn(jobService, 'fetchAnalyses').mockResolvedValue([]);
    vi.spyOn(applicationService, 'fetchApplications').mockResolvedValue([]);
    vi.spyOn(resumeService, 'fetchResumes').mockResolvedValue([]);
  });

  it('renders CareerPilot-AI shell, sidebar items, and backend status from /api/health', async () => {
    vi.spyOn(healthService, 'fetchHealthStatus').mockResolvedValue({
      status: 'UP',
      service: 'naukri-job-agent-backend',
      version: '0.1.0-SNAPSHOT',
      databaseStatus: 'UP',
      databaseProduct: 'MySQL 8.0',
      timestamp: '2026-12-23T18:00:00Z',
    });
    vi.spyOn(dashboardService, 'fetchDashboardSummary').mockResolvedValue({
      totalJobsFound: 5,
      matchingJobs: 3,
      shortlistedJobs: 3,
      pendingApprovals: 1,
      applicationsSubmitted: 1,
      rejectedApplications: 0,
      totalResumes: 2,
      minimumMatchScore: 70,
    });

    render(
      <ThemeModeProvider>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </ThemeModeProvider>
    );

    expect(screen.getAllByText('CareerPilot-AI').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Welcome back!')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('naukri-job-agent-backend')).toBeInTheDocument();
      expect(screen.getByText('MySQL 8.0')).toBeInTheDocument();
    });
  });
});
