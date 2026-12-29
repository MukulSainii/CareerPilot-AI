import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import JobsPage from '../pages/JobsPage.jsx';
import * as jobService from '../services/jobService';
import * as linkedinService from '../services/linkedinService';
import * as applicationService from '../services/applicationService';

describe('LinkedIn discovery integration in JobsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(jobService, 'fetchJobs').mockResolvedValue([]);
    vi.spyOn(jobService, 'fetchAnalyses').mockResolvedValue([]);
    vi.spyOn(applicationService, 'fetchApplications').mockResolvedValue([]);
    vi.spyOn(linkedinService, 'fetchLinkedInCapabilities').mockResolvedValue({
      providerId: 'none',
      providerDisplayName: 'Authorized Search API (Not Configured)',
      configured: false,
      liveSearchAvailable: false,
      supportsSearchTypePosts: true,
      supportsSearchTypeJobs: false,
      supportsDateFilter: false,
      supportsCustomDateRange: false,
      supportsPostedByFilter: false,
      supportedPostedByValues: ['ANYONE'],
      supportsLocationFilter: true,
      supportsNativeExperienceFilter: false,
      experienceAppliedAsPostFilter: true,
      configurationHint: 'Configure GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX, SERPAPI_API_KEY, or TAVILY_API_KEY.',
    });
    vi.spyOn(linkedinService, 'fetchLinkedInConfigurations').mockResolvedValue([
      {
        id: 1,
        name: 'Default Java Hiring Posts',
        booleanQuery: '("Java Developer" OR "Spring Boot Developer") AND Hiring',
        searchType: 'POSTS',
        datePosted: 'PAST_WEEK',
        postedBy: 'ANYONE',
        locations: ['India'],
      },
    ]);
    vi.spyOn(linkedinService, 'fetchLinkedInOpportunities').mockResolvedValue([
      {
        id: 11,
        hiringPostId: 2,
        jobId: 101,
        jobTitle: 'Java Full Stack Developer',
        companyName: 'CloudNova',
        location: 'Pune',
        experienceMin: 3,
        experienceMax: 5,
        workMode: 'HYBRID',
        requiredSkills: ['Java', 'Spring Boot', 'React'],
        source: 'LINKEDIN',
        postedDate: '2026-12-28',
        shortlisted: false,
        originalPostUrl: 'https://www.linkedin.com/posts/demo-activity-1234567890',
        postAuthor: 'Priya Nair',
        recruiter: {
          name: 'Priya Nair',
          email: 'talent@cloudnova.in',
          phone: null,
          designation: 'Technical Recruiter',
        },
        matchScore: 86,
        recommendation: 'SHORTLIST',
      },
    ]);
  });

  it('switches to LinkedIn panel from Source dropdown and renders extracted contact details with missing phone as Not Available', async () => {
    render(
      <MemoryRouter>
        <JobsPage />
      </MemoryRouter>
    );

    const sourceSelect = await screen.findByLabelText(/Source/i);
    fireEvent.mouseDown(sourceSelect);
    const linkedInOption = await screen.findByRole('option', { name: 'LinkedIn' });
    fireEvent.click(linkedInOption);

    await waitFor(() => {
      expect(screen.getByText(/LinkedIn Hiring Posts Discovery/i)).toBeInTheDocument();
      expect(screen.getByText(/Live Search API Not Configured/i)).toBeInTheDocument();
      expect(screen.getByText('Java Full Stack Developer')).toBeInTheDocument();
      expect(screen.getByText(/Email: talent@cloudnova.in/i)).toBeInTheDocument();
      expect(screen.getByText(/Phone: Not Available/i)).toBeInTheDocument();
      expect(screen.getByText(/86% • SHORTLIST/i)).toBeInTheDocument();
    });

    // Open details modal and verify recruiter contact section
    fireEvent.click(screen.getByLabelText('View details for Java Full Stack Developer'));
    await waitFor(() => {
      expect(screen.getByText(/Recruiter Contact Details/i)).toBeInTheDocument();
      expect(screen.getByText(/Manual review before applying/i)).toBeInTheDocument();
    });
  });
});
