type StatusTone = 'neutral' | 'amber' | 'green' | 'red' | 'blue';

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-[#F3F2EE] text-[#4E4D49]',
  amber: 'bg-[#FBF3DB] text-[#956400]',
  green: 'bg-[#EDF3EC] text-[#346538]',
  red: 'bg-[#FDEBEC] text-[#9F2F2D]',
  blue: 'bg-[#E1F3FE] text-[#1F6C9F]'
};

const STATUS_TONE_MAP: Record<string, StatusTone> = {
  Pending: 'amber',
  PendingReview: 'amber',
  Accepted: 'green',
  Approved: 'green',
  Available: 'green',
  Active: 'green',
  Rejected: 'red',
  OfflineBlocked: 'red',
  Booked: 'blue',
  Paused: 'amber',
  Cancelled: 'neutral',
  Draft: 'neutral',
  Released: 'neutral',
  Unavailable: 'neutral',
  Suspended: 'red'
};

export function Badge({
  label,
  tone
}: {
  label: string;
  tone?: StatusTone;
}) {
  const resolvedTone = tone ?? STATUS_TONE_MAP[label] ?? 'neutral';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${TONE_CLASSES[resolvedTone]}`}
    >
      {label}
    </span>
  );
}
