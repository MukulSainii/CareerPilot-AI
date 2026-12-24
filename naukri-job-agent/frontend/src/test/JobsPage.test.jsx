import React from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import JobsPage from '../pages/JobsPage.jsx';
import * as jobService from '../services/jobService';
import * as applicationService from '../services/applicationService';

describe('JobsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(jobService, 'fetchAnalyses').mockResolvedValue([]);
  });

  it('lists saved jobs and opens job details dialog', async () => {
    vi.spyOn(jobService, 'fetchJobs').mockResolvedValue([
      {
        id: 1,
        title: 'Java Full Stack Developer',
        companyName: 'Acme Tech',
        location: 'Pune',
        experienceMin: 3,
        experienceMax: 5,
        salaryMin: 1200000,
        salaryMax: 1800000,
        jobDescription: 'Build Java, Spring Boot, and React applications.',
        jobUrl: 'https://www.naukri.com/job-listings-1234567890',
        postedDate: '2026-12-22',
        source: 'NAUKRI',
        extractedSkills: ['Java', 'Spring Boot', 'React'],
        createdAt: '2026-12-24T08:00:00Z',
      },
    ]);

    render(
      <MemoryRouter>
        <JobsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Java Full Stack Developer')).toBeInTheDocument();
      expect(screen.getByText('Acme Tech')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('View Java Full Stack Developer'));

    await waitFor(() => {
      expect(screen.getByText('Build Java, Spring Boot, and React applications.')).toBeInTheDocument();
      expect(screen.getByText('Spring Boot')).toBeInTheDocument();
    });
  });

  it('shows manual fallback message when Naukri browser search is disabled', async () => {
    vi.spyOn(jobService, 'fetchJobs').mockResolvedValue([]);
    vi.spyOn(jobService, 'searchJobs').mockResolvedValue({
      mode: 'MANUAL_FALLBACK',
      manualFallbackRequired: true,
      message: 'Automated browser search is disabled.',
      discoveredCount: 0,
      savedCount: 0,
      duplicateCount: 0,
      savedJobs: [],
    });

    render(
      <MemoryRouter>
        <JobsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/No jobs saved yet/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Search Naukri/i }));

    await waitFor(() => {
      expect(screen.getByText(/Automated browser search is disabled/i)).toBeInTheDocument();
    });
  });

  it('opens review state on /applications when preparing from match analysis popup', async () => {
    const sampleJob = {
      id: 7,
      title: 'Spring Boot Engineer',
      companyName: 'FinStack',
      location: 'Pune',
      experienceMin: 3,
      experienceMax: 5,
      jobDescription: 'Spring Boot and Microservices role.',
      source: 'NAUKRI',
      extractedSkills: ['Spring Boot'],
    };
    const sampleAnalysis = {
      jobId: 7,
      matchScore: 84,
      recommendation: 'STRONG_MATCH',
      experienceMatch: true,
      analysisSource: 'AI',
      matchingSkills: ['Spring Boot'],
      missingSkills: [],
      explanation: 'Strong backend alignment.',
    };
    const preparedApp = { id: 55, jobId: 7, jobTitle: 'Spring Boot Engineer', applicationVersion: 1 };

    vi.spyOn(jobService, 'fetchJobs').mockResolvedValue([sampleJob]);
    vi.spyOn(jobService, 'fetchAnalyses').mockResolvedValue([sampleAnalysis]);
    vi.spyOn(applicationService, 'prepareApplication').mockResolvedValue(preparedApp);

    function ApplicationsLocationProbe() {
      const loc = useLocation();
      return <div data-testid="nav-state">{JSON.stringify(loc.state)}</div>;
    }

    render(
      <MemoryRouter initialEntries={['/jobs']}>
        <Routes>
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/applications" element={<ApplicationsLocationProbe />} />
        </Routes>
      </MemoryRouter>
    );

    const badge = await screen.findByText(/84% • STRONG_MATCH/);
    fireEvent.click(badge);

    const prepareBtn = await screen.findByRole('button', { name: /Prepare & Review for Approval/i });
    fireEvent.click(prepareBtn);

    await waitFor(() => {
      expect(applicationService.prepareApplication).toHaveBeenCalledWith({ jobId: 7 });
      const navState = JSON.parse(screen.getByTestId('nav-state').textContent);
      expect(navState.openApplicationId).toBe(55);
    });
  });
});
