const BASE = 'https://ytdownloaderhub.com';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const HEADERS = {
  'user-agent': UA,
  origin: BASE,
  referer: `${BASE}/`
};
const TOOLS = [
  { platform: 'youtube', name: 'YouTube Video Downloader', path: '/youtube-video-downloader' },
  { platform: 'youtube-shorts', name: 'YouTube Shorts Downloader', path: '/youtube-shorts-downloader' },
  { platform: 'tiktok', name: 'TikTok Video Downloader', path: '/tiktok-video-downloader' },
  { platform: 'facebook', name: 'Facebook Video Downloader', path: '/facebook-video-downloader' },
  { platform: 'instagram', name: 'Instagram Video Downloader', path: '/instagram-video-downloader' },
  { platform: 'twitter', name: 'Twitter / X Video Downloader', path: '/twitter-video-downloader' },
  { platform: 'pinterest', name: 'Pinterest Video Downloader', path: '/pinterest-video-downloader' },
  { platform: 'reddit', name: 'Reddit Video Downloader', path: '/reddit-video-downloader' }
];
const HOSTS = [
  ['youtube', ['youtube.com', 'youtu.be']],
  ['tiktok', ['tiktok.com']],
  ['facebook', ['facebook.com', 'fb.watch']],
  ['instagram', ['instagram.com']],
  ['twitter', ['twitter.com', 'x.com']],
  ['pinterest', ['pinterest.com', 'pin.it']],
  ['reddit', ['reddit.com', 'redd.it']]
];

const fail = (code, message, extra = {}) => {
  throw Object.assign(new Error(message), { code, ...extra });
};

const request = async (path, options = {}) => {
  const response = await fetch(`${BASE}${path}`, {
    signal: AbortSignal.timeout(30_000),
    ...options,
    headers: { ...HEADERS, ...(options.headers || {}) }
  });
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 500) };
  }
  if (!response.ok || !data || data.ok === false) {
    fail('YTDownloaderHub_NOT_LIVE', data?.error || `HTTP ${response.status}`, {
      status: response.status,
      platform: data?.platform || null
    });
  }
  return data;
};

const post = body => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body)
});

export const tools = () => TOOLS.map(tool => ({ ...tool, url: `${BASE}${tool.path}` }));

export const limits = () => ({
  free: true,
  accountRequired: false,
  maxFileMb: 500,
  maxDurationHours: 2,
  publicLinksOnly: true,
  youtubeStatus: 'mostly-paused-upstream-cached-may-work-2026-12-23',
  tiktokStatus: 'not-live-2026-12-23'
});

export const detectPlatform = url => {
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
  const found = HOSTS.find(([, hosts]) => hosts.some(item => host === item || host.endsWith(`.${item}`)));
  return found ? found[0] : null;
};

export const health = async () => request('/health');

export const info = async url => {
  if (!url || typeof url !== 'string') fail('BAD_URL', 'Paste a valid HTTPS video link.');
  const data = await request('/api/info', post({ url }));
  return {
    platform: data.platform || detectPlatform(url),
    title: data.title || null,
    uploader: data.uploader || null,
    duration: data.duration ?? null,
    thumbnail: data.thumbnail || null,
    options: (data.options || []).map(option => ({
      formatId: option.format_id,
      label: option.label,
      kind: option.kind,
      ext: option.ext,
      quality: option.quality_label || option.resolution || null,
      qualityHeight: option.quality_height ?? null,
      hasAudio: option.has_audio ?? null,
      filesize: option.filesize ?? null,
      filesizeMb: option.filesize_mb ?? null,
      sizeKind: option.size_kind || null,
      sizeOverLimit: option.size_over_limit === true
    }))
  };
};
export const resolve = info;

export const startDownload = async (url, formatId) => {
  if (!formatId) fail('BAD_FORMAT', 'formatId is required, get it from info(url).options');
  const data = await request('/api/download', post({ url, format_id: formatId }));
  return normalizeJob(data.job);
};

const normalizeJob = job => ({
  id: job.id,
  status: job.status,
  stage: job.stage || null,
  progress: job.progress ?? null,
  queuePosition: job.queue_position ?? null,
  filename: job.filename || null,
  filesize: job.filesize ?? job.size ?? null,
  filesizeMb: job.filesize_mb ?? null,
  downloadedBytes: job.downloaded_bytes ?? null,
  downloadUrl: job.download_url ? new URL(job.download_url, BASE).href : null,
  error: job.error || null
});

export const jobStatus = async id => {
  if (!/^[a-f0-9]{32}$/.test(id || '')) fail('BAD_JOB', 'job id must be 32 hex chars');
  const data = await request(`/api/jobs/${id}`);
  return normalizeJob(data.job);
};

export const cancelJob = async id => {
  if (!/^[a-f0-9]{32}$/.test(id || '')) fail('BAD_JOB', 'job id must be 32 hex chars');
  const data = await request(`/api/jobs/${id}`, { method: 'DELETE' });
  return data.job ? normalizeJob(data.job) : { id, status: 'cancelled' };
};

export const waitJob = async (id, options = {}) => {
  const timeoutMs = options.timeoutMs || 180000;
  const intervalMs = options.intervalMs || 2000;
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const job = await jobStatus(id);
    if (job.status === 'completed') return job;
    if (['failed', 'cancelled', 'expired'].includes(job.status)) {
      fail('YTDownloaderHub_NOT_LIVE', job.error || `job ${job.status}`, { job });
    }
    await new Promise(resolvePromise => setTimeout(resolvePromise, intervalMs));
  }
  fail('TIMEOUT', `job ${id} not finished in ${timeoutMs}ms`);
};

export const download = async (url, formatId, options = {}) => {
  const started = await startDownload(url, formatId);
  return waitJob(started.id, options);
};

export const fileUrl = id => {
  if (!/^[a-f0-9]{32}$/.test(id || '')) fail('BAD_JOB', 'job id must be 32 hex chars');
  return `${BASE}/api/files/${id}`;
};

export default {
  tools,
  limits,
  detectPlatform,
  health,
  info,
  resolve,
  startDownload,
  jobStatus,
  cancelJob,
  waitJob,
  download,
  fileUrl
};
