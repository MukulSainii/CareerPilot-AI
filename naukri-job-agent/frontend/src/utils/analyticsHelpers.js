export function getDateRangeCutoff(rangeKey) {
  const now = new Date();
  if (rangeKey === '7d') {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  if (rangeKey === '30d') {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  if (rangeKey === '90d') {
    return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  }
  return null;
}

export function getPreviousPeriodWindow(rangeKey) {
  const now = new Date();
  const daysMap = { '7d': 7, '30d': 30, '90d': 90 };
  const days = daysMap[rangeKey];
  if (!days) return null;
  const end = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  return { start, end };
}

export function isAfterCutoff(dateValue, cutoff) {
  if (!cutoff) return true;
  if (!dateValue) return false;
  const d = new Date(dateValue);
  return !Number.isNaN(d.getTime()) && d >= cutoff;
}

export function isWithinWindow(dateValue, windowRange) {
  if (!windowRange || !dateValue) return false;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return false;
  return d >= windowRange.start && d < windowRange.end;
}

export function computePercentDelta(current, previous) {
  if (previous === null || previous === undefined) return null;
  if (previous === 0) {
    return current > 0 ? null : 0;
  }
  return Math.round(((current - previous) / previous) * 100);
}

export function getLatestAnalysesMap(analyses = []) {
  const map = {};
  if (!Array.isArray(analyses)) return map;
  analyses.forEach((item) => {
    if (!item || !item.jobId) return;
    const existing = map[item.jobId];
    if (!existing) {
      map[item.jobId] = item;
    } else if (
      item.createdAt &&
      existing.createdAt &&
      new Date(item.createdAt) > new Date(existing.createdAt)
    ) {
      map[item.jobId] = item;
    }
  });
  return map;
}

export function getLatestApplicationsByJobMap(applications = []) {
  const map = {};
  if (!Array.isArray(applications)) return map;
  applications.forEach((app) => {
    if (!app || !app.jobId) return;
    const existing = map[app.jobId];
    if (!existing) {
      map[app.jobId] = app;
    } else if ((app.applicationVersion || 0) >= (existing.applicationVersion || 0)) {
      map[app.jobId] = app;
    }
  });
  return map;
}

function getBucketInfo(date, granularity) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;

  if (granularity === 'weekly') {
    const startOfWeek = new Date(d);
    const day = startOfWeek.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    startOfWeek.setDate(startOfWeek.getDate() + diff);
    startOfWeek.setHours(0, 0, 0, 0);
    const key = startOfWeek.toISOString().slice(0, 10);
    const label = startOfWeek.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    return { key, label, sortTime: startOfWeek.getTime() };
  }

  if (granularity === 'quarterly') {
    const q = Math.floor(d.getMonth() / 3) + 1;
    const startMonth = (q - 1) * 3;
    const sortDate = new Date(d.getFullYear(), startMonth, 1);
    return {
      key: `${d.getFullYear()}-Q${q}`,
      label: `Q${q} ${d.getFullYear()}`,
      sortTime: sortDate.getTime(),
    };
  }

  // monthly default
  const sortDate = new Date(d.getFullYear(), d.getMonth(), 1);
  return {
    key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    label: sortDate.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
    sortTime: sortDate.getTime(),
  };
}

export function buildTimeSeriesData({
  jobs = [],
  analyses = [],
  applications = [],
  granularity = 'weekly',
  minimumMatchScore = 70,
}) {
  const buckets = new Map();

  const ensureBucket = (dateValue) => {
    const info = getBucketInfo(dateValue, granularity);
    if (!info) return null;
    if (!buckets.has(info.key)) {
      buckets.set(info.key, {
        key: info.key,
        period: info.label,
        sortTime: info.sortTime,
        discovered: 0,
        matched: 0,
        applied: 0,
        interviews: 0,
      });
    }
    return buckets.get(info.key);
  };

  jobs.forEach((job) => {
    const ts = job.createdAt || job.postedDate;
    const b = ensureBucket(ts);
    if (b) b.discovered += 1;
  });

  analyses.forEach((a) => {
    if ((a.matchScore ?? 0) >= minimumMatchScore) {
      const b = ensureBucket(a.createdAt);
      if (b) b.matched += 1;
    }
  });

  applications.forEach((app) => {
    if (app.applicationStatus === 'APPLIED') {
      const b = ensureBucket(app.appliedAt || app.updatedAt || app.createdAt);
      if (b) {
        b.applied += 1;
        if (
          app.trackingStatus === 'INTERVIEW_SCHEDULED' ||
          app.trackingStatus === 'INTERVIEW_IN_PROGRESS' ||
          app.trackingStatus === 'INTERVIEW_COMPLETED' ||
          app.trackingStatus === 'OFFER_RECEIVED'
        ) {
          b.interviews += 1;
        }
      }
    }
  });

  return Array.from(buckets.values()).sort((a, b) => a.sortTime - b.sortTime);
}

export function buildMatchDistribution(analysesMap = {}) {
  const ranges = [
    { range: '90–100%', min: 90, max: 100, count: 0 },
    { range: '80–89%', min: 80, max: 89, count: 0 },
    { range: '70–79%', min: 70, max: 79, count: 0 },
    { range: '55–69%', min: 55, max: 69, count: 0 },
    { range: '< 55%', min: 0, max: 54, count: 0 },
  ];

  Object.values(analysesMap).forEach((analysis) => {
    const score = analysis?.matchScore ?? 0;
    const bucket = ranges.find((r) => score >= r.min && score <= r.max);
    if (bucket) bucket.count += 1;
  });

  return ranges.map(({ range, count }) => ({ range, count }));
}

export function buildCompanyDistribution(applications = []) {
  const counts = {};
  applications.forEach((app) => {
    const name = app.companyName || 'Unknown';
    counts[name] = (counts[name] || 0) + 1;
  });
  return Object.entries(counts)
    .map(([company, count]) => ({
      company: company.length > 20 ? `${company.slice(0, 18)}…` : company,
      fullCompany: company,
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

export function buildStatusBreakdown(applications = []) {
  const counts = {};
  applications.forEach((app) => {
    const status =
      app.applicationStatus === 'APPLIED'
        ? app.trackingStatus || 'APPLIED'
        : app.applicationStatus || 'UNKNOWN';
    counts[status] = (counts[status] || 0) + 1;
  });
  return Object.entries(counts).map(([status, value]) => ({
    status,
    value,
  }));
}

export function buildActivityEvents({
  jobs = [],
  analyses = [],
  resumes = [],
  applications = [],
  auditLogs = [],
}) {
  const events = [];

  jobs.forEach((job) => {
    if (job.createdAt) {
      events.push({
        id: `job-${job.id}`,
        type: 'JOB_DISCOVERED',
        category: 'Discovery',
        title: `Job discovered: ${job.title}`,
        description: `${job.companyName}${job.location ? ` • ${job.location}` : ''} (${job.source || 'IMPORT'})`,
        status: 'COMPLETED',
        timestamp: job.createdAt,
        link: '/jobs',
      });
    }
  });

  resumes.forEach((resume) => {
    if (resume.createdAt) {
      events.push({
        id: `resume-${resume.id}`,
        type: 'RESUME_ANALYZED',
        category: 'Resume',
        title: resume.isOriginal
          ? `Resume analyzed: ${resume.originalFileName}`
          : `Customized resume generated: ${resume.originalFileName}`,
        description: `Version v${resume.versionNumber} • ${(resume.parsedData?.technicalSkills || []).length} skills detected`,
        status: 'COMPLETED',
        timestamp: resume.createdAt,
        link: '/resumes',
      });
    }
  });

  const jobMap = new Map(jobs.map((j) => [j.id, j]));

  analyses.forEach((analysis) => {
    if (analysis.createdAt) {
      const job = jobMap.get(analysis.jobId);
      events.push({
        id: `analysis-${analysis.id}`,
        type: 'MATCH_GENERATED',
        category: 'AI Match',
        title: `Match score generated: ${analysis.matchScore}%`,
        description: job
          ? `${job.title} at ${job.companyName} • ${analysis.recommendation || 'Analyzed'}`
          : `Job #${analysis.jobId} • ${analysis.analysisSource || 'AI'}`,
        status: 'COMPLETED',
        timestamp: analysis.createdAt,
        link: '/ai-match',
      });
    }
  });

  const appMap = new Map(applications.map((a) => [a.id, a]));

  if (auditLogs.length > 0) {
    auditLogs.forEach((log) => {
      const app = appMap.get(log.applicationId);
      const upperAction = String(log.action || '').toUpperCase();
      let type = 'APPLICATION_EVENT';
      let status = 'COMPLETED';
      if (upperAction.includes('PREPARE')) type = 'APPLICATION_PREPARED';
      else if (upperAction.includes('APPROV')) type = 'APPLICATION_APPROVED';
      else if (upperAction.includes('REJECT')) {
        type = 'APPLICATION_REJECTED';
        status = 'FAILED';
      } else if (upperAction.includes('SUBMIT') || upperAction.includes('APPLIED')) {
        type = 'APPLICATION_SUBMITTED';
      } else if (upperAction.includes('FAIL') || upperAction.includes('BLOCK')) {
        type = 'APPLICATION_FAILED';
        status = 'FAILED';
      }

      events.push({
        id: `audit-${log.id}`,
        type,
        category: 'Application',
        title: app ? `${log.action}: ${app.jobTitle}` : `${log.action} (App #${log.applicationId})`,
        description: log.actionDetails || (app ? app.companyName : ''),
        status,
        timestamp: log.createdAt,
        link: app?.applicationStatus === 'APPLIED' ? '/applied-jobs' : '/applications',
      });
    });
  } else {
    applications.forEach((app) => {
      const ts = app.appliedAt || app.updatedAt || app.createdAt;
      if (!ts) return;
      let type = 'APPLICATION_PREPARED';
      let status = 'PENDING';
      let title = `Application prepared: ${app.jobTitle}`;

      if (app.applicationStatus === 'APPLIED') {
        type = 'APPLICATION_SUBMITTED';
        status = 'COMPLETED';
        title = `Application submitted: ${app.jobTitle}`;
      } else if (app.applicationStatus === 'APPROVED') {
        type = 'APPLICATION_APPROVED';
        status = 'COMPLETED';
        title = `Application approved: ${app.jobTitle}`;
      } else if (app.applicationStatus === 'REJECTED') {
        type = 'APPLICATION_REJECTED';
        status = 'FAILED';
        title = `Application rejected: ${app.jobTitle}`;
      } else if (app.applicationStatus === 'FAILED') {
        type = 'APPLICATION_FAILED';
        status = 'FAILED';
        title = `Application failed: ${app.jobTitle}`;
      }

      events.push({
        id: `app-${app.id}-${app.applicationStatus}`,
        type,
        category: 'Application',
        title,
        description: `${app.companyName} • v${app.applicationVersion || 1} • ${app.applicationStatus}`,
        status,
        timestamp: ts,
        link: app.applicationStatus === 'APPLIED' ? '/applied-jobs' : '/applications',
      });
    });
  }

  return events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}
