import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FormControlLabel,
  Grid,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import TuneIcon from '@mui/icons-material/Tune';
import { fetchPreferences, updatePreferences } from '../services/dashboardService';
import LoadingState from '../components/LoadingState';

function PreferencesPage() {
  const [targetRolesText, setTargetRolesText] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [locationsText, setLocationsText] = useState('');
  const [minimumExperience, setMinimumExperience] = useState(3);
  const [maximumExperience, setMaximumExperience] = useState(5);
  const [minimumMatchScore, setMinimumMatchScore] = useState(70);
  const [approvalRequired, setApprovalRequired] = useState(true);
  const [noticePeriod, setNoticePeriod] = useState('');
  const [currentCtc, setCurrentCtc] = useState('');
  const [expectedCtc, setExpectedCtc] = useState('');
  const [phone, setPhone] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [savedProfileAnswers, setSavedProfileAnswers] = useState({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPreferences();
      setTargetRolesText((data.targetRoles || []).join(', '));
      setSkillsText((data.skills || []).join(', '));
      setLocationsText((data.preferredLocations || []).join(', '));
      setMinimumExperience(data.minimumExperience ?? 0);
      setMaximumExperience(data.maximumExperience ?? 10);
      setMinimumMatchScore(data.minimumMatchScore ?? 70);
      setApprovalRequired(data.approvalRequired ?? true);
      const saved = data.savedProfileAnswers || {};
      setSavedProfileAnswers(saved);
      setNoticePeriod(saved['Notice Period'] || '');
      setCurrentCtc(saved['Current CTC'] || '');
      setExpectedCtc(saved['Expected CTC'] || '');
      setPhone(saved['Phone'] || '');
      setEmploymentType(saved['Employment Type'] || '');
      setWorkMode(saved['Work Mode'] || '');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load preferences.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const splitCsv = (text) =>
    text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updatedAnswers = { ...savedProfileAnswers };
      const assign = (key, val) => {
        if (val && val.trim()) updatedAnswers[key] = val.trim();
        else delete updatedAnswers[key];
      };
      assign('Notice Period', noticePeriod);
      assign('Current CTC', currentCtc);
      assign('Expected CTC', expectedCtc);
      assign('Phone', phone);
      assign('Employment Type', employmentType);
      assign('Work Mode', workMode);

      await updatePreferences({
        targetRoles: splitCsv(targetRolesText),
        skills: splitCsv(skillsText),
        preferredLocations: splitCsv(locationsText),
        minimumExperience: Number(minimumExperience),
        maximumExperience: Number(maximumExperience),
        minimumMatchScore: Number(minimumMatchScore),
        approvalRequired: Boolean(approvalRequired),
        savedProfileAnswers: updatedAnswers,
      });
      setSavedProfileAnswers(updatedAnswers);
      setSuccess('Job preferences and reusable auto-fill details saved to MySQL.');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <LoadingState variant="table" rows={6} />
      </Card>
    );
  }

  return (
    <Card>
      <CardContent sx={{ p: 3 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 0.75 }}>
          <TuneIcon color="primary" />
          <Typography variant="h5" fontWeight={700}>
            Job Search & Matching Preferences
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" mb={2.5}>
          Persisted in MySQL and used across job search defaults, AI match scoring, resume
          customization thresholds, and automatic form field preparation.
        </Typography>
        <Divider sx={{ mb: 3 }} />

        {error && (
          <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2.5 }} onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSave}>
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Target Roles / Job Titles (comma-separated)"
                required
                fullWidth
                value={targetRolesText}
                onChange={(e) => setTargetRolesText(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Technical Skills (comma-separated)"
                required
                multiline
                rows={2}
                fullWidth
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Preferred Locations (comma-separated)"
                required
                fullWidth
                value={locationsText}
                onChange={(e) => setLocationsText(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Minimum Experience (yrs)"
                type="number"
                required
                fullWidth
                slotProps={{ htmlInput: { min: 0, max: 50 } }}
                value={minimumExperience}
                onChange={(e) => setMinimumExperience(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Maximum Experience (yrs)"
                type="number"
                required
                fullWidth
                slotProps={{ htmlInput: { min: 0, max: 50 } }}
                value={maximumExperience}
                onChange={(e) => setMaximumExperience(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Minimum AI Match Score (%)"
                type="number"
                required
                fullWidth
                slotProps={{ htmlInput: { min: 0, max: 100 } }}
                value={minimumMatchScore}
                onChange={(e) => setMinimumMatchScore(e.target.value)}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Preferred Employment Type"
                fullWidth
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
              >
                <MenuItem value="">Any</MenuItem>
                <MenuItem value="Full-time">Full-time</MenuItem>
                <MenuItem value="Part-time">Part-time</MenuItem>
                <MenuItem value="Contract">Contract</MenuItem>
                <MenuItem value="Internship">Internship</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Preferred Work Mode"
                fullWidth
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
              >
                <MenuItem value="">Any</MenuItem>
                <MenuItem value="Remote">Remote</MenuItem>
                <MenuItem value="Hybrid">Hybrid</MenuItem>
                <MenuItem value="On-site">On-site</MenuItem>
              </TextField>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Divider sx={{ my: 1 }} />
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                Saved Auto-Fill Profile Answers (Reused Across All Future Jobs)
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                Entered once here or on any job application — automatically filled into every future
                job opening so you never retype them.
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <TextField
                    label="Notice Period"
                    placeholder="e.g. 30 days"
                    fullWidth
                    value={noticePeriod}
                    onChange={(e) => setNoticePeriod(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <TextField
                    label="Current CTC"
                    placeholder="e.g. 12 LPA"
                    fullWidth
                    value={currentCtc}
                    onChange={(e) => setCurrentCtc(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <TextField
                    label="Expected Salary / CTC"
                    placeholder="e.g. 18 LPA"
                    fullWidth
                    value={expectedCtc}
                    onChange={(e) => setExpectedCtc(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <TextField
                    label="Phone"
                    placeholder="e.g. +91 9876543210"
                    fullWidth
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Grid>
              </Grid>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={approvalRequired}
                    onChange={(e) => setApprovalRequired(e.target.checked)}
                  />
                }
                label="Require explicit human approval before submitting every application (backend always enforces approval)"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Button
                type="submit"
                variant="contained"
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </Button>
            </Grid>
          </Grid>
        </Box>
      </CardContent>
    </Card>
  );
}

export default PreferencesPage;
