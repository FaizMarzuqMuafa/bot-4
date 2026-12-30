import crypto from 'node:crypto';
const SITE = 'https://www.ilovepdf.com';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const TOOLS = [
  { slug: 'merge_pdf', name: 'Merge PDF', tool: 'merge', subtool: null, category: 'Organize PDF', limits: { mb: 100, files: 25 }, provenLive: true },
  { slug: 'split_pdf', name: 'Split PDF', tool: 'split', subtool: null, category: 'Organize PDF', limits: { mb: 100, files: 1 }, provenLive: true, note: 'ranges/fixed/extract proven; filesize+smart premium' },
  { slug: 'compress_pdf', name: 'Compress PDF', tool: 'compress', subtool: null, category: 'Optimize PDF', limits: { mb: 200, files: 2 }, provenLive: true },
  { slug: 'pdf_to_word', name: 'PDF to Word', tool: 'pdfoffice', subtool: 'pdfword', category: 'Convert PDF', limits: { mb: 15, files: 1 }, provenLive: true, note: 'ocr=1 premium' },
  { slug: 'pdf_to_powerpoint', name: 'PDF to PowerPoint', tool: 'pdfoffice', subtool: 'pdfpowerpoint', category: 'Convert PDF', limits: { mb: 15, files: 1 }, provenLive: true, note: 'ocr=1 premium' },
  { slug: 'pdf_to_excel', name: 'PDF to Excel', tool: 'pdfoffice', subtool: 'pdfexcel', category: 'Convert PDF', limits: { mb: 15, files: 1, pages: 500 }, provenLive: true, note: 'ocr=1 premium' },
  { slug: 'word_to_pdf', name: 'Word to PDF', tool: 'officepdf', subtool: 'wordpdf', category: 'Convert PDF', limits: { mb: 15, files: 1 }, provenLive: true, note: 'officepdf proven via .txt input; docx not separately tested' },
  { slug: 'powerpoint_to_pdf', name: 'PowerPoint to PDF', tool: 'officepdf', subtool: 'powerpointpdf', category: 'Convert PDF', limits: { mb: 15, files: 1 }, provenLive: true, note: 'tiny pptx proven 2026-12-21' },
  { slug: 'excel_to_pdf', name: 'Excel to PDF', tool: 'officepdf', subtool: 'excelpdf', category: 'Convert PDF', limits: { mb: 15, files: 1 }, provenLive: true, note: 'tiny xlsx proven 2026-12-21' },
  { slug: 'edit-pdf', name: 'Edit PDF', tool: 'editpdf', subtool: 'editpdf', category: 'Edit PDF', limits: { mb: 100, files: 1 }, provenLive: false, note: 'mapped: classic elementArray / client TrueEdit' },
  { slug: 'pdf_to_jpg', name: 'PDF to JPG', tool: 'pdfjpg', subtool: null, category: 'Convert PDF', limits: { mb: 25, files: 2 }, provenLive: true, note: 'pages mode proven; extract mode mapped' },
  { slug: 'jpg_to_pdf', name: 'JPG to PDF', tool: 'imagepdf', subtool: null, category: 'Convert PDF', limits: { mb: 40, files: 20 }, provenLive: true },
  { slug: 'sign-pdf', name: 'Sign PDF', tool: 'sign', subtool: 'sign', category: 'PDF Security', limits: { mb: 50, files: 3 }, provenLive: false, note: 'mapped simple sign; digital signature premium' },
  { slug: 'pdf_add_watermark', name: 'Watermark', tool: 'watermark', subtool: null, category: 'Edit PDF', limits: { mb: 100, files: 2 }, provenLive: true, note: 'text mode proven (DRAFT stamp verified in content streams)' },
  { slug: 'rotate_pdf', name: 'Rotate PDF', tool: 'rotate', subtool: null, category: 'Edit PDF', limits: { mb: 100, files: 20 }, provenLive: true },
  { slug: 'html-to-pdf', name: 'HTML to PDF', tool: 'htmlpdf', subtool: 'htmlpdf', category: 'Convert PDF', limits: null, provenLive: true, note: 'URL mode proven; html file rejected, zip/paste not live' },
  { slug: 'unlock_pdf', name: 'Unlock PDF', tool: 'unlock', subtool: null, category: 'PDF Security', limits: { mb: 100, files: 2 }, provenLive: true, note: 'needs the file password, not a cracker' },
  { slug: 'protect-pdf', name: 'Protect PDF', tool: 'protect', subtool: null, category: 'PDF Security', limits: { mb: 100, files: 2 }, provenLive: true, note: 'RC4-128 class encryption' },
  { slug: 'organize-pdf', name: 'Organize PDF', tool: 'organize', subtool: 'organize', category: 'Organize PDF', limits: { mb: 100, files: 5 }, provenLive: true, note: 'reorder proven; options/files_organize built internally after upload, key is server filename without extension' },
  { slug: 'convert-pdf-to-pdfa', name: 'PDF to PDF/A', tool: 'pdfa', subtool: null, category: 'Convert PDF', limits: { mb: 100, files: 1 }, provenLive: true },
  { slug: 'repair-pdf', name: 'Repair PDF', tool: 'repair', subtool: null, category: 'Optimize PDF', limits: { mb: 100, files: 1 }, provenLive: false, note: 'upload live, process returned DamagedFile in tests' },
  { slug: 'add_pdf_page_number', name: 'Page numbers', tool: 'pagenumber', subtool: null, category: 'Edit PDF', limits: { mb: 100, files: 2 }, provenLive: true },
  { slug: 'scan-pdf', name: 'Scan to PDF', tool: 'scan', subtool: null, category: 'Organize PDF', limits: null, provenLive: false, note: 'not live: QR/WebSocket phone capture flow; use imageToPdf instead' },
  { slug: 'ocr-pdf', name: 'OCR PDF', tool: 'pdfocr', subtool: 'pdfocr', category: 'Optimize PDF', limits: { mb: 15, files: 1, pages: 50 }, provenLive: true, note: 'standard proven; advanced premium' },
  { slug: 'compare-pdf', name: 'Compare PDF', tool: 'pdfcompare', subtool: null, category: 'PDF Security', limits: null, provenLive: false, note: 'mapped generic, needs two files' },
  { slug: 'redact-pdf', name: 'Redact PDF', tool: 'redact', subtool: 'redact', category: 'PDF Security', limits: { mb: 400, files: 1 }, provenLive: false, note: 'mapped editor elements; smart redact premium' },
  { slug: 'crop-pdf', name: 'Crop PDF', tool: 'pdfcrop', subtool: null, category: 'Edit PDF', limits: { mb: 100, files: 1 }, provenLive: false, note: 'not live: client-side WebViewer crop, no server endpoint' },
  { slug: 'pdf-forms', name: 'PDF Forms', tool: 'formfiller', subtool: null, category: 'Edit PDF', limits: { mb: 15, files: 1 }, provenLive: false, note: 'mapped generic' },
  { slug: 'pdf-summarize', name: 'AI Summarizer', tool: 'summarize', subtool: null, category: 'PDF Intelligence', limits: { mb: 50, files: 4, wordcount: 25000, chatMessages: 3 }, provenLive: true, note: 'standard AI + chat proven; advanced premium; free quota gated' },
  { slug: 'translate-pdf', name: 'Translate PDF', tool: 'translate', subtool: null, category: 'PDF Intelligence', limits: { mb: 15, files: 1, pages: 30 }, provenLive: true, note: 'standard AI proven; advanced premium; free quota gated' },
  { slug: 'pdf-to-markdown', name: 'PDF to Markdown', tool: 'pdfmarkdown', subtool: null, category: 'PDF Intelligence', limits: { mb: 15, files: 1, pages: 30 }, provenLive: true, note: 'free quota gated' },
  { slug: 'remove-pages', name: 'Remove pages', tool: 'split', subtool: 'removepages', category: 'Organize PDF', limits: { mb: 100, files: 1 }, provenLive: true, note: 'split_mode=remove_pages with remove_pages param proven' }
];
const AI_TOOLS = new Set(['summarize', 'translate', 'pdfmarkdown']);
const fail = (code, message, extra = {}) => { throw Object.assign(new Error(message), { code, ...extra }); };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const isBytes = value => Buffer.isBuffer(value) || value instanceof Uint8Array || value instanceof ArrayBuffer;
const toBuffer = value => Buffer.isBuffer(value) ? value : Buffer.from(value instanceof ArrayBuffer ? new Uint8Array(value) : value);
export const tools = () => TOOLS.map(item => ({ ...item, limits: item.limits ? { ...item.limits } : null, url: `${SITE}/${item.slug}` }));
export const tool = slug => tools().find(item => item.slug === slug || item.tool === slug || item.subtool === slug) || null;
const findTool = slug => TOOLS.find(item => item.slug === slug || item.subtool === slug) || TOOLS.find(item => item.tool === slug) || null;
const parseConfig = html => {
  const marker = html.indexOf('ilovepdfConfig');
  if (marker < 0) fail('ILOVEPDF_CONFIG_NOT_FOUND', 'ilovepdfConfig not found on tool page');
  const start = html.indexOf('{', marker);
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) { if (escaped) escaped = false; else if (ch === '\\') escaped = true; else if (ch === '"') inString = false; continue; }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  fail('ILOVEPDF_CONFIG_NOT_FOUND', 'ilovepdfConfig JSON is truncated');
};
const fetchSession = async (entry, options) => {
  const response = await fetch(`${SITE}/${entry.slug}`, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(options.timeoutMs || 120000) });
  if (!response.ok) fail('ILOVEPDF_PAGE_FAILED', `Tool page ${entry.slug} returned ${response.status}`, { status: response.status });
  const html = await response.text();
  const config = parseConfig(html);
  const taskMatch = html.match(/ilovepdfConfig\.taskId\s*=\s*'([^']+)'/) || html.match(/ilovepdfConfig\.taskId\s*=\s*"([^"]+)"/);
  if (!config.token || !taskMatch || !Array.isArray(config.servers) || !config.servers.length) fail('ILOVEPDF_CONFIG_NOT_FOUND', `Guest session missing on ${entry.slug}`);
  const servers = [...config.servers].sort(() => Math.random() - 0.5);
  return { config, token: config.token, taskId: taskMatch[1], worker: `https://${servers[0]}.ilovepdf.com`, servers };
};
const authHeaders = session => ({ authorization: `Bearer ${session.token}`, accept: 'application/json', 'user-agent': UA, origin: SITE, referer: `${SITE}/` });
const readJson = async response => { const text = await response.text(); try { return JSON.parse(text); } catch { return { message: text.slice(0, 300) }; } };
const apiError = (stage, response, data) => {
  const detail = data?.error?.message || data?.message || data?.error || '';
  const param = data?.error?.param || data?.param || null;
  if (response.status === 429) fail('ILOVEPDF_RATE_LIMITED', `iLovePDF rate limited during ${stage}`, { status: 429, param });
  fail(`ILOVEPDF_${stage.toUpperCase()}_FAILED`, `iLovePDF ${stage} failed (${response.status})${detail ? `: ${detail}` : ''}`, { status: response.status, param });
};
const normalizeFiles = (input, options) => {
  const list = Array.isArray(input) ? input : [input];
  return list.filter(item => item !== null && item !== undefined).map((item, index) => {
    if (isBytes(item)) return { name: options.filename || `file-${index + 1}.pdf`, data: toBuffer(item) };
    if (typeof item === 'string') return { name: options.filename || decodeURIComponent(item.split('/').pop().split('?')[0] || `file-${index + 1}`), url: item };
    if (item && isBytes(item.data)) return { ...item, name: item.name || item.filename || `file-${index + 1}.pdf`, data: toBuffer(item.data) };
    if (item && item.url) return { ...item, name: item.name || item.filename || decodeURIComponent(String(item.url).split('/').pop().split('?')[0] || `file-${index + 1}`) };
    fail('ILOVEPDF_BAD_INPUT', 'Files must be Buffer/Uint8Array, a URL string, {name,data}, or {name,url}');
  });
};
const checkLimits = (entry, files) => {
  if (!entry.limits) return;
  if (entry.limits.files && files.length > entry.limits.files) fail('ILOVEPDF_LIMIT', `${entry.name} guest limit is ${entry.limits.files} file(s) per task`);
  for (const file of files) if (file.data && entry.limits.mb && file.data.length > entry.limits.mb * 1024 * 1024) fail('ILOVEPDF_LIMIT', `${file.name} exceeds ${entry.name} guest limit of ${entry.limits.mb} MB`);
};
const appendValue = (form, key, value) => {
  if (value === null || value === undefined) return;
  if (Array.isArray(value)) { value.forEach((item, index) => appendValue(form, `${key}[${index}]`, item)); return; }
  if (typeof value === 'object') { for (const [sub, item] of Object.entries(value)) appendValue(form, `${key}[${sub}]`, item); return; }
  form.append(key, String(value));
};
const appendOptions = (form, options) => { for (const [key, value] of Object.entries(options)) if (key !== 'isDefault' && key !== 'protect_password') appendValue(form, key, value); };
const gensp = async (toolName, options) => {
  const response = await fetch(`${SITE}/b/gensp/${toolName}?ts=${Date.now()}`, { headers: { 'user-agent': UA, accept: 'application/json', referer: `${SITE}/` }, signal: AbortSignal.timeout(options.timeoutMs || 120000) });
  const data = await readJson(response);
  if (!response.ok || !data.payload) fail(response.status === 403 ? 'ILOVEPDF_QUOTA_EXHAUSTED' : 'ILOVEPDF_GENSP_FAILED', `iLovePDF free AI quota gate failed for ${toolName} (${response.status})${data.code ? `: ${data.code}` : ''}`, { status: response.status });
  return data.payload;
};
const uploadFile = async (session, file, options) => {
  const form = new FormData();
  form.append('task', session.taskId);
  if (file.url) { form.append('cloud_file', file.url); form.append('cloud_source', 'public'); }
  else {
    form.append('preview', String(options.preview ?? 1));
    form.append('pdfinfo', String(options.pdfinfo ?? 0));
    form.append('pdfforms', String(options.pdfforms ?? 0));
    form.append('pdfresetforms', String(options.pdfresetforms ?? 0));
    form.append('v', 'web.0');
    form.append('file', new Blob([file.data]), file.name);
  }
  const response = await fetch(`${session.worker}/v1/upload`, { method: 'POST', headers: authHeaders(session), body: form, signal: AbortSignal.timeout(options.timeoutMs || 120000) });
  const data = await readJson(response);
  if (!response.ok || !data.server_filename) apiError('upload', response, data);
  return { ...file, serverFilename: data.server_filename, pages: data.pdf_page_number ?? null, scanned: data.scanned ?? null };
};
const pollTask = async (session, options) => {
  const deadline = Date.now() + (options.timeoutMs || 120000);
  while (Date.now() < deadline) {
    await sleep(1000);
    const response = await fetch(`${session.worker}/v1/task/${encodeURIComponent(session.taskId)}`, { headers: authHeaders(session), signal: AbortSignal.timeout(30000) });
    const data = await readJson(response);
    if (response.ok && (data.status === 'TaskSuccess' || data.status === 'TaskSuccessWithWarnings')) return data;
    if (response.ok && data.status && !['TaskWaiting', 'TaskProcessing'].includes(data.status)) fail('ILOVEPDF_PROCESS_FAILED', `iLovePDF task ended with ${data.status}`, { status: response.status });
  }
  fail('ILOVEPDF_TIMEOUT', 'iLovePDF task did not finish in time');
};
const guardPremium = (entry, options) => {
  const advanced = options.ai_tier === 'advanced' || options.ocr_mode === 'advanced' || options.aiTier === 'advanced' || options.ocrMode === 'advanced';
  if (advanced) fail('ILOVEPDF_PREMIUM_NOT_LIVE', 'Advanced AI/OCR is Premium on iLovePDF and is not run as guest');
  if (['filesize', 'auto', 'smart'].includes(options.split_mode)) fail('ILOVEPDF_PREMIUM_NOT_LIVE', 'Split by filesize / Smart Split is Premium on iLovePDF and is not run as guest');
  if (entry.tool === 'pdfoffice' && Number(options.ocr) === 1) fail('ILOVEPDF_PREMIUM_NOT_LIVE', 'PDF to Office with OCR is Premium on iLovePDF and is not run as guest');
  if (options.digital === true || options.signatureType === 'digital' || options.signature_type === 'digital') fail('ILOVEPDF_PREMIUM_NOT_LIVE', 'Digital Signature is Premium on iLovePDF and is not run as guest');
  if (options.smart === true || options.redact_mode === 'smart') fail('ILOVEPDF_PREMIUM_NOT_LIVE', 'Smart Redact is Premium on iLovePDF and is not run as guest');
};
const summarizeExtras = (session, uploaded, options) => ({
  suggestions: async () => {
    const form = new FormData();
    form.append('task', session.taskId);
    const response = await fetch(`${session.worker}/v1/summarize/suggestions`, { method: 'POST', headers: authHeaders(session), body: form, signal: AbortSignal.timeout(options.timeoutMs || 120000) });
    const data = await readJson(response);
    if (!response.ok) apiError('suggestions', response, data);
    return data.suggestions || data;
  },
  chat: async prompt => {
    let sp;
    try { sp = await gensp('chat', options); } catch { sp = await gensp('summarize', options); }
    const form = new FormData();
    form.append('prompt', String(prompt));
    form.append('task', session.taskId);
    form.append('message_id', crypto.randomBytes(16).toString('hex'));
    form.append('sp', sp);
    uploaded.forEach((file, index) => { form.append(`files[${index}][server_filename]`, file.serverFilename); form.append(`files[${index}][filename]`, file.name); });
    const response = await fetch(`${session.worker}/v1/summarize/chat`, { method: 'POST', headers: authHeaders(session), body: form, signal: AbortSignal.timeout(options.timeoutMs || 120000) });
    const data = await readJson(response);
    if (!response.ok || data.success === false) apiError('chat', response, data);
    return { answer: data.chatResponse?.assistantResponse || null, followupQuestions: data.chatResponse?.followupQuestions || [] };
  }
});
const buildOrganize = (uploaded, spec) => {
  const items = spec === null || spec === undefined ? uploaded.flatMap((file, fileIndex) => Array.from({ length: file.pages || 1 }, (_, i) => ({ file: fileIndex, page: i + 1 }))) : typeof spec === 'string' ? spec.split(',').map(part => part.trim()).filter(Boolean).map(part => part.startsWith('blank') ? { blank: part.split(':')[1] || '595x842' } : { file: 0, range: part }) : spec;
  if (!Array.isArray(items) || !items.length) fail('ILOVEPDF_BAD_INPUT', 'organizePdf needs a non-empty order/pages/segments spec');
  const map = {};
  const segments = items.map(item => {
    const entry = typeof item === 'number' ? { file: 0, page: item } : item;
    const rotate = entry.rotate ?? 0;
    if (entry.blank) { map.blank = 'blank'; const size = typeof entry.blank === 'string' ? entry.blank : `${entry.width || 595}x${entry.height || 842}`; return `blank:${size}#${rotate}`; }
    const file = uploaded[entry.file ?? 0];
    if (!file) fail('ILOVEPDF_BAD_INPUT', `organizePdf file index ${entry.file} out of range`);
    const from = entry.from ?? entry.page ?? (entry.range ? Number(String(entry.range).split('-')[0]) : null);
    const to = entry.to ?? entry.page ?? (entry.range ? Number(String(entry.range).split('-')[1] || from) : null);
    if (!from || !to || from < 1 || to < from || (file.pages && to > file.pages)) fail('ILOVEPDF_BAD_INPUT', `organizePdf page range ${from}-${to} invalid for ${file.name}`);
    const key = file.serverFilename.replace(/\.[^.]+$/, '');
    map[key] = file.serverFilename;
    return `${key}:${from}-${to}#${rotate}`;
  });
  return { options: segments.join(','), files_organize: JSON.stringify(map) };
};
const runOnce = async (entry, files, processOptions, options) => {
  const session = await fetchSession(entry, options);
  const uploaded = [];
  for (const file of files) uploaded.push(await uploadFile(session, file, options));
  const defaults = Array.isArray(session.config.defaultOptions) ? {} : session.config.defaultOptions || {};
  const merged = { ...defaults, ...processOptions };
  if (entry.tool === 'organize' && !merged.options) Object.assign(merged, buildOrganize(uploaded, options.organizeSpec));
  if (AI_TOOLS.has(entry.tool)) merged.sp = await gensp(entry.tool, options);
  const form = new FormData();
  appendOptions(form, merged);
  form.append('task', session.taskId);
  form.append('tool', session.config.tool || entry.tool);
  uploaded.forEach((file, index) => {
    form.append(`files[${index}][server_filename]`, file.serverFilename);
    form.append(`files[${index}][filename]`, file.name);
    if (file.rotate !== undefined) form.append(`files[${index}][rotate]`, String(file.rotate));
    if (file.password !== undefined) form.append(`files[${index}][password]`, String(file.password));
    if (file.pages !== undefined && file.pages !== null && options.sendPages) form.append(`files[${index}][pages]`, String(file.pages));
    if (file.elementArray !== undefined) appendValue(form, `files[${index}][elementArray]`, file.elementArray);
  });
  let response = await fetch(`${session.worker}/v1/process`, { method: 'POST', headers: authHeaders(session), body: form, signal: AbortSignal.timeout(options.timeoutMs || 120000) });
  let data = await readJson(response);
  if (response.status === 504 || (response.ok && ['TaskWaiting', 'TaskProcessing'].includes(data.status))) data = await pollTask(session, options);
  else if (!response.ok) apiError('process', response, data);
  if (data.status && !['TaskSuccess', 'TaskSuccessWithWarnings'].includes(data.status)) fail('ILOVEPDF_PROCESS_FAILED', `iLovePDF task ended with ${data.status}`);
  const download = await fetch(`${session.worker}/v1/download/${encodeURIComponent(session.taskId)}`, { headers: authHeaders(session), signal: AbortSignal.timeout(options.timeoutMs || 120000) });
  if (!download.ok) fail('ILOVEPDF_DOWNLOAD_FAILED', `iLovePDF download failed (${download.status})`, { status: download.status });
  const buffer = Buffer.from(await download.arrayBuffer());
  const disposition = download.headers.get('content-disposition') || '';
  const nameMatch = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  let extensions = data.output_extensions || null;
  if (typeof extensions === 'string') { try { extensions = JSON.parse(extensions); } catch { extensions = [extensions]; } }
  const result = { filename: nameMatch ? decodeURIComponent(nameMatch[1]) : data.download_filename || 'ilovepdf-output', contentType: download.headers.get('content-type') || 'application/octet-stream', size: buffer.length, data: buffer, slug: entry.slug, name: entry.name, tool: entry.tool, subtool: entry.subtool, category: entry.category, provenLive: entry.provenLive, status: data.status || 'TaskSuccess', timer: data.timer ?? null, outputFileNumber: data.output_filenumber ?? null, outputExtensions: extensions, inputFiles: uploaded.map(file => ({ name: file.name, size: file.data ? file.data.length : null, pages: file.pages, scanned: file.scanned })) };
  if (entry.tool === 'summarize') Object.assign(result, summarizeExtras(session, uploaded, options));
  return result;
};
export const runTool = async (slug, input, options = {}) => {
  const entry = findTool(slug);
  if (!entry) fail('ILOVEPDF_UNKNOWN_TOOL', `Unknown iLovePDF tool: ${slug}. Use tools() for the 32-tool catalog`);
  const { processOptions = {}, ...rest } = options;
  if (entry.slug === 'crop-pdf') fail('ILOVEPDF_CROP_NOT_LIVE', 'Crop PDF is client-side WebViewer cropping on iLovePDF with no server endpoint; not run as guest');
  if (entry.slug === 'scan-pdf') fail('ILOVEPDF_SCAN_NOT_LIVE', 'Scan to PDF is a QR/WebSocket phone-capture flow on iLovePDF; use imageToPdf with captured images instead');
  guardPremium(entry, processOptions);
  const files = normalizeFiles(input, rest);
  if (!files.length) fail('ILOVEPDF_BAD_INPUT', `${entry.name} needs at least one file or URL`);
  checkLimits(entry, files);
  const retries = rest.retries ?? (AI_TOOLS.has(entry.tool) ? 0 : 1);
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try { return await runOnce(entry, files, processOptions, rest); }
    catch (error) {
      lastError = error;
      const retryable = !error.code || error.status >= 500 || error.code === 'ILOVEPDF_UPLOAD_FAILED' && error.status >= 500;
      if (attempt >= retries || !retryable || error.code === 'ILOVEPDF_RATE_LIMITED' || error.code === 'ILOVEPDF_QUOTA_EXHAUSTED') throw error;
    }
  }
  throw lastError;
};
export const processTool = runTool;
const simple = slug => (input, options = {}) => runTool(slug, input, { ...options, processOptions: { ...(options.processOptions || {}), ...snakeOptions(options) } });
const snakeOptions = options => {
  const map = { outputFilename: 'output_filename', packagedFilename: 'packaged_filename', compressionLevel: 'compression_level', convertTo: 'convert_to', conformance: 'conformance', orientation: 'orientation', pageSize: 'pagesize', pagesize: 'pagesize', margin: 'margin', mergeAfter: 'merge_after', dpi: 'dpi', pdfjpgMode: 'pdfjpg_mode', languageInput: 'language_input', languageOutput: 'language_output', from: 'language_input', to: 'language_output', translateMode: 'translate_mode', summarizeLength: 'summarize_length', length: 'summarize_length', summarizeTone: 'summarize_tone', tone: 'summarize_tone', aiTier: 'ai_tier', ocrMode: 'ocr_mode', ocrLanguages: 'ocr_languages', languages: 'ocr_languages', color: 'color', text: 'text', pages: 'pages', startingNumber: 'starting_number', verticalPosition: 'vertical_position', horizontalPosition: 'horizontal_position', fontFamily: 'font_family', fontStyle: 'font_style', fontSize: 'font_size', fontColor: 'font_color' };
  const out = {};
  for (const [key, value] of Object.entries(options)) if (map[key] && value !== undefined) out[map[key]] = value;
  return out;
};
export const mergePdf = simple('merge_pdf');
export const compressPdf = simple('compress_pdf');
export const pdfToWord = simple('pdf_to_word');
export const pdfToPowerPoint = simple('pdf_to_powerpoint');
export const pdfToExcel = simple('pdf_to_excel');
export const wordToPdf = simple('word_to_pdf');
export const powerPointToPdf = simple('powerpoint_to_pdf');
export const excelToPdf = simple('excel_to_pdf');
export const pdfToJpg = (input, options = {}) => runTool('pdf_to_jpg', input, { ...options, processOptions: { pdfjpg_mode: options.mode || 'pages', ...snakeOptions(options), ...(options.processOptions || {}) } });
export const extractImages = (input, options = {}) => runTool('pdf_to_jpg', input, { ...options, processOptions: { pdfjpg_mode: 'extract', ...(options.processOptions || {}) } });
export const jpgToPdf = simple('jpg_to_pdf');
export const imageToPdf = jpgToPdf;
export const pdfToPdfA = simple('convert-pdf-to-pdfa');
export const addPageNumbers = simple('add_pdf_page_number');
export const pdfToMarkdown = simple('pdf-to-markdown');
export const organizePdf = (input, options = {}) => runTool('organize-pdf', input, { ...options, pdfinfo: options.pdfinfo ?? 1, organizeSpec: options.segments ?? options.order ?? options.pages ?? null, processOptions: { ...(options.processOptions || {}) } });
export const addWatermark = (input, options = {}) => runTool('pdf_add_watermark', input, { ...options, processOptions: { mode: options.text ? 'text' : undefined, ...snakeOptions(options), ...(options.processOptions || {}) } });
export const editPdf = simple('edit-pdf');
export const cropPdf = simple('crop-pdf');
export const scanToPdf = simple('scan-pdf');
export const signPdf = simple('sign-pdf');
export const redactPdf = simple('redact-pdf');
export const comparePdf = simple('compare-pdf');
export const repairPdf = simple('repair-pdf');
export const pdfForms = simple('pdf-forms');
export const removePages = (input, options = {}) => {
  const remove = options.removePages ?? options.remove_pages ?? options.ranges ?? options.pages;
  if (remove === undefined || remove === null || String(remove) === '') fail('ILOVEPDF_BAD_INPUT', 'removePages needs options.pages (e.g. "1" or "1,3-4")');
  return runTool('remove-pages', input, { ...options, processOptions: { split_mode: 'remove_pages', remove_pages: Array.isArray(remove) ? remove.join(',') : String(remove), merge_after: options.mergeAfter ?? true, ...(options.processOptions || {}) } });
};
export const splitPdf = (input, options = {}) => {
  let processOptions = { ...(options.processOptions || {}) };
  if (options.extractPages || options.extract) processOptions = { split_mode: 'ranges', ranges: String(options.extractPages || options.extract), merge_after: options.mergeAfter ?? false, packaged_filename: 'ilovepdf_extracted-pages', ...processOptions };
  else if (options.ranges) processOptions = { split_mode: 'ranges', ranges: String(options.ranges), merge_after: options.mergeAfter ?? false, packaged_filename: 'ilovepdf_split-range', ...processOptions };
  else processOptions = { split_mode: 'fixed_range', fixed_range: options.fixedRange ?? options.pagesPerFile ?? 1, ...processOptions };
  return runTool('split_pdf', input, { ...options, processOptions });
};
export const ocrPdf = (input, options = {}) => runTool('ocr-pdf', input, { ...options, processOptions: { ocr_mode: options.ocrMode || 'standard', ocr_languages: options.languages || options.ocrLanguages || ['eng'], ...snakeOptions(options), ...(options.processOptions || {}) } });
export const rotatePdf = (input, options = {}) => {
  const degrees = options.degrees ?? options.rotate ?? 90;
  const files = normalizeFiles(input, options).map(file => ({ ...file, rotate: file.rotate ?? degrees }));
  return runTool('rotate_pdf', files, { ...options, processOptions: { ...snakeOptions(options), ...(options.processOptions || {}) } });
};
export const protectPdf = (input, options = {}) => {
  if (!options.password) fail('ILOVEPDF_BAD_INPUT', 'protectPdf needs options.password');
  const processOptions = { password: options.password, password2: options.password, ...snakeOptions(options), ...(options.processOptions || {}) };
  if (options.ownerPassword) { processOptions.owner_password = options.ownerPassword; processOptions.owner_password2 = options.ownerPassword; }
  for (const key of ['allow_print', 'allow_modify', 'allow_copy', 'allow_fill', 'allow_annotate', 'allow_accessibility', 'allow_assembly']) if (options[key] !== undefined) processOptions[key] = options[key] ? 1 : 0;
  return runTool('protect-pdf', input, { ...options, processOptions });
};
export const unlockPdf = (input, options = {}) => {
  if (!options.password) fail('ILOVEPDF_BAD_INPUT', 'unlockPdf needs options.password (the password you set on the file)');
  const files = normalizeFiles(input, options).map(file => ({ ...file, password: file.password ?? options.password }));
  return runTool('unlock_pdf', files, { ...options, processOptions: { ...snakeOptions(options), ...(options.processOptions || {}) } });
};
export const htmlToPdf = (url, options = {}) => {
  if (typeof url !== 'string' || !/^https?:\/\//.test(url)) fail('ILOVEPDF_HTML_NOT_LIVE', 'htmlToPdf proven live only with a public http(s) URL; html file upload is rejected and zip/paste mode is not live');
  const processOptions = { url, view_width: options.viewWidth ?? 1280, page_size: options.pageSize || 'A4', single_page: options.singlePage ?? true, ...(options.processOptions || {}) };
  if (options.pageMargin !== undefined) processOptions.page_margin = options.pageMargin;
  if (options.blockAds !== undefined) processOptions.block_ads = options.blockAds;
  if (options.removePopups !== undefined) processOptions.remove_popups = options.removePopups;
  if (options.removeBackground !== undefined) processOptions.remove_background = options.removeBackground;
  return runTool('html-to-pdf', [{ name: options.filename || 'page.url', url }], { ...options, processOptions });
};
export const officeToPdf = (input, options = {}) => {
  const files = normalizeFiles(input, options);
  const ext = (files[0]?.name || '').split('.').pop().toLowerCase();
  const slug = ['ppt', 'pptx', 'odp', 'pps', 'ppsx', 'sxi'].includes(ext) ? 'powerpoint_to_pdf' : ['xls', 'xlsx', 'ods', 'ots', 'sdc', 'sxc'].includes(ext) ? 'excel_to_pdf' : 'word_to_pdf';
  return runTool(slug, files, { ...options, processOptions: { ...snakeOptions(options), ...(options.processOptions || {}) } });
};
export const summarizePdf = (input, options = {}) => runTool('pdf-summarize', input, { ...options, processOptions: { ai_tier: options.aiTier || 'standard', ...snakeOptions(options), ...(options.processOptions || {}) } });
export const translatePdf = (input, options = {}) => {
  const processOptions = { ai_tier: options.aiTier || 'standard', language_input: options.from || options.languageInput || 'eng', language_output: options.to || options.languageOutput, translate_mode: options.translateMode || options.mode || 'layout', ...snakeOptions(options), ...(options.processOptions || {}) };
  if (!processOptions.language_output) fail('ILOVEPDF_BAD_INPUT', 'translatePdf needs options.to (output language code, e.g. spa, ind is input-only in UI list)');
  return runTool('translate-pdf', input, { ...options, processOptions });
};
export const workflows = async () => fail('ILOVEPDF_WORKFLOWS_NOT_LIVE', 'Workflows need a logged-in iLovePDF account and are not run as guest');
export const premiumVariant = async name => fail('ILOVEPDF_PREMIUM_NOT_LIVE', `${name || 'Premium variant'} is Premium on iLovePDF and is not run as guest`);
export const appInfo = () => ({ site: SITE, toolCount: TOOLS.length, provenLive: TOOLS.filter(item => item.provenLive).map(item => item.slug), mapped: TOOLS.filter(item => !item.provenLive).map(item => item.slug), guest: true, account: false, workflows: 'not-live-login', premiumVariants: 'not-live', notLive: ['crop-pdf', 'scan-pdf', 'workflows'], note: 'Guest session is fetched fresh from the public tool page per task and never returned or stored; files are processed server-side by iLovePDF' });
export default { tools, tool, runTool, processTool, mergePdf, splitPdf, compressPdf, ocrPdf, pdfToJpg, extractImages, pdfToWord, pdfToPowerPoint, pdfToExcel, pdfToPdfA, jpgToPdf, imageToPdf, htmlToPdf, officeToPdf, wordToPdf, powerPointToPdf, excelToPdf, rotatePdf, addPageNumbers, protectPdf, unlockPdf, summarizePdf, translatePdf, pdfToMarkdown, organizePdf, addWatermark, removePages, editPdf, cropPdf, scanToPdf, signPdf, redactPdf, comparePdf, repairPdf, pdfForms, workflows, premiumVariant, appInfo };
