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
      expect(screen.getByRole('button', { name: /^Delete$/i })).toBeInTheDocument();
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

  it('clears restrictive filters and reloads all saved jobs after Naukri search discovers jobs', async () => {
    const fetchSpy = vi
      .spyOn(jobService, 'fetchJobs')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 99,
          title: 'Senior Backend Engineer - Java',
          companyName: 'CloudNine',
          location: 'Bengaluru',
          experienceMin: 3,
          experienceMax: 6,
          jobDescription: 'Java Spring Boot microservices',
          source: 'NAUKRI',
          extractedSkills: ['Java'],
        },
      ]);
    vi.spyOn(jobService, 'searchJobs').mockResolvedValue({
      mode: 'PLAYWRIGHT_PERMITTED',
      manualFallbackRequired: false,
      message: 'Discovered 10 job listing(s) via permitted browser session.',
      discoveredCount: 10,
      savedCount: 9,
      duplicateCount: 1,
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

    fireEvent.change(screen.getByLabelText(/Title \/ Role/i), {
      target: { value: 'Java Full Stack Developer' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Search Naukri/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenLastCalledWith({
        title: '',
        location: '',
        experience: '',
        source: '',
        postedWithinDays: '',
      });
      expect(screen.getByText('Senior Backend Engineer - Java')).toBeInTheDocument();
      expect(screen.getByText(/Filters were cleared so all saved jobs are visible below/i)).toBeInTheDocument();
    });
  });

  it('supports single and multi-select batch deletion with confirmation', async () => {
    const jobs = [
      {
        id: 1,
        title: 'Role One',
        companyName: 'Alpha Corp',
        location: 'Pune',
        jobDescription: 'Java',
        source: 'NAUKRI',
        extractedSkills: [],
      },
      {
        id: 2,
        title: 'Role Two',
        companyName: 'Beta Corp',
        location: 'Remote',
        jobDescription: 'Spring Boot',
        source: 'NAUKRI',
        extractedSkills: [],
      },
    ];
    vi.spyOn(jobService, 'fetchJobs')
      .mockResolvedValueOnce(jobs)
      .mockResolvedValueOnce([jobs[1]])
      .mockResolvedValueOnce([]);
    const deleteSpy = vi.spyOn(jobService, 'deleteJob').mockResolvedValue();
    const batchDeleteSpy = vi.spyOn(jobService, 'batchDeleteJobs').mockResolvedValue({
      requestedCount: 1,
      deletedCount: 1,
      skippedCount: 0,
      deletedIds: [2],
      messages: [],
    });

    render(
      <MemoryRouter>
        <JobsPage />
      </MemoryRouter>
    );

    const deleteFirstBtn = await screen.findByLabelText('Delete Role One');
    fireEvent.click(deleteFirstBtn);

    fireEvent.click(await screen.findByRole('button', { name: /Confirm Delete/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(1);
    });

    const checkboxTwo = await screen.findByRole('checkbox', { name: 'Select Role Two' });
    fireEvent.click(checkboxTwo);
    fireEvent.click(screen.getByRole('button', { name: /Delete Selected \(1\)/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Confirm Delete/i }));

    await waitFor(() => {
      expect(batchDeleteSpy).toHaveBeenCalledWith([2]);
      expect(screen.getByText(/Deleted 1 selected job\(s\)/i)).toBeInTheDocument();
    });
  });

  it('hides already-applied jobs from the search listing so they only appear on Applied Jobs', async () => {
    vi.spyOn(jobService, 'fetchJobs').mockResolvedValue([
      {
        id: 10,
        title: 'Applied Java Role',
        companyName: 'AlreadyApplied Inc',
        location: 'Pune',
        jobDescription: 'Java Spring Boot',
        source: 'NAUKRI',
        extractedSkills: [],
      },
      {
        id: 11,
        title: 'Open Java Role',
        companyName: 'FreshCorp',
        location: 'Bangalore',
        jobDescription: 'Java Spring Boot',
        source: 'NAUKRI',
        extractedSkills: [],
      },
    ]);
    vi.spyOn(applicationService, 'fetchApplications').mockResolvedValue([
      {
        id: 500,
        jobId: 10,
        applicationStatus: 'APPLIED',
        updatedAt: '2026-12-28T10:00:00Z',
      },
    ]);

    render(
      <MemoryRouter>
        <JobsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Open Java Role')).toBeInTheDocument();
      expect(screen.queryByText('Applied Java Role')).not.toBeInTheDocument();
    });
  });
});
