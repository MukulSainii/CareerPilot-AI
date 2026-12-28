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
