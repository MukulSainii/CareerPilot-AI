import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import ApplicationsPage from '../pages/ApplicationsPage.jsx';
import * as applicationService from '../services/applicationService';
import * as jobService from '../services/jobService';
import * as resumeService from '../services/resumeService';

describe('ApplicationsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(jobService, 'fetchJobs').mockResolvedValue([]);
    vi.spyOn(resumeService, 'fetchResumes').mockResolvedValue([]);
    vi.spyOn(applicationService, 'fetchAuditLogs').mockResolvedValue([
      {
        id: 1,
        applicationId: 10,
        action: 'PREPARED',
        actionDetails: 'Prepared v1 for review.',
        createdAt: '2026-12-24T09:00:00Z',
      },
    ]);
  });

  it('displays pending application, opens preview, and triggers explicit approval', async () => {
    const sampleApp = {
      id: 10,
      jobId: 1,
      jobTitle: 'Java Full Stack Developer',
      companyName: 'Orbit Software',
      location: 'Pune',
      resumeId: 2,
      resumeFileName: 'resume_orbit.pdf',
      resumeIsOriginal: false,
      matchScore: 88,
      applicationStatus: 'PENDING_APPROVAL',
      approvalStatus: 'PENDING',
      applicationVersion: 1,
      preparedFields: { 'Full Name': 'Aarav Mehta', Email: 'aarav@example.com' },
      missingFields: [],
      preparationMode: 'MANUAL_APPLICATION_WORKFLOW',
    };

    vi.spyOn(applicationService, 'fetchApplications').mockResolvedValue([sampleApp]);
    const approveSpy = vi
      .spyOn(applicationService, 'approveApplication')
      .mockResolvedValue({
        ...sampleApp,
        applicationStatus: 'APPROVED',
        approvalStatus: 'APPROVED',
      });

    render(
      <MemoryRouter>
        <ApplicationsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Java Full Stack Developer')).toBeInTheDocument();
      expect(screen.getByText('Orbit Software')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Preview Java Full Stack Developer'));

    await waitFor(() => {
      expect(screen.getByText('Aarav Mehta')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Approve v1/i }));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith(10, {
        applicationVersion: 1,
        jobId: 1,
        reason: undefined,
      });
      expect(screen.getByText(/Explicitly approved for version v1/i)).toBeInTheDocument();
    });
  });

  it('shows exact missing fields with source labels on hover over the missing chip', async () => {
    vi.spyOn(applicationService, 'fetchApplications').mockResolvedValue([
      {
        id: 11,
        jobId: 2,
        jobTitle: 'Java Developer',
        companyName: 'TestCorp',
        resumeFileName: 'cv.pdf',
        resumeIsOriginal: true,
        matchScore: 80,
        applicationStatus: 'PENDING_APPROVAL',
        approvalStatus: 'PENDING',
        applicationVersion: 1,
        preparedFields: { 'Full Name': 'Aarav Mehta' },
        missingFields: ['Phone', 'Notice Period', 'Willing to relocate?'],
        missingFieldDetails: [
          { fieldName: 'Phone', source: 'RESUME', description: 'Missing in your uploaded resume.' },
          { fieldName: 'Notice Period', source: 'NAUKRI_PROFILE', description: 'Missing from your candidate / Naukri profile.' },
          { fieldName: 'Willing to relocate?', source: 'RECRUITER_QUESTION', description: 'Recruiter screening question.' },
        ],
      },
    ]);

    render(
      <MemoryRouter>
        <ApplicationsPage />
      </MemoryRouter>
    );

    const missingChip = await screen.findByText('3 missing');
    fireEvent.mouseOver(missingChip);

    await waitFor(() => {
      expect(screen.getAllByText(/Phone/).length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText(/Notice Period/).length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText(/Willing to relocate\?/).length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText(/Naukri Profile/).length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText(/Recruiter Question/).length).toBeGreaterThanOrEqual(2);
    });
  });

  it('allows selecting approved applications to open their job links', async () => {
    vi.spyOn(applicationService, 'fetchApplications').mockResolvedValue([
      {
        id: 21,
        jobId: 5,
        jobTitle: 'Approved Spring Boot Role',
        companyName: 'SkyNet Labs',
        jobUrl: 'https://www.naukri.com/job-listings-skynet-999',
        resumeFileName: 'cv.pdf',
        resumeIsOriginal: true,
        matchScore: 90,
        applicationStatus: 'APPROVED',
        approvalStatus: 'APPROVED',
        applicationVersion: 1,
        preparedFields: { 'Full Name': 'Aarav Mehta' },
        missingFields: [],
      },
    ]);

    render(
      <MemoryRouter>
        <ApplicationsPage />
      </MemoryRouter>
    );

    const checkbox = await screen.findByRole('checkbox', { name: 'Select Approved Spring Boot Role' });
    expect(checkbox).toBeEnabled();
    fireEvent.click(checkbox);

    await waitFor(() => {
      expect(checkbox).toBeChecked();
      expect(screen.getByRole('button', { name: /Open Selected Approved \(1\)/i })).toBeInTheDocument();
      const applyLink = screen.getByRole('link', { name: /Apply to Approved Spring Boot Role/i });
      expect(applyLink).toHaveAttribute('href', 'https://www.naukri.com/job-listings-skynet-999');
      expect(applyLink).toHaveAttribute('target', '_blank');
    });
  });

  it('auto-opens review and approval dialog when navigated with openApplicationId state', async () => {
    const pendingApp = {
      id: 42,
      jobId: 9,
      jobTitle: 'Senior Java Engineer',
      companyName: 'CloudScale',
      resumeFileName: 'cv.pdf',
      resumeIsOriginal: true,
      matchScore: 86,
      applicationStatus: 'PENDING_APPROVAL',
      approvalStatus: 'PENDING',
      applicationVersion: 1,
      preparedFields: { 'Full Name': 'Aarav Mehta' },
      missingFields: [],
      preparationMode: 'MANUAL_APPLICATION_WORKFLOW',
    };

    vi.spyOn(applicationService, 'fetchApplications').mockResolvedValue([pendingApp]);

    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/applications', state: { openApplicationId: 42, preparedApplication: pendingApp } },
        ]}
      >
        <ApplicationsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Senior Java Engineer \(v1\)/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Approve v1/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Reject$/i })).toBeInTheDocument();
    });
  });
});
