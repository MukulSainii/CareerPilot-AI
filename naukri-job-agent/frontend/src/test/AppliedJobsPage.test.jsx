import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AppliedJobsPage from '../pages/AppliedJobsPage.jsx';
import * as applicationService from '../services/applicationService';

describe('AppliedJobsPage', () => {
  const sampleApplied = {
    id: 101,
    jobId: 12,
    jobTitle: 'Java Backend Engineer',
    companyName: 'Orbit Systems',
    location: 'Pune',
    experienceMin: 3,
    experienceMax: 6,
    salaryMin: 1400000,
    salaryMax: 2200000,
    jobDescription: 'Build resilient Spring Boot APIs.',
    jobUrl: 'https://www.naukri.com/job-listings-orbit-101',
    companyCareerUrl: null,
    applicationStatus: 'APPLIED',
    applicationType: 'DIRECT_APPLY',
    applicationMethod: 'AI_AGENT',
    trackingStatus: 'APPLIED',
    trackingNotes: 'Submitted cleanly.',
    appliedAt: '2026-12-24T10:00:00Z',
    submissionReference: 'NAUKRI-101',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(applicationService, 'fetchAppliedApplications').mockResolvedValue([sampleApplied]);
    vi.spyOn(applicationService, 'fetchStatusHistory').mockResolvedValue([
      {
        id: 1,
        applicationId: 101,
        previousStatus: null,
        newStatus: 'APPLIED',
        updatedBy: 'AI Agent',
        updatedAt: '2026-12-24T10:00:00Z',
        notes: 'Submitted cleanly.',
      },
    ]);
  });

  it('renders applied jobs table and opens details with status history', async () => {
    render(
      <MemoryRouter>
        <AppliedJobsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Orbit Systems')).toBeInTheDocument();
      expect(screen.getByText('Java Backend Engineer')).toBeInTheDocument();
      expect(screen.getByText('3–6 yrs')).toBeInTheDocument();
      expect(screen.getByText('Direct Apply')).toBeInTheDocument();
      expect(screen.getByText('AI Agent')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('View details for Java Backend Engineer'));

    await waitFor(() => {
      expect(screen.getByText('Build resilient Spring Boot APIs.')).toBeInTheDocument();
      expect(screen.getByText(/₹14L – ₹22L/)).toBeInTheDocument();
      expect(screen.getByText(/Application Status History \(1\)/i)).toBeInTheDocument();
    });
  });

  it('allows user to manually update tracking status without re-applying', async () => {
    const updateSpy = vi
      .spyOn(applicationService, 'updateTrackingStatus')
      .mockResolvedValue({
        ...sampleApplied,
        trackingStatus: 'APPLICATION_VIEWED',
        trackingNotes: 'Recruiter viewed my application',
      });

    render(
      <MemoryRouter>
        <AppliedJobsPage />
      </MemoryRouter>
    );

    const editButton = await screen.findByLabelText('Update status for Java Backend Engineer');
    fireEvent.click(editButton);

    await waitFor(() => {
      expect(screen.getByText('Update Tracking Status')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Notes \(optional\)/i), {
      target: { value: 'Recruiter viewed my application' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Status Update/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(101, {
        trackingStatus: 'APPLICATION_VIEWED',
        notes: 'Recruiter viewed my application',
        updatedBy: 'User',
      });
    });
  });
});
