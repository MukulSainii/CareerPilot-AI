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
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import TuneIcon from '@mui/icons-material/Tune';
import { fetchPreferences, updatePreferences } from '../services/dashboardService';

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
      if (noticePeriod.trim()) updatedAnswers['Notice Period'] = noticePeriod.trim();
      else delete updatedAnswers['Notice Period'];
      if (currentCtc.trim()) updatedAnswers['Current CTC'] = currentCtc.trim();
      else delete updatedAnswers['Current CTC'];
      if (expectedCtc.trim()) updatedAnswers['Expected CTC'] = expectedCtc.trim();
      else delete updatedAnswers['Expected CTC'];
      if (phone.trim()) updatedAnswers['Phone'] = phone.trim();
      else delete updatedAnswers['Phone'];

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
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'center', py: 6 }}>
        <CircularProgress size={24} />
        <Typography color="text.secondary">Loading preferences...</Typography>
      </Stack>
    );
  }

  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardContent>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
          <TuneIcon color="primary" />
          <Typography variant="h6" fontWeight={600}>
            Job Search & Matching Preferences
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" mb={2}>
          Stored in MySQL and used across job search defaults, deterministic match scoring, and
          resume customization thresholds.
        </Typography>
        <Divider sx={{ mb: 3 }} />

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSave}>
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Target Roles (comma-separated)"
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
                label="Minimum Match Score (%)"
                type="number"
                required
                fullWidth
                slotProps={{ htmlInput: { min: 0, max: 100 } }}
                value={minimumMatchScore}
                onChange={(e) => setMinimumMatchScore(e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Divider sx={{ my: 1 }} />
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>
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
                    label="Expected CTC"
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
