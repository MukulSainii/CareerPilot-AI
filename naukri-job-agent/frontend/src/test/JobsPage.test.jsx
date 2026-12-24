import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import JobsPage from '../pages/JobsPage.jsx';
import * as jobService from '../services/jobService';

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
});
