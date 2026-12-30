import crypto from 'node:crypto';
import os from 'node:os';
const API = 'https://api.ezmaker.ai/api/v1';
const SITE = 'https://ezmaker.ai';
const BRAND_ID = 37;
const APP_ID = 'pixnova';
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCwlO+boC6cwRo3UfXVBadaYwcX
0zKS2fuVNY2qZ0dgwb1NJ+/Q9FeAosL4ONiosD71on3PVYqRUlL5045mvH2K9i8b
AFVMEip7E6RMK6tKAAif7xzZrXnP1GZ5Rijtqdgwh+YmzTo39cuBCsZqK9oEoeQ3
r/myG9S+9cR5huTuFQIDAQAB
-----END PUBLIC KEY-----`;
const WATERMARK_TYPES = ['auto', 'mark', 'text', 'logo', 'emoji', 'objects'];
const TOOLS = [
  {"slug": "ai-baby-podcast", "fnName": "demo-baby-podcast", "recordType": [75], "callType": 1, "checkStatusPath": null, "name": "AI Baby Podcast", "provenLive": false, "url": "https://ezmaker.ai/ai-baby-podcast/"},
  {"slug": "ai-background-remover", "fnName": "remove-bg", "recordType": [28], "callType": 3, "checkStatusPath": "/aikit/check-status", "name": "AI Background Remover", "provenLive": true, "url": "https://ezmaker.ai/ai-background-remover/"},
  {"slug": "ai-cartoon-lip-sync-generator", "fnName": "demo-cartoon-lip-sync", "recordType": [78], "callType": 1, "checkStatusPath": null, "name": "AI Cartoon Lip Sync Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-cartoon-lip-sync-generator/"},
  {"slug": "ai-clothes-changer", "fnName": "demo-ai-virtual-try-on", "recordType": [], "callType": 3, "checkStatusPath": "/aikit/check-status", "name": "AI Clothes Changer", "provenLive": false, "url": "https://ezmaker.ai/ai-clothes-changer/"},
  {"slug": "ai-color-correction", "fnName": "demo-color-correction", "recordType": [68], "callType": 1, "checkStatusPath": null, "name": "AI Color Correction", "provenLive": false, "url": "https://ezmaker.ai/ai-color-correction/"},
  {"slug": "ai-dialogue-video", "fnName": "demo-dialogue-video", "recordType": [88], "callType": 1, "checkStatusPath": null, "name": "AI Dialogue Video", "provenLive": false, "url": "https://ezmaker.ai/ai-dialogue-video/"},
  {"slug": "ai-drawing-lip-sync-generator", "fnName": "demo-drawing-lip-sync", "recordType": [77], "callType": 1, "checkStatusPath": null, "name": "AI Drawing Lip Sync Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-drawing-lip-sync-generator/"},
  {"slug": "ai-face-swap", "fnName": "face-swap", "recordType": [1, 2], "callType": null, "checkStatusPath": "/fs/image-check-status", "name": "AI Face Swap", "provenLive": false, "url": "https://ezmaker.ai/ai-face-swap/"},
  {"slug": "ai-gif-face-swap", "fnName": "demo-gif-faceswap", "recordType": [5, 6], "callType": null, "checkStatusPath": "/fs/check-status", "name": "AI Gif Face Swap", "provenLive": false, "url": "https://ezmaker.ai/ai-gif-face-swap/"},
  {"slug": "ai-gif-generator", "fnName": "demo-gif-generator", "recordType": [111], "callType": null, "checkStatusPath": null, "name": "AI GIF Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-gif-generator/"},
  {"slug": "ai-hairstyle-changer", "fnName": "demo-change-hair-v1", "recordType": [], "callType": 3, "checkStatusPath": "/aikit/check-status", "name": "AI Hairstyle Changer", "provenLive": false, "url": "https://ezmaker.ai/ai-hairstyle-changer/"},
  {"slug": "ai-headshot-generator", "fnName": "demo-headshot-v1", "recordType": [124], "callType": null, "checkStatusPath": null, "name": "AI Headshot Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-headshot-generator/"},
  {"slug": "ai-image-editor", "fnName": "demo-image-editor", "recordType": [38], "callType": 1, "checkStatusPath": null, "name": "AI Image Editor", "provenLive": false, "url": "https://ezmaker.ai/ai-image-editor/"},
  {"slug": "ai-image-inpainting", "fnName": "demo-image-inpaint", "recordType": [43], "callType": 1, "checkStatusPath": null, "name": "AI Image Inpainting", "provenLive": false, "url": "https://ezmaker.ai/ai-image-inpainting/"},
  {"slug": "ai-lip-sync-generator", "fnName": "demo-ai-lip-sync", "recordType": [41], "callType": null, "checkStatusPath": null, "name": "AI Lip Sync Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-lip-sync-generator/"},
  {"slug": "ai-music-generator", "fnName": "demo-text2music", "recordType": [39], "callType": 1, "checkStatusPath": null, "name": "AI Music Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-music-generator/"},
  {"slug": "ai-object-remover", "fnName": "demo-object-remover-v1", "recordType": [122], "callType": null, "checkStatusPath": null, "name": "AI Object Remover", "provenLive": true, "url": "https://ezmaker.ai/ai-object-remover/"},
  {"slug": "ai-office-designer", "fnName": "demo-office-designer", "recordType": [85], "callType": 1, "checkStatusPath": null, "name": "AI Office Designer", "provenLive": false, "url": "https://ezmaker.ai/ai-office-designer/"},
  {"slug": "ai-pet-talking", "fnName": "demo-pet-talking", "recordType": [64], "callType": 1, "checkStatusPath": null, "name": "AI Pet Talking", "provenLive": false, "url": "https://ezmaker.ai/ai-pet-talking/"},
  {"slug": "ai-photo-enhancer", "fnName": "enhance-img", "recordType": [12], "callType": 1, "checkStatusPath": null, "name": "AI Photo Enhancer", "provenLive": true, "url": "https://ezmaker.ai/ai-photo-enhancer/"},
  {"slug": "ai-room-cleaner", "fnName": "demo-room-cleaner", "recordType": [81], "callType": 1, "checkStatusPath": null, "name": "AI Room Cleaner", "provenLive": false, "url": "https://ezmaker.ai/ai-room-cleaner/"},
  {"slug": "ai-room-planner", "fnName": "demo-room-planner", "recordType": [82], "callType": 1, "checkStatusPath": null, "name": "AI Room Planner", "provenLive": false, "url": "https://ezmaker.ai/ai-room-planner/"},
  {"slug": "ai-singing-photo", "fnName": "demo-sing-photo", "recordType": [80], "callType": 1, "checkStatusPath": null, "name": "AI Singing Photo", "provenLive": false, "url": "https://ezmaker.ai/ai-singing-photo/"},
  {"slug": "ai-talking-photo", "fnName": "demo-talking-photo", "recordType": [33], "callType": 1, "checkStatusPath": null, "name": "AI Talking Photo", "provenLive": false, "url": "https://ezmaker.ai/ai-talking-photo/"},
  {"slug": "ai-video-editor", "fnName": "demo-video-editor", "recordType": [98], "callType": null, "checkStatusPath": null, "name": "AI Video Editor", "provenLive": false, "url": "https://ezmaker.ai/ai-video-editor/"},
  {"slug": "ai-video-enhancer", "fnName": "demo-enhance-video", "recordType": [29], "callType": 1, "checkStatusPath": null, "name": "AI Video Enhancer", "provenLive": false, "url": "https://ezmaker.ai/ai-video-enhancer/"},
  {"slug": "ai-virtual-staging", "fnName": "demo-virtual-staging", "recordType": [55], "callType": 1, "checkStatusPath": null, "name": "AI Virtual Staging", "provenLive": false, "url": "https://ezmaker.ai/ai-virtual-staging/"},
  {"slug": "ai-vocal-remover", "fnName": "demo-voice-extract", "recordType": [47], "callType": 1, "checkStatusPath": null, "name": "AI Vocal Remover", "provenLive": false, "url": "https://ezmaker.ai/ai-vocal-remover/"},
  {"slug": "ai-voice-clone", "fnName": "demo-voice-clone", "recordType": [35], "callType": 1, "checkStatusPath": null, "name": "AI Voice Clone", "provenLive": false, "url": "https://ezmaker.ai/ai-voice-clone/"},
  {"slug": "ai-wedding-photo-generator", "fnName": "demo-wedding-generator", "recordType": [123], "callType": null, "checkStatusPath": null, "name": "AI Wedding Photo Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-wedding-photo-generator/"},
  {"slug": "animal-face-swap", "fnName": "demo-animal-fs", "recordType": [67], "callType": 3, "checkStatusPath": "/aikit/check-status", "name": "Animal Face Swap", "provenLive": false, "url": "https://ezmaker.ai/animal-face-swap/"},
  {"slug": "batch-face-swap", "fnName": "demo-batch-faceswap", "recordType": [9], "callType": null, "checkStatusPath": "/fs/check-batch-status", "name": "Batch Face Swap", "provenLive": false, "url": "https://ezmaker.ai/batch-face-swap/"},
  {"slug": "christmas-card", "fnName": "demo-christmas-card", "recordType": [128], "callType": null, "checkStatusPath": null, "name": "Christmas Card Maker", "provenLive": false, "url": "https://ezmaker.ai/christmas-card-maker/"},
  {"slug": "clothes-changer", "fnName": "demo-ai-virtual-try-on", "recordType": [120], "callType": null, "checkStatusPath": null, "name": "AI Clothes Changer", "provenLive": false, "url": "https://ezmaker.ai/ai-clothes-changer/"},
  {"slug": "enhance-img", "fnName": "enhance-img", "recordType": [12], "callType": null, "checkStatusPath": null, "name": "Photo Enhancer", "provenLive": true, "url": "https://ezmaker.ai/ai-photo-enhancer/"},
  {"slug": "face-emoji-remover", "fnName": "demo-emoji-remover", "recordType": [58], "callType": 1, "checkStatusPath": null, "name": "Face Emoji Remover", "provenLive": false, "url": "https://ezmaker.ai/face-emoji-remover/"},
  {"slug": "feet-generator", "fnName": "demo-ai-feet-generator", "recordType": [117], "callType": null, "checkStatusPath": null, "name": "AI Feet Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-feet-generator/"},
  {"slug": "floor-plan-generator", "fnName": "demo-floor-plan-generator", "recordType": [84], "callType": 1, "checkStatusPath": null, "name": "Floor Plan Generator", "provenLive": false, "url": "https://ezmaker.ai/floor-plan-generator/"},
  {"slug": "frame-to-video", "fnName": "demo-headtail2video", "recordType": [25], "callType": null, "checkStatusPath": null, "name": "Frame To Video", "provenLive": false, "url": "https://ezmaker.ai/frame-to-video/"},
  {"slug": "garden-designer", "fnName": "demo-garden-designer", "recordType": [87], "callType": 1, "checkStatusPath": null, "name": "Garden Designer", "provenLive": false, "url": "https://ezmaker.ai/garden-designer/"},
  {"slug": "gif-face-swap", "fnName": "demo-gif-faceswap", "recordType": [5, 6], "callType": null, "checkStatusPath": "/fs/check-status", "name": "Gif Face Swap", "provenLive": false, "url": "https://ezmaker.ai/gif-face-swap/"},
  {"slug": "hairstyle-changer", "fnName": "demo-change-hair-v1", "recordType": [119], "callType": null, "checkStatusPath": null, "name": "AI Hairstyle Changer", "provenLive": false, "url": "https://ezmaker.ai/ai-hairstyle-changer/"},
  {"slug": "image-edit", "fnName": "demo-qwen-image-editor", "recordType": [118], "callType": null, "checkStatusPath": null, "name": "AI Photo Editor", "provenLive": false, "url": "https://ezmaker.ai/image-edit/"},
  {"slug": "image-extender", "fnName": "demo-image-extender", "recordType": [30], "callType": null, "checkStatusPath": null, "name": "Image Extender", "provenLive": false, "url": "https://ezmaker.ai/ai-image-extender/"},
  {"slug": "image-to-image", "fnName": "demo-image-to-image", "recordType": [127], "callType": null, "checkStatusPath": null, "name": "Image to Image", "provenLive": false, "url": "https://ezmaker.ai/image-to-image/"},
  {"slug": "image-to-video", "fnName": "demo-img2video", "recordType": [23], "callType": null, "checkStatusPath": null, "name": "Image to Video", "provenLive": false, "url": "https://ezmaker.ai/image-to-video/"},
  {"slug": "image-upscaler", "fnName": "demo-image-upscaler", "recordType": [114], "callType": null, "checkStatusPath": null, "name": "Image Upscaler", "provenLive": true, "url": "https://ezmaker.ai/ai-image-upscaler/"},
  {"slug": "magic-eraser", "fnName": "demo-magic-eraser", "recordType": [76], "callType": 1, "checkStatusPath": null, "name": "Magic Eraser", "provenLive": true, "url": "https://ezmaker.ai/magic-eraser-ai/"},
  {"slug": "magic-eraser-ai", "fnName": "demo-magic-eraser", "recordType": [76], "callType": null, "checkStatusPath": null, "name": "Magic Eraser", "provenLive": true, "url": "https://ezmaker.ai/magic-eraser-ai/"},
  {"slug": "multiple-face-swap", "fnName": "multiple-face-swap", "recordType": [1, 2], "callType": null, "checkStatusPath": "/fs/image-check-status", "name": "Multiple Face Swap", "provenLive": false, "url": "https://ezmaker.ai/multiple-face-swap/"},
  {"slug": "multiple-face-swap-gif", "fnName": "multiple-face-swap-gif", "recordType": [5, 6], "callType": null, "checkStatusPath": "/fs/check-status", "name": "Multiple Face Swap Gif", "provenLive": false, "url": "https://ezmaker.ai/multiple-face-swap-gif/"},
  {"slug": "multiple-face-swap-video", "fnName": "multiple-face-swap-video", "recordType": [3, 4], "callType": null, "checkStatusPath": "/fs/check-status", "name": "Multiple Face Swap Video", "provenLive": false, "url": "https://ezmaker.ai/multiple-face-swap-video/"},
  {"slug": "nano-banana-ai", "fnName": "demo-nano-banana-prompt", "recordType": [69], "callType": 1, "checkStatusPath": null, "name": "Nano Banana Ai", "provenLive": false, "url": "https://ezmaker.ai/nano-banana-ai/"},
  {"slug": "photo-colorizer", "fnName": "demo-photo-colorizer", "recordType": [126], "callType": null, "checkStatusPath": null, "name": "Photo Colorizer", "provenLive": false, "url": "https://ezmaker.ai/photo-colorizer/"},
  {"slug": "photo-effects", "fnName": "demo-image-filter", "recordType": [44], "callType": null, "checkStatusPath": null, "name": "Photo Effects", "provenLive": false, "url": "https://ezmaker.ai/photo-effects/"},
  {"slug": "photo-restoration", "fnName": "demo-photo-restoration", "recordType": [121], "callType": null, "checkStatusPath": null, "name": "AI Photo Restoration", "provenLive": false, "url": "https://ezmaker.ai/photo-restoration/"},
  {"slug": "photo-to-anime", "fnName": "demo-photo-to-anime", "recordType": [125], "callType": null, "checkStatusPath": null, "name": "Photo to Anime", "provenLive": false, "url": "https://ezmaker.ai/photo-to-anime/"},
  {"slug": "photo-to-sketch", "fnName": "demo-photo-to-sketch", "recordType": [129], "callType": null, "checkStatusPath": null, "name": "Photo to Sketch", "provenLive": false, "url": "https://ezmaker.ai/photo-to-sketch/"},
  {"slug": "reference-to-video", "fnName": "demo-character2video", "recordType": [26], "callType": null, "checkStatusPath": null, "name": "Reference To Video", "provenLive": false, "url": "https://ezmaker.ai/reference-to-video/"},
  {"slug": "remove-bg", "fnName": "remove-bg", "recordType": [28], "callType": null, "checkStatusPath": null, "name": "Background Remover", "provenLive": true, "url": "https://ezmaker.ai/ai-background-remover/"},
  {"slug": "remove-mark", "fnName": "remove-mark", "recordType": [17], "callType": null, "checkStatusPath": null, "name": "Watermark Remover", "provenLive": true, "url": "https://ezmaker.ai/ai-watermark-remover/"},
  {"slug": "speech-to-speech", "fnName": "demo-speech2speech", "recordType": [61], "callType": 1, "checkStatusPath": null, "name": "Speech To Speech", "provenLive": false, "url": "https://ezmaker.ai/speech-to-speech/"},
  {"slug": "subtitle-generator", "fnName": "demo-auto-subtitle", "recordType": [42], "callType": 1, "checkStatusPath": null, "name": "Subtitle Generator", "provenLive": false, "url": "https://ezmaker.ai/subtitle-generator/"},
  {"slug": "text-to-image", "fnName": "demo-ez-text2image", "recordType": [116], "callType": null, "checkStatusPath": null, "name": "Text to Image", "provenLive": false, "url": "https://ezmaker.ai/ai-image-generator/"},
  {"slug": "text-to-speech", "fnName": "demo-text2speech-v1", "recordType": [60], "callType": 1, "checkStatusPath": null, "name": "Text To Speech", "provenLive": false, "url": "https://ezmaker.ai/text-to-speech/"},
  {"slug": "text-to-video", "fnName": "demo-txt2video", "recordType": [22], "callType": null, "checkStatusPath": null, "name": "Text To Video", "provenLive": false, "url": "https://ezmaker.ai/text-to-video/"},
  {"slug": "unblur-image", "fnName": "demo-unblur-image", "recordType": [115], "callType": null, "checkStatusPath": null, "name": "Unblur Image", "provenLive": false, "url": "https://ezmaker.ai/unblur-image/"},
  {"slug": "video-effect", "fnName": "demo-scene2video", "recordType": [24], "callType": null, "checkStatusPath": null, "name": "Video Effect", "provenLive": false, "url": "https://ezmaker.ai/video-effect/"},
  {"slug": "video-extender", "fnName": "demo-video-extender", "recordType": [59], "callType": null, "checkStatusPath": null, "name": "Video Extender", "provenLive": false, "url": "https://ezmaker.ai/video-extender/"},
  {"slug": "video-face-swap", "fnName": "demo-video-faceswap", "recordType": [3, 4], "callType": null, "checkStatusPath": "/fs/check-status", "name": "Video Face Swap", "provenLive": false, "url": "https://ezmaker.ai/video-face-swap/"},
  {"slug": "video-frame", "fnName": "demo-headtail2video", "recordType": [25], "callType": null, "checkStatusPath": null, "name": "Frame to Video", "provenLive": false, "url": "https://ezmaker.ai/video-frame/"},
  {"slug": "video-reference", "fnName": "demo-character2video", "recordType": [26], "callType": null, "checkStatusPath": null, "name": "Reference to Video", "provenLive": false, "url": "https://ezmaker.ai/video-reference/"},
  {"slug": "video-text-image", "fnName": "demo-img2video", "recordType": [23], "callType": null, "checkStatusPath": null, "name": "AI Video Generator", "provenLive": false, "url": "https://ezmaker.ai/ai-video-generator/"},
  {"slug": "video-watermark-remover", "fnName": "demo-remove-video-mark", "recordType": [32], "callType": 1, "checkStatusPath": null, "name": "Video Watermark Remover", "provenLive": false, "url": "https://ezmaker.ai/video-watermark-remover/"},
  {"slug": "vidu-q3", "fnName": "demo-img2video", "recordType": [23], "callType": null, "checkStatusPath": null, "name": "Vidu Q3", "provenLive": false, "url": "https://ezmaker.ai/vidu-q3/"}
];
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const fingerprintOf = options => options.fingerprint || crypto.createHash('md5').update(`${os.hostname()}:${os.platform()}:${os.arch()}`).digest('hex');
const headers = (fnName, options = {}) => {
  const fp = fingerprintOf(options);
  const aes = crypto.randomBytes(18).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 16).padEnd(16, 'x');
  const cipher = crypto.createCipheriv('aes-128-cbc', aes, aes);
  const fp1 = Buffer.concat([cipher.update(`${APP_ID}:${fp}`, 'utf8'), cipher.final()]).toString('base64');
  const guide = crypto.publicEncrypt({ key: PUBLIC_KEY, padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(aes)).toString('base64');
  return { fp, fp1, 'x-guide': guide, 'brand-key': crypto.createHash('md5').update('ezmaker.ai').digest('hex').substring(8, 24), 'x-code': String(Date.now()), nonce: fnName, origin: SITE, referer: `${SITE}/`, 'user-agent': 'Mozilla/5.0', 'content-type': 'application/json' };
};
const post = async (path, body, fnName, options = {}) => {
  const response = await fetch(`${API}${path}`, { method: 'POST', headers: headers(fnName, options), body: JSON.stringify({ ...body, request_from: BRAND_ID }) });
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.code !== 200) fail(data?.detail?.code || data?.code || response.status, data?.detail?.message || data?.detail || data?.message || `EzMaker request failed (${response.status})`);
  return data.data;
};
export const tools = () => TOOLS.map(tool => ({ ...tool }));
export const tool = slug => TOOLS.find(item => item.slug === slug || item.fnName === slug) || null;
export const createTask = async (fnName, input = {}, options = {}) => {
  const data = await post('/aikit/create', { fn_name: fnName, call_type: options.callType ?? 3, input: { ...input, request_from: BRAND_ID } }, fnName, options);
  return { taskId: data.task_id, fnName, callType: options.callType ?? 3, consumeType: data.points_type ?? data.point_type ?? 0, queueLength: data.queue_len ?? null, rank: data.rank ?? null, consumePoints: data.consume_points ?? null };
};
export const checkStatus = async (task, options = {}) => {
  const data = await post('/aikit/check-status', { task_id: task.taskId, fn_name: task.fnName, call_type: task.callType ?? 3, consume_type: task.consumeType ?? 0 }, task.fnName, options);
  const result = Array.isArray(data.result_image) ? data.result_image[0] : data.result_image || data.result_video || data.result_url || null;
  return { status: data.status, statusName: data.status === 2 ? 'done' : data.status === 1 ? 'running' : data.status === 0 ? 'queued' : 'failed', resultUrl: result ? (/^https?:\/\//.test(result) ? result : `https://temp.ezmaker.ai/${result}`) : null, error: data.error || null, raw: data };
};
export const runTool = async (fnName, input = {}, options = {}) => {
  const task = await createTask(fnName, input, options);
  const deadline = Date.now() + (options.timeoutMs ?? 300000);
  while (Date.now() < deadline) {
    await sleep(options.pollMs ?? 3000);
    const state = await checkStatus(task, options);
    if (state.status === 2) return { ...task, ...state };
    if (state.status !== 0 && state.status !== 1) fail('EZMAKER_TASK_FAILED', state.error || 'EzMaker task failed');
  }
  fail('EZMAKER_TIMEOUT', 'EzMaker task timed out');
};
const imageTool = fnName => (imageUrl, options = {}) => runTool(fnName, { source_image: imageUrl, ...(options.input || {}) }, options);
export const removeWatermark = (imageUrl, options = {}) => {
  const type = options.type || 'auto';
  if (!WATERMARK_TYPES.includes(type)) fail('EZMAKER_BAD_TYPE', `type must be one of ${WATERMARK_TYPES.join(', ')}`);
  return runTool('remove-mark', { source_image: imageUrl, type, ...(options.prompt ? { prompt: options.prompt } : {}) }, options);
};
export const removeBackground = imageTool('remove-bg');
export const enhancePhoto = imageTool('enhance-img');
export const magicEraser = imageTool('demo-magic-eraser');
export const removeObject = imageTool('demo-object-remover-v1');
export const upscaleImage = imageTool('demo-image-upscaler');
export const uploadImage = async () => fail('EZMAKER_UPLOAD_NOT_LIVE', 'Direct upload needs an embedded client token that is not taken; pass a public image URL instead');
export const removeVideoWatermark = async () => fail('EZMAKER_VIDEO_NOT_LIVE', 'No video watermark page on ezmaker.ai and demo-remove-video-mark returns invalid fn_name on this brand');
export const appInfo = () => ({ site: SITE, api: API, brandId: BRAND_ID, toolCount: TOOLS.length, provenLive: [...new Set(TOOLS.filter(item => item.provenLive).map(item => item.fnName))], watermarkTypes: WATERMARK_TYPES, upload: 'not-live', videoWatermark: 'not-live' });
export default { tools, tool, createTask, checkStatus, runTool, removeWatermark, removeBackground, enhancePhoto, magicEraser, removeObject, upscaleImage, uploadImage, removeVideoWatermark, appInfo };
