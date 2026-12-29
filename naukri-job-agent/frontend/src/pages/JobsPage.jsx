import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  Link,
  MenuItem,
  Pagination,
  Stack,
  TablePagination,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import GridViewOutlinedIcon from '@mui/icons-material/GridViewOutlined';
import LoginIcon from '@mui/icons-material/Login';
import PlaylistAddCheckIcon from '@mui/icons-material/PlaylistAddCheck';
import SearchIcon from '@mui/icons-material/Search';
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined';
import WorkOutlineOutlinedIcon from '@mui/icons-material/WorkOutlineOutlined';
import {
  analyzeJob,
  batchDeleteJobs,
  deleteJob,
  fetchAnalyses,
  fetchJobs,
  importJob,
  openBrowserLogin,
  searchJobs,
} from '../services/jobService';
import {
  analyzeLinkedInPost,
  deleteLinkedInConfiguration,
  deleteLinkedInOpportunity,
  fetchLinkedInCapabilities,
  fetchLinkedInConfigurations,
  fetchLinkedInOpportunities,
  importLinkedInPost,
  saveLinkedInConfiguration,
  searchLinkedInPosts,
  toggleLinkedInOpportunityShortlist,
} from '../services/linkedinService';
import {
  batchPrepareApplications,
  fetchApplications,
  prepareApplication,
} from '../services/applicationService';
import { useAppData } from '../contexts/AppDataContext';
import JobCard from '../components/JobCard';
import JobTable from '../components/JobTable';
import LinkedInSearchPanel, { DEFAULT_LINKEDIN_QUERY } from '../components/LinkedInSearchPanel';
import LinkedInOpportunityList from '../components/LinkedInOpportunityList';
import MatchScoreIndicator from '../components/MatchScoreIndicator';
import StatusBadge from '../components/StatusBadge';
import ConfirmationDialog from '../components/ConfirmationDialog';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { getLatestApplicationsByJobMap } from '../utils/analyticsHelpers';
import { formatExperience, formatSalary, isExternalJob } from '../utils/applicationFormatters';

const EMPTY_IMPORT_FORM = {
  title: '',
  companyName: '',
  location: '',
  experienceMin: '',
  experienceMax: '',
  salaryMin: '',
  salaryMax: '',
  jobUrl: '',
  postedDate: '',
  source: '',
  jobDescription: '',
};

const EMPTY_FILTERS = {
  title: '',
  location: '',
  experience: '',
  source: '',
  postedWithinDays: '',
};

const EMPTY_LINKEDIN_QUERY = {
  booleanQuery: DEFAULT_LINKEDIN_QUERY,
  searchType: 'POSTS',
  contentType: 'ALL',
  datePosted: 'PAST_WEEK',
  postedBy: 'ANYONE',
  locations: ['India'],
  experiencePreset: 'Any',
  experienceMin: '',
  experienceMax: '',
};

function JobsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshShellData } = useAppData();

  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [clientFilters, setClientFilters] = useState({
    company: '',
    skill: '',
    minSalary: '',
    minMatch: '',
    applicationType: '',
  });
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('table');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const [searching, setSearching] = useState(false);
  const [openingLogin, setOpeningLogin] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importForm, setImportForm] = useState(EMPTY_IMPORT_FORM);
  const [importError, setImportError] = useState(null);

  const [selectedJob, setSelectedJob] = useState(null);
  const [analysesByJobId, setAnalysesByJobId] = useState({});
  const [analyzingJobId, setAnalyzingJobId] = useState(null);
  const [analyzingAll, setAnalyzingAll] = useState(false);
  const [preparingJobId, setPreparingJobId] = useState(null);
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [batchPreparing, setBatchPreparing] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // LinkedIn Hiring Posts state
  const [linkedInQuery, setLinkedInQuery] = useState(EMPTY_LINKEDIN_QUERY);
  const [linkedInCapabilities, setLinkedInCapabilities] = useState(null);
  const [linkedInConfigs, setLinkedInConfigs] = useState([]);
  const [linkedInOpportunities, setLinkedInOpportunities] = useState([]);
  const [linkedInSearching, setLinkedInSearching] = useState(false);
  const [linkedInLoading, setLinkedInLoading] = useState(false);
  const [analyzingOppId, setAnalyzingOppId] = useState(null);
  const [preparingOppId, setPreparingOppId] = useState(null);
  const [selectedOpportunity, setSelectedOpportunity] = useState(null);
  const [linkedInPage, setLinkedInPage] = useState(0);
  const [linkedInRowsPerPage, setLinkedInRowsPerPage] = useState(10);

  const isLinkedInMode = filters.source === 'LINKEDIN';
  const appsByJobId = useMemo(() => getLatestApplicationsByJobMap(applications), [applications]);
  const appliedJobIds = useMemo(() => {
    const ids = new Set();
    Object.values(appsByJobId).forEach((app) => {
      if (app?.jobId != null && app.applicationStatus === 'APPLIED') {
        ids.add(app.jobId);
      }
    });
    return ids;
  }, [appsByJobId]);
  const visibleLinkedInOpportunities = useMemo(
    () => linkedInOpportunities.filter((opp) => !(opp.jobId && appliedJobIds.has(opp.jobId))),
    [linkedInOpportunities, appliedJobIds]
  );
  const paginatedLinkedInOpportunities = useMemo(
    () =>
      visibleLinkedInOpportunities.slice(
        linkedInPage * linkedInRowsPerPage,
        linkedInPage * linkedInRowsPerPage + linkedInRowsPerPage
      ),
    [visibleLinkedInOpportunities, linkedInPage, linkedInRowsPerPage]
  );
  const linkedInOppByJobId = useMemo(() => {
    const map = {};
    linkedInOpportunities.forEach((opp) => {
      if (opp.jobId) map[opp.jobId] = opp;
    });
    return map;
  }, [linkedInOpportunities]);

  const loadLinkedInData = useCallback(async (overrideFilters = null) => {
    setLinkedInLoading(true);
    try {
      const oppFilters = overrideFilters || {};
      const [caps, configs, opps] = await Promise.all([
        fetchLinkedInCapabilities().catch(() => null),
        fetchLinkedInConfigurations().catch(() => []),
        fetchLinkedInOpportunities(oppFilters).catch(() => []),
      ]);
      if (caps) setLinkedInCapabilities(caps);
      setLinkedInConfigs(Array.isArray(configs) ? configs : []);
      setLinkedInOpportunities(Array.isArray(opps) ? opps : []);
      setLinkedInPage(0);
    } finally {
      setLinkedInLoading(false);
    }
  }, []);

  const loadJobs = useCallback(
    async (activeFilters = EMPTY_FILTERS) => {
      setLoading(true);
      setError(null);
      try {
        const [jobsData, analysesData, appsData] = await Promise.all([
          fetchJobs(activeFilters),
          fetchAnalyses().catch(() => []),
          fetchApplications().catch(() => []),
        ]);
        const normalizedJobs = Array.isArray(jobsData) ? jobsData : [];
        setJobs(normalizedJobs);
        setApplications(Array.isArray(appsData) ? appsData : []);
        setSelectedJobIds((prev) =>
          prev.filter((id) => normalizedJobs.some((j) => j.id === id))
        );
        const mapped = {};
        if (Array.isArray(analysesData)) {
          analysesData.forEach((item) => {
            if (!mapped[item.jobId]) {
              mapped[item.jobId] = item;
            }
          });
        }
        setAnalysesByJobId(mapped);
        setPage(0);
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to load jobs.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const query = searchParams.get('q') || '';
    if (query) {
      const next = { ...EMPTY_FILTERS, title: query };
      setFilters(next);
      loadJobs(next);
    } else {
      loadJobs(EMPTY_FILTERS);
    }
    loadLinkedInData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Apply client-side refinement filters & sorting (exclude already-applied jobs — they live on Applied Jobs)
  const processedJobs = useMemo(() => {
    let list = jobs.filter((j) => !appliedJobIds.has(j.id));

    if (clientFilters.company.trim()) {
      const c = clientFilters.company.trim().toLowerCase();
      list = list.filter((j) => (j.companyName || '').toLowerCase().includes(c));
    }
    if (clientFilters.skill.trim()) {
      const s = clientFilters.skill.trim().toLowerCase();
      list = list.filter(
        (j) =>
          (j.extractedSkills || []).some((sk) => sk.toLowerCase().includes(s)) ||
          (j.jobDescription || '').toLowerCase().includes(s)
      );
    }
    if (clientFilters.minSalary !== '') {
      const minSal = Number(clientFilters.minSalary);
      if (Number.isFinite(minSal) && minSal > 0) {
        list = list.filter((j) => (j.salaryMax ?? j.salaryMin ?? 0) >= minSal);
      }
    }
    if (clientFilters.minMatch !== '') {
      const minM = Number(clientFilters.minMatch);
      list = list.filter((j) => (analysesByJobId[j.id]?.matchScore ?? -1) >= minM);
    }
    if (clientFilters.applicationType === 'AI_APPLY') {
      list = list.filter((j) => !isExternalJob(j, appsByJobId[j.id]));
    } else if (clientFilters.applicationType === 'EXTERNAL') {
      list = list.filter((j) => isExternalJob(j, appsByJobId[j.id]));
    }

    list.sort((a, b) => {
      if (sortBy === 'match_desc') {
        return (analysesByJobId[b.id]?.matchScore ?? -1) - (analysesByJobId[a.id]?.matchScore ?? -1);
      }
      if (sortBy === 'salary_desc') {
        return (b.salaryMax ?? b.salaryMin ?? 0) - (a.salaryMax ?? a.salaryMin ?? 0);
      }
      if (sortBy === 'title_asc') {
        return (a.title || '').localeCompare(b.title || '');
      }
      return new Date(b.createdAt || b.postedDate || 0) - new Date(a.createdAt || a.postedDate || 0);
    });

    return list;
  }, [jobs, appliedJobIds, clientFilters, sortBy, analysesByJobId, appsByJobId]);

  const paginatedJobs = useMemo(
    () => processedJobs.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [processedJobs, page, rowsPerPage]
  );

  const allJobsSelected =
    processedJobs.length > 0 && processedJobs.every((j) => selectedJobIds.includes(j.id));
  const someJobsSelected =
    processedJobs.some((j) => selectedJobIds.includes(j.id)) && !allJobsSelected;

  const toggleSelectAllJobs = () => {
    if (allJobsSelected) {
      setSelectedJobIds([]);
    } else {
      setSelectedJobIds(processedJobs.map((j) => j.id));
    }
  };

  const toggleSelectJob = (jobId) => {
    setSelectedJobIds((prev) =>
      prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId]
    );
  };

  const handleManualLogin = async () => {
    setOpeningLogin(true);
    setError(null);
    setInfoMessage(null);
    try {
      const result = await openBrowserLogin();
      setInfoMessage(result.message);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not open manual login browser.');
    } finally {
      setOpeningLogin(false);
    }
  };

  const handleBatchPrepare = async () => {
    if (selectedJobIds.length === 0) return;
    setBatchPreparing(true);
    setError(null);
    try {
      const result = await batchPrepareApplications({ jobIds: selectedJobIds });
      setSelectedJobIds([]);
      setInfoMessage(
        `Prepared ${result.succeededCount} job(s) for batch review (${result.skippedCount} skipped).`
      );
      refreshShellData();
      navigate('/applications');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Batch prepare failed.');
    } finally {
      setBatchPreparing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setInfoMessage(null);
    try {
      if (deleteTarget.mode === 'single') {
        const job = deleteTarget.job;
        await deleteJob(job.id);
        setSelectedJobIds((prev) => prev.filter((id) => id !== job.id));
        if (selectedJob?.id === job.id) setSelectedJob(null);
        setInfoMessage(`Deleted "${job.title}" at "${job.companyName}" from your job listing.`);
      } else if (deleteTarget.mode === 'linkedin') {
        const opp = deleteTarget.opportunity;
        await deleteLinkedInOpportunity(opp.id);
        if (selectedOpportunity?.id === opp.id) setSelectedOpportunity(null);
        setLinkedInOpportunities((prev) => prev.filter((item) => item.id !== opp.id));
        setInfoMessage(`Deleted LinkedIn result "${opp.jobTitle}".`);
        setDeleteTarget(null);
        await loadJobs(filters);
        refreshShellData();
        return;
      } else {
        const ids = deleteTarget.jobIds;
        const result = await batchDeleteJobs(ids);
        const deletedSet = new Set(result.deletedIds || []);
        setSelectedJobIds((prev) => prev.filter((id) => !deletedSet.has(id)));
        if (selectedJob && deletedSet.has(selectedJob.id)) setSelectedJob(null);
        const skipNote =
          result.skippedCount > 0 && result.messages?.length > 0
            ? ` (${result.skippedCount} skipped — already applied jobs cannot be deleted.)`
            : '';
        setInfoMessage(`Deleted ${result.deletedCount} selected job(s).${skipNote}`);
      }
      setDeleteTarget(null);
      await loadJobs(filters);
      refreshShellData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete job(s).');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleAnalyzeAll = async () => {
    const unanalyzed = jobs.filter((job) => !analysesByJobId[job.id]);
    if (unanalyzed.length === 0) {
      setInfoMessage('All listed jobs are already analyzed.');
      return;
    }
    setAnalyzingAll(true);
    setError(null);
    let completed = 0;
    try {
      for (const job of unanalyzed) {
        setAnalyzingJobId(job.id);
        const result = await analyzeJob(job.id);
        setAnalysesByJobId((prev) => ({ ...prev, [job.id]: result }));
        completed += 1;
      }
      setInfoMessage(
        `Analyzed ${completed} job(s). Click any match badge to review details or prepare an application.`
      );
      refreshShellData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Stopped analyzing — upload a resume first if missing.'
      );
    } finally {
      setAnalyzingJobId(null);
      setAnalyzingAll(false);
    }
  };

  const handleAnalyzeJob = async (job) => {
    setAnalyzingJobId(job.id);
    setError(null);
    try {
      const result = await analyzeJob(job.id);
      setAnalysesByJobId((prev) => ({ ...prev, [job.id]: result }));
      setSelectedAnalysis({ job, analysis: result });
      refreshShellData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to analyze job.');
    } finally {
      setAnalyzingJobId(null);
    }
  };

  const handlePrepareApplication = async (job) => {
    setPreparingJobId(job.id);
    setError(null);
    try {
      const prepared = await prepareApplication({ jobId: job.id });
      setSelectedAnalysis(null);
      refreshShellData();
      navigate('/applications', {
        state: {
          openApplicationId: prepared?.id,
          preparedApplication: prepared,
        },
      });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to prepare application.');
    } finally {
      setPreparingJobId(null);
    }
  };

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    loadJobs(filters);
  };

  const handleResetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setClientFilters({
      company: '',
      skill: '',
      minSalary: '',
      minMatch: '',
      applicationType: '',
    });
    setSortBy('newest');
    loadJobs(EMPTY_FILTERS);
  };

  const toPostedWithinDays = (datePosted) => {
    switch (datePosted) {
      case 'PAST_24H':
        return 1;
      case 'PAST_WEEK':
        return 7;
      case 'PAST_MONTH':
        return 30;
      default:
        return undefined;
    }
  };

  const buildLinkedInOppFilters = (state = linkedInQuery, overrideContentType, overrideDatePosted) => {
    const cType = overrideContentType ?? state.contentType ?? 'ALL';
    const dPosted = overrideDatePosted ?? state.datePosted;
    return {
      contentType: cType && cType !== 'ALL' ? cType : undefined,
      postedWithinDays: toPostedWithinDays(dPosted),
      location: state.locations.includes('India') ? '' : state.locations.join(','),
      experienceMin: state.experienceMin,
      experienceMax: state.experienceMax,
    };
  };

  const handleLinkedInContentTypeChange = async (nextType) => {
    setError(null);
    await loadLinkedInData(buildLinkedInOppFilters(linkedInQuery, nextType));
  };

  const handleLinkedInDatePostedChange = async (nextDatePosted) => {
    setError(null);
    await loadLinkedInData(buildLinkedInOppFilters(linkedInQuery, undefined, nextDatePosted));
  };

  const handleLinkedInSearch = async () => {
    setLinkedInSearching(true);
    setError(null);
    setInfoMessage(null);
    try {
      const selectedContentType = linkedInQuery.contentType || 'ALL';
      const payload = {
        booleanQuery: linkedInQuery.booleanQuery.trim() || DEFAULT_LINKEDIN_QUERY,
        filter: {
          searchType: selectedContentType === 'JOBS' ? 'JOBS' : 'POSTS',
          contentType: selectedContentType,
          datePosted: linkedInQuery.datePosted,
          postedBy: linkedInQuery.postedBy,
          locations: linkedInQuery.locations,
          experienceMin: linkedInQuery.experienceMin !== '' ? Number(linkedInQuery.experienceMin) : null,
          experienceMax: linkedInQuery.experienceMax !== '' ? Number(linkedInQuery.experienceMax) : null,
        },
        page: 1,
        maxResults: 15,
        runAiAnalysis: true,
      };
      const result = await searchLinkedInPosts(payload);
      if (result.status === 'NOT_CONFIGURED' || result.status === 'FAILED' || result.status === 'RATE_LIMITED') {
        setInfoMessage(result.message || result.errorMessage);
      } else {
        setInfoMessage(
          `LinkedIn ${selectedContentType} search ${result.status}: Discovered ${result.totalDiscovered}, Saved ${result.newPostsSaved} item(s), Extracted ${result.opportunitiesExtracted} result(s), Duplicates skipped: ${result.duplicatesSkipped}.`
        );
      }
      await loadLinkedInData(buildLinkedInOppFilters(linkedInQuery, selectedContentType));
      await loadJobs(filters);
      refreshShellData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'LinkedIn search failed.');
    } finally {
      setLinkedInSearching(false);
    }
  };

  const handleLinkedInClear = () => {
    setLinkedInQuery(EMPTY_LINKEDIN_QUERY);
    loadLinkedInData({});
  };

  const handleSaveLinkedInConfig = async (name) => {
    setError(null);
    try {
      const selectedContentType = linkedInQuery.contentType || 'ALL';
      await saveLinkedInConfiguration({
        name,
        booleanQuery: linkedInQuery.booleanQuery.trim() || DEFAULT_LINKEDIN_QUERY,
        searchType: selectedContentType === 'JOBS' ? 'JOBS' : 'POSTS',
        contentType: selectedContentType,
        datePosted: linkedInQuery.datePosted,
        postedBy: linkedInQuery.postedBy,
        locations: linkedInQuery.locations,
        experienceMin: linkedInQuery.experienceMin !== '' ? Number(linkedInQuery.experienceMin) : null,
        experienceMax: linkedInQuery.experienceMax !== '' ? Number(linkedInQuery.experienceMax) : null,
        isDefault: false,
      });
      setInfoMessage(`Saved LinkedIn search query "${name}".`);
      await loadLinkedInData(buildLinkedInOppFilters());
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save search query.');
    }
  };

  const handleDeleteLinkedInConfig = async (id) => {
    setError(null);
    try {
      await deleteLinkedInConfiguration(id);
      setInfoMessage('Deleted saved LinkedIn search query.');
      await loadLinkedInData(buildLinkedInOppFilters());
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete saved search query.');
    }
  };

  const handleApplyLinkedInConfig = (cfg) => {
    const nextType = cfg.contentType || (cfg.searchType === 'JOBS' ? 'JOBS' : 'ALL');
    const nextState = {
      booleanQuery: cfg.booleanQuery || DEFAULT_LINKEDIN_QUERY,
      searchType: cfg.searchType || (nextType === 'JOBS' ? 'JOBS' : 'POSTS'),
      contentType: nextType,
      datePosted: cfg.datePosted || 'PAST_WEEK',
      postedBy: cfg.postedBy || 'ANYONE',
      locations: Array.isArray(cfg.locations) && cfg.locations.length > 0 ? cfg.locations : ['India'],
      experiencePreset: 'Any',
      experienceMin: cfg.experienceMin != null ? String(cfg.experienceMin) : '',
      experienceMax: cfg.experienceMax != null ? String(cfg.experienceMax) : '',
    };
    setLinkedInQuery(nextState);
    loadLinkedInData(buildLinkedInOppFilters(nextState, nextType));
  };

  const handleImportLinkedInPost = async (payload) => {
    const created = await importLinkedInPost(payload);
    setInfoMessage(
      `Imported LinkedIn ${created.contentType || 'item'} and extracted ${created.opportunities?.length || 0} result(s).`
    );
    await loadLinkedInData(buildLinkedInOppFilters());
    await loadJobs(filters);
    refreshShellData();
  };

  const handleAnalyzeLinkedInOpp = async (opp) => {
    setAnalyzingOppId(opp.id);
    setError(null);
    try {
      if (opp.hiringPostId) {
        await analyzeLinkedInPost(opp.hiringPostId);
      }
      if (opp.jobId) {
        const result = await analyzeJob(opp.jobId);
        setAnalysesByJobId((prev) => ({ ...prev, [opp.jobId]: result }));
      }
      await loadLinkedInData(buildLinkedInOppFilters());
      setInfoMessage(`Analyzed "${opp.jobTitle}" and updated resume match score.`);
      refreshShellData();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to analyze LinkedIn opportunity.');
    } finally {
      setAnalyzingOppId(null);
    }
  };

  const handleToggleShortlistOpp = async (opp) => {
    setError(null);
    try {
      const updated = await toggleLinkedInOpportunityShortlist(opp.id, !opp.shortlisted);
      setLinkedInOpportunities((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (selectedOpportunity?.id === updated.id) {
        setSelectedOpportunity(updated);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to update shortlist.');
    }
  };

  const handlePrepareLinkedInOpp = async (opp) => {
    if (!opp.jobId) return;
    setPreparingOppId(opp.id);
    setError(null);
    try {
      const prepared = await prepareApplication({ jobId: opp.jobId });
      setSelectedOpportunity(null);
      refreshShellData();
      navigate('/applications', {
        state: {
          openApplicationId: prepared?.id,
          preparedApplication: prepared,
        },
      });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to prepare application.');
    } finally {
      setPreparingOppId(null);
    }
  };

  const handleSearchNaukri = async () => {
    const title = filters.title.trim() || 'Java Full Stack Developer';
    setSearching(true);
    setError(null);
    setInfoMessage(null);
    try {
      const result = await searchJobs({
        title,
        location: filters.location.trim() || undefined,
        experienceYears: filters.experience ? Number(filters.experience) : undefined,
        postedWithinDays: filters.postedWithinDays ? Number(filters.postedWithinDays) : undefined,
        maxResults: 10,
      });
      const hasActiveFilters = Boolean(
        filters.title.trim() ||
          filters.location.trim() ||
          filters.experience ||
          filters.source ||
          filters.postedWithinDays
      );
      if (result.savedCount > 0 || result.duplicateCount > 0) {
        setFilters(EMPTY_FILTERS);
        await loadJobs(EMPTY_FILTERS);
      }
      refreshShellData();
      const suffix =
        (result.savedCount > 0 || result.duplicateCount > 0) && hasActiveFilters
          ? ' Filters were cleared so all saved jobs are visible below.'
          : '';
      setInfoMessage(
        `${result.message} (Discovered: ${result.discoveredCount}, Saved: ${result.savedCount}, Duplicates skipped: ${result.duplicateCount})${suffix}`
      );
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Job search request failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleImportSubmit = async (event) => {
    event.preventDefault();
    setImportError(null);
    setImporting(true);
    try {
      const payload = {
        title: importForm.title.trim(),
        companyName: importForm.companyName.trim(),
        location: importForm.location.trim() || null,
        experienceMin: importForm.experienceMin !== '' ? Number(importForm.experienceMin) : null,
        experienceMax: importForm.experienceMax !== '' ? Number(importForm.experienceMax) : null,
        salaryMin: importForm.salaryMin !== '' ? Number(importForm.salaryMin) : null,
        salaryMax: importForm.salaryMax !== '' ? Number(importForm.salaryMax) : null,
        jobUrl: importForm.jobUrl.trim() || null,
        postedDate: importForm.postedDate || null,
        source: importForm.source || null,
        jobDescription: importForm.jobDescription.trim(),
      };
      const created = await importJob(payload);
      setImportOpen(false);
      setImportForm(EMPTY_IMPORT_FORM);
      setInfoMessage(`Imported "${created.title}" at "${created.companyName}" successfully.`);
      await loadJobs(filters);
      refreshShellData();
    } catch (err) {
      setImportError(err.response?.data?.message || err.message || 'Failed to import job.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Stack spacing={3}>
      {/* Header & Controls Card */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', lg: 'center' }, mb: 2.5 }}
          >
            <Box>
              <Typography variant="h5" fontWeight={700}>
                Job Discovery & Manual Import
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Search via permitted Naukri browser session or import job listings directly. AI
                Apply and Company Website roles are clearly separated.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                color="secondary"
                startIcon={openingLogin ? <CircularProgress size={16} /> : <LoginIcon />}
                onClick={handleManualLogin}
                disabled={openingLogin}
              >
                Log In Manually
              </Button>
              <Button
                variant="outlined"
                startIcon={searching ? <CircularProgress size={16} /> : <SearchIcon />}
                onClick={handleSearchNaukri}
                disabled={searching}
              >
                {searching ? 'Searching...' : 'Search Naukri'}
              </Button>
              <Button
                variant="outlined"
                color="primary"
                startIcon={analyzingAll ? <CircularProgress size={16} /> : <AutoAwesomeIcon />}
                onClick={handleAnalyzeAll}
                disabled={analyzingAll || jobs.length === 0}
              >
                {analyzingAll ? 'Analyzing...' : 'Analyze All'}
              </Button>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => {
                  setImportError(null);
                  setImportOpen(true);
                }}
              >
                Import Job
              </Button>
            </Stack>
          </Stack>

          {/* Backend + Client Filters */}
          <Box component="form" onSubmit={handleFilterSubmit}>
            <Grid container spacing={1.5} sx={{ alignItems: 'center' }}>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <TextField
                  label="Title / Role"
                  size="small"
                  fullWidth
                  value={filters.title}
                  onChange={(e) => setFilters((prev) => ({ ...prev, title: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                <TextField
                  label="Location"
                  size="small"
                  fullWidth
                  value={filters.location}
                  onChange={(e) => setFilters((prev) => ({ ...prev, location: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 2 }}>
                <TextField
                  label="Company"
                  size="small"
                  fullWidth
                  value={clientFilters.company}
                  onChange={(e) =>
                    setClientFilters((prev) => ({ ...prev, company: e.target.value }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 2 }}>
                <TextField
                  label="Skill keyword"
                  size="small"
                  fullWidth
                  value={clientFilters.skill}
                  onChange={(e) =>
                    setClientFilters((prev) => ({ ...prev, skill: e.target.value }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
                <TextField
                  label="Exp (yrs)"
                  type="number"
                  size="small"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0, max: 50 } }}
                  value={filters.experience}
                  onChange={(e) => setFilters((prev) => ({ ...prev, experience: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 1.5 }}>
                <TextField
                  label="Min Salary"
                  type="number"
                  size="small"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0 } }}
                  value={clientFilters.minSalary}
                  onChange={(e) =>
                    setClientFilters((prev) => ({ ...prev, minSalary: e.target.value }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 2 }}>
                <TextField
                  select
                  label="Min AI Match"
                  size="small"
                  fullWidth
                  value={clientFilters.minMatch}
                  onChange={(e) =>
                    setClientFilters((prev) => ({ ...prev, minMatch: e.target.value }))
                  }
                >
                  <MenuItem value="">Any score</MenuItem>
                  <MenuItem value="55">55%+</MenuItem>
                  <MenuItem value="70">70%+</MenuItem>
                  <MenuItem value="80">80%+</MenuItem>
                  <MenuItem value="90">90%+</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 2 }}>
                <TextField
                  select
                  label="Apply Type"
                  size="small"
                  fullWidth
                  value={clientFilters.applicationType}
                  onChange={(e) =>
                    setClientFilters((prev) => ({ ...prev, applicationType: e.target.value }))
                  }
                >
                  <MenuItem value="">All Types</MenuItem>
                  <MenuItem value="AI_APPLY">AI Apply</MenuItem>
                  <MenuItem value="EXTERNAL">Company Website</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 2 }}>
                <TextField
                  select
                  label="Posted"
                  size="small"
                  fullWidth
                  value={filters.postedWithinDays}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, postedWithinDays: e.target.value }))
                  }
                >
                  <MenuItem value="">Any time</MenuItem>
                  <MenuItem value="1">Last 1 day</MenuItem>
                  <MenuItem value="3">Last 3 days</MenuItem>
                  <MenuItem value="7">Last 7 days</MenuItem>
                  <MenuItem value="15">Last 15 days</MenuItem>
                  <MenuItem value="30">Last 30 days</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 4, md: 2 }}>
                <TextField
                  select
                  label="Source"
                  size="small"
                  fullWidth
                  value={filters.source}
                  onChange={(e) => {
                    const nextSource = e.target.value;
                    setFilters((prev) => ({ ...prev, source: nextSource }));
                    if (nextSource === 'LINKEDIN') {
                      loadLinkedInData(buildLinkedInOppFilters());
                    }
                  }}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="NAUKRI">Naukri</MenuItem>
                  <MenuItem value="LINKEDIN">LinkedIn</MenuItem>
                  <MenuItem value="MANUAL_URL">Manual URL</MenuItem>
                  <MenuItem value="MANUAL_TEXT">Manual Text</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 8, md: 4 }}>
                <Stack direction="row" spacing={1}>
                  <Button type="submit" variant="contained" size="small">
                    Filter
                  </Button>
                  <Button variant="outlined" size="small" onClick={handleResetFilters}>
                    Reset
                  </Button>
                </Stack>
              </Grid>
            </Grid>
          </Box>

          {isLinkedInMode && (
            <LinkedInSearchPanel
              queryState={linkedInQuery}
              onChangeQueryState={setLinkedInQuery}
              onContentTypeChange={handleLinkedInContentTypeChange}
              onDatePostedChange={handleLinkedInDatePostedChange}
              capabilities={linkedInCapabilities}
              configurations={linkedInConfigs}
              searching={linkedInSearching}
              onSearch={handleLinkedInSearch}
              onClear={handleLinkedInClear}
              onSaveConfig={handleSaveLinkedInConfig}
              onDeleteConfig={handleDeleteLinkedInConfig}
              onApplyConfig={handleApplyLinkedInConfig}
              onImportPost={handleImportLinkedInPost}
            />
          )}

          {error && (
            <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}
          {infoMessage && (
            <Alert severity="info" sx={{ mt: 2 }} onClose={() => setInfoMessage(null)}>
              {infoMessage}
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Results Surface */}
      {isLinkedInMode ? (
        <Card>
          <Box
            sx={{
              px: 2.5,
              py: 2,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1.5,
            }}
          >
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
              <WorkOutlineOutlinedIcon color="info" fontSize="small" />
              <Typography variant="h6" fontWeight={700}>
                LinkedIn Hiring Opportunities ({visibleLinkedInOpportunities.length})
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Manual review required — LinkedIn opportunities are never auto-applied.
            </Typography>
          </Box>
          <Divider />
          {linkedInLoading ? (
            <LoadingState variant="table" rows={5} />
          ) : (
            <>
              <LinkedInOpportunityList
                opportunities={paginatedLinkedInOpportunities}
                contentTypeFilter={linkedInQuery.contentType || 'ALL'}
                analyzingId={analyzingOppId}
                preparingId={preparingOppId}
                deleting={deleting}
                onViewDetails={(opp) => setSelectedOpportunity(opp)}
                onAnalyzeWithAi={handleAnalyzeLinkedInOpp}
                onToggleShortlist={handleToggleShortlistOpp}
                onPrepareApplication={handlePrepareLinkedInOpp}
                onDelete={(opp) => setDeleteTarget({ mode: 'linkedin', opportunity: opp })}
              />
              {visibleLinkedInOpportunities.length > 0 && (
                <>
                  <Divider />
                  <TablePagination
                    component="div"
                    count={visibleLinkedInOpportunities.length}
                    page={linkedInPage}
                    onPageChange={(_, nextPage) => setLinkedInPage(nextPage)}
                    rowsPerPage={linkedInRowsPerPage}
                    onRowsPerPageChange={(e) => {
                      setLinkedInRowsPerPage(parseInt(e.target.value, 10));
                      setLinkedInPage(0);
                    }}
                    rowsPerPageOptions={[5, 10, 25, 50]}
                  />
                </>
              )}
            </>
          )}
        </Card>
      ) : (
      <Card>
        <Box
          sx={{
            px: 2.5,
            py: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <WorkOutlineOutlinedIcon color="primary" fontSize="small" />
            <Typography variant="h6" fontWeight={700}>
              Saved Jobs ({processedJobs.length})
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Button
              variant="contained"
              color="success"
              size="small"
              startIcon={
                batchPreparing ? (
                  <CircularProgress size={14} color="inherit" />
                ) : (
                  <PlaylistAddCheckIcon />
                )
              }
              onClick={handleBatchPrepare}
              disabled={batchPreparing || selectedJobIds.length === 0}
            >
              {batchPreparing ? 'Preparing...' : `Prepare Selected (${selectedJobIds.length})`}
            </Button>
            <Button
              variant="outlined"
              color="error"
              size="small"
              startIcon={<DeleteOutlinedIcon />}
              onClick={() => setDeleteTarget({ mode: 'batch', jobIds: [...selectedJobIds] })}
              disabled={deleting || selectedJobIds.length === 0}
            >
              {`Delete Selected (${selectedJobIds.length})`}
            </Button>

            <TextField
              select
              size="small"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              sx={{ minWidth: 165 }}
              slotProps={{ input: { 'aria-label': 'Sort jobs' } }}
            >
              <MenuItem value="newest">Sort: Newest</MenuItem>
              <MenuItem value="match_desc">Sort: Highest Match</MenuItem>
              <MenuItem value="salary_desc">Sort: Highest Salary</MenuItem>
              <MenuItem value="title_asc">Sort: Title (A–Z)</MenuItem>
            </TextField>

            <ToggleButtonGroup
              size="small"
              exclusive
              value={viewMode}
              onChange={(_, val) => {
                if (val) setViewMode(val);
              }}
              aria-label="Job list layout"
            >
              <ToggleButton value="table" aria-label="Table view">
                <ViewListOutlinedIcon fontSize="small" />
              </ToggleButton>
              <ToggleButton value="cards" aria-label="Card view">
                <GridViewOutlinedIcon fontSize="small" />
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Box>

        <Divider />

        {loading ? (
          <LoadingState variant="table" rows={6} />
        ) : processedJobs.length === 0 ? (
          <EmptyState
            icon={<WorkOutlineOutlinedIcon />}
            title="No jobs saved yet"
            description="Click 'Import Job' to add a listing via URL or pasted job description, or use permitted Naukri search."
            actionLabel="Import Job"
            onAction={() => {
              setImportError(null);
              setImportOpen(true);
            }}
          />
        ) : viewMode === 'table' ? (
          <>
            <JobTable
              jobs={paginatedJobs}
              analysesByJobId={analysesByJobId}
              applicationsByJobId={appsByJobId}
              selectedJobIds={selectedJobIds}
              onToggleSelectAll={toggleSelectAllJobs}
              onToggleSelect={toggleSelectJob}
              allSelected={allJobsSelected}
              someSelected={someJobsSelected}
              analyzingJobId={analyzingJobId}
              analyzingAll={analyzingAll}
              preparingJobId={preparingJobId}
              deleting={deleting}
              onAnalyze={handleAnalyzeJob}
              onViewAnalysis={(job, analysis) => setSelectedAnalysis({ job, analysis })}
              onPrepare={handlePrepareApplication}
              onViewDetails={(job) => setSelectedJob(job)}
              onDelete={(job) => setDeleteTarget({ mode: 'single', job })}
            />
            <Divider />
            <TablePagination
              component="div"
              count={processedJobs.length}
              page={page}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
              rowsPerPageOptions={[5, 10, 25, 50]}
            />
          </>
        ) : (
          <Box sx={{ p: 2.5 }}>
            <Grid container spacing={2}>
              {paginatedJobs.map((job) => (
                <Grid size={{ xs: 12, md: 6, xl: 4 }} key={job.id}>
                  <JobCard
                    job={job}
                    analysis={analysesByJobId[job.id]}
                    application={appsByJobId[job.id]}
                    selected={selectedJobIds.includes(job.id)}
                    onToggleSelect={toggleSelectJob}
                    onViewDetails={(j) => setSelectedJob(j)}
                    onViewAnalysis={(j, analysis) => setSelectedAnalysis({ job: j, analysis })}
                    onAnalyze={handleAnalyzeJob}
                    analyzing={analyzingJobId === job.id}
                  />
                </Grid>
              ))}
            </Grid>
            {processedJobs.length > rowsPerPage && (
              <Stack sx={{ alignItems: 'center', mt: 3 }}>
                <Pagination
                  count={Math.ceil(processedJobs.length / rowsPerPage)}
                  page={page + 1}
                  onChange={(_, p) => setPage(p - 1)}
                  color="primary"
                />
              </Stack>
            )}
          </Box>
        )}
      </Card>
      )}

      {/* Import Job Dialog */}
      <Dialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="md" fullWidth>
        <Box component="form" onSubmit={handleImportSubmit}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6" fontWeight={700}>
              Import Job Listing
            </Typography>
            <IconButton onClick={() => setImportOpen(false)} aria-label="Close" size="small">
              <CloseIcon fontSize="small" />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            {importError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {importError}
              </Alert>
            )}
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Job Title"
                  required
                  fullWidth
                  value={importForm.title}
                  onChange={(e) => setImportForm((p) => ({ ...p, title: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Company Name"
                  required
                  fullWidth
                  value={importForm.companyName}
                  onChange={(e) => setImportForm((p) => ({ ...p, companyName: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Location"
                  fullWidth
                  value={importForm.location}
                  onChange={(e) => setImportForm((p) => ({ ...p, location: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Min Exp"
                  type="number"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0, max: 50 } }}
                  value={importForm.experienceMin}
                  onChange={(e) => setImportForm((p) => ({ ...p, experienceMin: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Max Exp"
                  type="number"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0, max: 50 } }}
                  value={importForm.experienceMax}
                  onChange={(e) => setImportForm((p) => ({ ...p, experienceMax: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Min Salary"
                  type="number"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0 } }}
                  value={importForm.salaryMin}
                  onChange={(e) => setImportForm((p) => ({ ...p, salaryMin: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Max Salary"
                  type="number"
                  fullWidth
                  slotProps={{ htmlInput: { min: 0 } }}
                  value={importForm.salaryMax}
                  onChange={(e) => setImportForm((p) => ({ ...p, salaryMax: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 8 }}>
                <TextField
                  label="Job URL (optional)"
                  placeholder="https://www.naukri.com/job-listings-..."
                  fullWidth
                  value={importForm.jobUrl}
                  onChange={(e) => setImportForm((p) => ({ ...p, jobUrl: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Posted Date"
                  type="date"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={importForm.postedDate}
                  onChange={(e) => setImportForm((p) => ({ ...p, postedDate: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Job Description"
                  required
                  multiline
                  rows={6}
                  fullWidth
                  placeholder="Paste the complete job description here..."
                  value={importForm.jobDescription}
                  onChange={(e) => setImportForm((p) => ({ ...p, jobDescription: e.target.value }))}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 2.5, py: 1.75 }}>
            <Button variant="outlined" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={importing}>
              {importing ? 'Saving...' : 'Save Job'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* AI Analysis Dialog */}
      <Dialog
        open={Boolean(selectedAnalysis)}
        onClose={() => setSelectedAnalysis(null)}
        maxWidth="md"
        fullWidth
      >
        {selectedAnalysis && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  Match Analysis: {selectedAnalysis.job.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedAnalysis.job.companyName} &bull; Source:{' '}
                  {selectedAnalysis.analysis.analysisSource}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedAnalysis(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', mb: 2.5 }}>
                <MatchScoreIndicator
                  size="medium"
                  score={selectedAnalysis.analysis.matchScore}
                  label={selectedAnalysis.analysis.recommendation}
                />
                <StatusBadge
                  status={selectedAnalysis.analysis.experienceMatch ? 'COMPLETED' : 'PENDING'}
                  label={selectedAnalysis.analysis.experienceMatch ? 'Experience Match' : 'Experience Gap'}
                />
              </Stack>

              {selectedAnalysis.analysis.scoreBreakdown && (
                <Box
                  sx={{
                    p: 2,
                    mb: 2.5,
                    borderRadius: '12px',
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.default',
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    Deterministic Weighted Score Breakdown
                  </Typography>
                  <Grid container spacing={1.5}>
                    {[
                      ['Technical Skills (40%)', selectedAnalysis.analysis.scoreBreakdown.technicalSkillsScore, 40],
                      ['Experience (25%)', selectedAnalysis.analysis.scoreBreakdown.experienceScore, 25],
                      ['Job Role (20%)', selectedAnalysis.analysis.scoreBreakdown.jobRoleScore, 20],
                      ['Location (10%)', selectedAnalysis.analysis.scoreBreakdown.locationScore, 10],
                      ['Other Req. (5%)', selectedAnalysis.analysis.scoreBreakdown.otherRequirementsScore, 5],
                    ].map(([label, score, total]) => (
                      <Grid size={{ xs: 6, sm: 4 }} key={label}>
                        <Typography variant="caption" color="text.secondary">
                          {label}
                        </Typography>
                        <Typography fontWeight={700}>
                          {score} / {total}
                        </Typography>
                      </Grid>
                    ))}
                  </Grid>
                </Box>
              )}

              <Box mb={2}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  Matching Skills
                </Typography>
                {selectedAnalysis.analysis.matchingSkills?.length > 0 ? (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedAnalysis.analysis.matchingSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="success" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    None matched
                  </Typography>
                )}
              </Box>

              <Box mb={2}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  Missing Skills
                </Typography>
                {selectedAnalysis.analysis.missingSkills?.length > 0 ? (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedAnalysis.analysis.missingSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="warning" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No missing skills detected
                  </Typography>
                )}
              </Box>

              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Analysis Explanation
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {selectedAnalysis.analysis.explanation}
              </Typography>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75 }}>
              <Button
                variant="outlined"
                color="success"
                startIcon={
                  preparingJobId === selectedAnalysis.job.id ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <PlaylistAddCheckIcon />
                  )
                }
                disabled={preparingJobId === selectedAnalysis.job.id}
                onClick={() => handlePrepareApplication(selectedAnalysis.job)}
              >
                {preparingJobId === selectedAnalysis.job.id
                  ? 'Preparing...'
                  : 'Prepare & Review for Approval'}
              </Button>
              <Button variant="contained" onClick={() => setSelectedAnalysis(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Job Details Dialog */}
      <Dialog open={Boolean(selectedJob)} onClose={() => setSelectedJob(null)} maxWidth="md" fullWidth>
        {selectedJob && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  {selectedJob.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {selectedJob.companyName} &bull; {selectedJob.location || 'Not specified'}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedJob(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Grid container spacing={2} mb={2}>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">Experience</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatExperience(selectedJob.experienceMin, selectedJob.experienceMax)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">Salary</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatSalary(selectedJob.salaryMin, selectedJob.salaryMax)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 2 }}>
                  <Typography variant="caption" color="text.secondary">Source</Typography>
                  <Typography variant="body2" fontWeight={600}>{selectedJob.source}</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">Posted Date</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedJob.postedDate || 'Not specified'}
                  </Typography>
                </Grid>
              </Grid>

              {selectedJob.jobUrl && (
                <Box mb={2}>
                  <Link href={selectedJob.jobUrl} target="_blank" rel="noopener noreferrer">
                    {selectedJob.jobUrl}
                  </Link>
                </Box>
              )}

              {linkedInOppByJobId[selectedJob.id]?.recruiter && (
                <Box
                  mb={2}
                  sx={{
                    p: 2,
                    borderRadius: '10px',
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'background.default',
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                    Recruiter Contact Information (Publicly Provided)
                  </Typography>
                  <Grid container spacing={1.5}>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Name</Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {linkedInOppByJobId[selectedJob.id].recruiter.name || 'Not Available'}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Email</Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {linkedInOppByJobId[selectedJob.id].recruiter.email || 'Not Available'}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">Phone</Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {linkedInOppByJobId[selectedJob.id].recruiter.phone || 'Not Available'}
                      </Typography>
                    </Grid>
                  </Grid>
                </Box>
              )}

              <Box mb={2}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  Detected Skills
                </Typography>
                {selectedJob.extractedSkills?.length > 0 ? (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedJob.extractedSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="primary" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No configured skills detected yet. Run AI analysis for full breakdown.
                  </Typography>
                )}
              </Box>

              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Job Description
              </Typography>
              <Box
                sx={{
                  p: 2,
                  maxHeight: 280,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                  borderRadius: '10px',
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'background.default',
                }}
              >
                <Typography variant="body2">{selectedJob.jobDescription}</Typography>
              </Box>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75, justifyContent: 'space-between' }}>
              <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteOutlinedIcon />}
                disabled={deleting}
                onClick={() => setDeleteTarget({ mode: 'single', job: selectedJob })}
              >
                Delete
              </Button>
              <Button variant="contained" onClick={() => setSelectedJob(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* LinkedIn Opportunity Details Dialog */}
      <Dialog
        open={Boolean(selectedOpportunity)}
        onClose={() => setSelectedOpportunity(null)}
        maxWidth="md"
        fullWidth
      >
        {selectedOpportunity && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
                  <Typography variant="h6" fontWeight={700}>
                    {selectedOpportunity.jobTitle}
                  </Typography>
                  <StatusBadge status="LINKEDIN" />
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {selectedOpportunity.companyName || 'Not Available'} &bull;{' '}
                  {selectedOpportunity.location || 'Not Available'}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedOpportunity(null)} aria-label="Close" size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <Alert severity="warning" sx={{ mb: 2 }}>
                LinkedIn hiring posts require manual review before applying. Verify contact details and role terms on the original post.
              </Alert>

              <Grid container spacing={2} mb={2.5}>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">Experience</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatExperience(selectedOpportunity.experienceMin, selectedOpportunity.experienceMax)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">Work Mode</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedOpportunity.workMode && selectedOpportunity.workMode !== 'UNKNOWN'
                      ? selectedOpportunity.workMode.replace('_', '-')
                      : 'Not Available'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">Employment Type</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedOpportunity.employmentType || 'Not Available'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary">Salary</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedOpportunity.salaryText || 'Not Available'}
                  </Typography>
                </Grid>
              </Grid>

              <Box
                mb={2.5}
                sx={{
                  p: 2,
                  borderRadius: '12px',
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'background.default',
                }}
              >
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Recruiter Contact Details
                </Typography>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Typography variant="caption" color="text.secondary">Recruiter Name</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {selectedOpportunity.recruiter?.name || selectedOpportunity.postAuthor || 'Not Available'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Typography variant="caption" color="text.secondary">Designation</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {selectedOpportunity.recruiter?.designation || 'Not Available'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Typography variant="caption" color="text.secondary">Company</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {selectedOpportunity.recruiter?.companyName || selectedOpportunity.companyName || 'Not Available'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Typography variant="caption" color="text.secondary">Email Address</Typography>
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      color={selectedOpportunity.recruiter?.email ? 'success.main' : 'text.secondary'}
                    >
                      {selectedOpportunity.recruiter?.email || 'Not Available'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Typography variant="caption" color="text.secondary">Phone Number</Typography>
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      color={selectedOpportunity.recruiter?.phone ? 'success.main' : 'text.secondary'}
                    >
                      {selectedOpportunity.recruiter?.phone || 'Not Available'}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Typography variant="caption" color="text.secondary">Profile URL</Typography>
                    {selectedOpportunity.recruiter?.linkedinProfileUrl || selectedOpportunity.postAuthorProfileUrl ? (
                      <Typography variant="body2">
                        <Link
                          href={selectedOpportunity.recruiter?.linkedinProfileUrl || selectedOpportunity.postAuthorProfileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View LinkedIn Profile
                        </Link>
                      </Typography>
                    ) : (
                      <Typography variant="body2" color="text.secondary">Not Available</Typography>
                    )}
                  </Grid>
                </Grid>
              </Box>

              {selectedOpportunity.originalPostUrl && (
                <Box mb={2}>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Original Post Source
                  </Typography>
                  <Link href={selectedOpportunity.originalPostUrl} target="_blank" rel="noopener noreferrer">
                    {selectedOpportunity.originalPostUrl}
                  </Link>
                </Box>
              )}

              <Box mb={2}>
                <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                  Required Skills / Technologies
                </Typography>
                {selectedOpportunity.requiredSkills?.length > 0 ? (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    {selectedOpportunity.requiredSkills.map((skill) => (
                      <Chip key={skill} label={skill} size="small" color="primary" variant="outlined" />
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" color="text.secondary">Not Available</Typography>
                )}
              </Box>

              <Divider sx={{ my: 2 }} />
              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                Hiring Summary / Post Excerpt
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                {selectedOpportunity.hiringSummary || selectedOpportunity.postContentSnippet || 'Not Available'}
              </Typography>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, py: 1.75, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
              <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteOutlinedIcon />}
                disabled={deleting}
                onClick={() => setDeleteTarget({ mode: 'linkedin', opportunity: selectedOpportunity })}
              >
                Delete
              </Button>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button
                  variant="outlined"
                  color="primary"
                  startIcon={<AutoAwesomeIcon />}
                  disabled={analyzingOppId === selectedOpportunity.id}
                  onClick={() => handleAnalyzeLinkedInOpp(selectedOpportunity)}
                >
                  Analyze with AI
                </Button>
                <Button
                  variant="outlined"
                  color="success"
                  startIcon={<PlaylistAddCheckIcon />}
                  disabled={preparingOppId === selectedOpportunity.id || !selectedOpportunity.jobId}
                  onClick={() => handlePrepareLinkedInOpp(selectedOpportunity)}
                >
                  Prepare Application for Approval
                </Button>
                <Button variant="contained" onClick={() => setSelectedOpportunity(null)}>
                  Close
                </Button>
              </Stack>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.mode === 'single'
            ? 'Delete Job?'
            : deleteTarget?.mode === 'linkedin'
              ? 'Delete LinkedIn Result?'
              : `Delete ${deleteTarget?.jobIds?.length || 0} Selected Job(s)?`
        }
        message={
          deleteTarget?.mode === 'single'
            ? `Remove "${deleteTarget.job.title}" at "${deleteTarget.job.companyName}" from your saved job listings?`
            : deleteTarget?.mode === 'linkedin'
              ? `Remove "${deleteTarget.opportunity.jobTitle}" from your LinkedIn results?`
              : `Remove ${deleteTarget?.jobIds?.length || 0} selected job(s) from your saved job listings?`
        }
        alertText="Any unsubmitted drafts and analyses for removed jobs will also be deleted. Jobs that have already been Applied are protected and will be skipped."
        confirmLabel="Confirm Delete"
        confirmColor="error"
        confirmIcon={<DeleteOutlinedIcon />}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </Stack>
  );
}

export default JobsPage;
