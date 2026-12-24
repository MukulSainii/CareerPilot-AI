import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import ResumeManagementPage from '../pages/ResumeManagementPage.jsx';
import * as resumeService from '../services/resumeService';

describe('ResumeManagementPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists uploaded resumes and opens detail dialog', async () => {
    vi.spyOn(resumeService, 'fetchResumes').mockResolvedValue([
      {
        id: 1,
        originalFileName: 'rahul_resume.pdf',
        resumeType: 'PDF',
        isOriginal: true,
        versionNumber: 1,
        extractedText: 'Rahul Sharma\nSkills\nJava, Spring Boot',
        parsedData: {
          name: 'Rahul Sharma',
          email: 'rahul@example.com',
          phone: '+91 9876543210',
          technicalSkills: ['Java', 'Spring Boot'],
          experience: ['Java Developer at Acme'],
          projects: [],
          education: ['B.Tech CS'],
          certifications: [],
        },
        createdAt: '2026-12-24T06:00:00Z',
      },
    ]);

    render(<ResumeManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('rahul_resume.pdf')).toBeInTheDocument();
      expect(screen.getByText('v1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('View rahul_resume.pdf'));

    await waitFor(() => {
      expect(screen.getByText('Rahul Sharma')).toBeInTheDocument();
      expect(screen.getByText('rahul@example.com')).toBeInTheDocument();
      expect(screen.getByText('Java Developer at Acme')).toBeInTheDocument();
    });
  });

  it('rejects unsupported file extension before uploading', async () => {
    vi.spyOn(resumeService, 'fetchResumes').mockResolvedValue([]);
    const uploadSpy = vi.spyOn(resumeService, 'uploadResume');

    render(<ResumeManagementPage />);

    await waitFor(() => {
      expect(screen.getByText(/No resumes uploaded yet/i)).toBeInTheDocument();
    });

    const input = screen.getByTestId('resume-file-input');
    const txtFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [txtFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Only PDF and DOCX resume files are supported/i)).toBeInTheDocument();
    });
    expect(uploadSpy).not.toHaveBeenCalled();
  });
});
