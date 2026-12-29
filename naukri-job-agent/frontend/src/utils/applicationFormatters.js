export const TRACKING_STATUS_OPTIONS = [
  { value: 'APPLIED', label: 'Applied', color: 'primary' },
  { value: 'APPLICATION_VIEWED', label: 'Application Viewed', color: 'info' },
  { value: 'SHORTLISTED', label: 'Shortlisted', color: 'secondary' },
  { value: 'INTERVIEW_SCHEDULED', label: 'Interview Scheduled', color: 'warning' },
  { value: 'INTERVIEW_IN_PROGRESS', label: 'Interview In Progress', color: 'warning' },
  { value: 'INTERVIEW_COMPLETED', label: 'Interview Completed', color: 'info' },
  { value: 'OFFER_RECEIVED', label: 'Offer Received', color: 'success' },
  { value: 'REJECTED', label: 'Rejected', color: 'error' },
  { value: 'WITHDRAWN', label: 'Withdrawn', color: 'default' },
  { value: 'NO_RESPONSE', label: 'No Response', color: 'default' },
];

export const APPLICATION_TYPE_OPTIONS = [
  { value: 'DIRECT_APPLY', label: 'Direct Apply', color: 'primary' },
  { value: 'RECRUITER_QUESTIONS', label: 'Recruiter Questions', color: 'info' },
  { value: 'EXTERNAL_WEBSITE', label: 'External Website', color: 'warning' },
];

export const NEXT_RECOMMENDED_STATUS = {
  APPLIED: 'APPLICATION_VIEWED',
  APPLICATION_VIEWED: 'SHORTLISTED',
  SHORTLISTED: 'INTERVIEW_SCHEDULED',
  INTERVIEW_SCHEDULED: 'INTERVIEW_IN_PROGRESS',
  INTERVIEW_IN_PROGRESS: 'INTERVIEW_COMPLETED',
  INTERVIEW_COMPLETED: 'OFFER_RECEIVED',
};

export function formatTrackingStatus(status) {
  const effective = status || 'APPLIED';
  const match = TRACKING_STATUS_OPTIONS.find((opt) => opt.value === effective);
  return match ? match.label : effective;
}

export function trackingStatusColor(status) {
  const effective = status || 'APPLIED';
  const match = TRACKING_STATUS_OPTIONS.find((opt) => opt.value === effective);
  return match ? match.color : 'default';
}

export function formatApplicationType(type) {
  const effective = type || 'DIRECT_APPLY';
  const match = APPLICATION_TYPE_OPTIONS.find((opt) => opt.value === effective);
  return match ? match.label : effective;
}

export function applicationTypeColor(type) {
  const effective = type || 'DIRECT_APPLY';
  const match = APPLICATION_TYPE_OPTIONS.find((opt) => opt.value === effective);
  return match ? match.color : 'default';
}

export function formatApplicationMethod(method) {
  if (method === 'AI_AGENT') return 'AI Agent';
  if (method === 'MANUAL') return 'Manual';
  return 'Manual';
}

export function formatExperience(min, max) {
  if (min == null && max == null) return '—';
  if (min != null && max != null) return `${min}–${max} yrs`;
  if (min != null) return `${min}+ yrs`;
  return `Up to ${max} yrs`;
}

export function formatSalary(min, max) {
  if (min == null && max == null) return 'Not disclosed';
  const fmt = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return String(val);
    if (num >= 100000) {
      const lakhs = num / 100000;
      return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
    }
    return `₹${num.toLocaleString('en-IN')}`;
  };
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`;
  if (min != null) return `From ${fmt(min)}`;
  return `Up to ${fmt(max)}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const diffDays = Math.floor(diffSec / 86400);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function getCompanyInitials(companyName) {
  if (!companyName || typeof companyName !== 'string') return '?';
  const words = companyName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const AVATAR_PALETTE = [
  '#635BFF',
  '#0EA5E9',
  '#10B981',
  '#8B5CF6',
  '#F59E0B',
  '#EC4899',
  '#14B8A6',
  '#3B82F6',
];

export function getCompanyAccentColor(companyName) {
  if (!companyName) return AVATAR_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < companyName.length; i += 1) {
    hash = companyName.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

export function isExternalJob(job, application) {
  if (application?.applicationType === 'EXTERNAL_WEBSITE') return true;
  if (!job?.jobUrl) return false;
  const url = String(job.jobUrl).toLowerCase();
  return (
    url.includes('workday') ||
    url.includes('greenhouse') ||
    url.includes('lever.co') ||
    url.includes('myworkdayjobs') ||
    url.includes('smartrecruiters') ||
    url.includes('icims') ||
    (job.source === 'MANUAL_URL' && !url.includes('naukri.com'))
  );
}

