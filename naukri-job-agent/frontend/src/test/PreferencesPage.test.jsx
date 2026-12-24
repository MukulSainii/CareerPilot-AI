import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import PreferencesPage from '../pages/PreferencesPage.jsx';
import * as dashboardService from '../services/dashboardService';

describe('PreferencesPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads and saves user job preferences', async () => {
    vi.spyOn(dashboardService, 'fetchPreferences').mockResolvedValue({
      targetRoles: ['Java Developer'],
      skills: ['Java', 'Spring Boot'],
      preferredLocations: ['Pune', 'Remote'],
      minimumExperience: 3,
      maximumExperience: 5,
      minimumMatchScore: 70,
      approvalRequired: true,
      savedProfileAnswers: {},
    });
    const updateSpy = vi
      .spyOn(dashboardService, 'updatePreferences')
      .mockResolvedValue({});

    render(<PreferencesPage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Java Developer')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Java, Spring Boot')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Preferences/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({
        targetRoles: ['Java Developer'],
        skills: ['Java', 'Spring Boot'],
        preferredLocations: ['Pune', 'Remote'],
        minimumExperience: 3,
        maximumExperience: 5,
        minimumMatchScore: 70,
        approvalRequired: true,
        savedProfileAnswers: {},
      });
      expect(screen.getByText(/saved to MySQL/i)).toBeInTheDocument();
    });
  });
});
