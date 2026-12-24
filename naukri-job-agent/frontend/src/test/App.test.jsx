import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, it, expect } from 'vitest';
import App from '../App.jsx';
import * as healthService from '../services/healthService';
import * as dashboardService from '../services/dashboardService';

describe('App Dashboard', () => {
  it('renders backend and database status from /api/health', async () => {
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
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(
      screen.getByText('AI-Powered Naukri Job Application Agent')
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('naukri-job-agent-backend')).toBeInTheDocument();
      expect(screen.getByText('MySQL 8.0')).toBeInTheDocument();
    });
  });
});
