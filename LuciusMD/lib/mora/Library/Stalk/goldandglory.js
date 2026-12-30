import crypto from 'node:crypto';

const APP_ID = '100140';
const CLIENT_TYPE = 2;
const REDIRECT_URI = 'gop100140://auth/';
const MSDK_BASE = 'https://connect.garena.com';
const LOGIN_BASE = 'https://login.goldandglorymobile.com';
const MSDK_UA = 'GarenaMSDK/4.0.13 (Android 13; en-US)';
const AES_KEY = Buffer.from('Hbx3JLETY)6Qmgkc', 'utf8');
const AES_IV = Buffer.from('uTCNK8UUwFP#JB7_', 'utf8');
const AES_HEADER = 'v1 1';
const DEFAULT_REGION_IP = '1.54.0.1';
const CLIENT_VERSION = '2.35.0';

export class GngError extends Error {
	constructor(message, status, code, raw) {
		super(message);
		this.name = 'GngError';
		this.status = status ?? 0;
		this.code = code ?? null;
		this.raw = raw ?? null;
	}
}

const varint = value => {
	let v = BigInt(value);
	if (v < 0n) v += 1n << 64n;
	const bytes = [];
	while (v > 0x7fn) {
		bytes.push(Number((v & 0x7fn) | 0x80n));
		v >>= 7n;
	}
	bytes.push(Number(v));
	return Buffer.from(bytes);
};

const tag = (field, wire) => varint((field << 3) | wire);
const pbVarint = (field, value) => Buffer.concat([tag(field, 0), varint(value)]);
const pbString = (field, value) => {
	const data = Buffer.from(String(value), 'utf8');
	return Buffer.concat([tag(field, 2), varint(data.length), data]);
};
const pbMessage = (field, value) => {
	const data = Buffer.isBuffer(value) ? value : Buffer.from(value);
	return Buffer.concat([tag(field, 2), varint(data.length), data]);
};
const pb = fields => Buffer.concat(fields.filter(Boolean));

const readVarint = (buf, offset) => {
	let result = 0n;
	let shift = 0n;
	let index = offset;
	while (index < buf.length) {
		const byte = buf[index++];
		result |= BigInt(byte & 0x7f) << shift;
		if (!(byte & 0x80)) return [result, index];
		shift += 7n;
		if (shift > 70n) break;
	}
	throw new Error('truncated varint');
};

const toNumber = value => (value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value.toString());

const parseFields = buf => {
	const fields = [];
	let index = 0;
	while (index < buf.length) {
		const [key, afterKey] = readVarint(buf, index);
		index = afterKey;
		const field = Number(key >> 3n);
		const wire = Number(key & 7n);
		if (field === 0) break;
		if (wire === 0) {
			const [value, afterValue] = readVarint(buf, index);
			index = afterValue;
			fields.push({ field, wire, value: toNumber(value) });
		} else if (wire === 2) {
			const [length, afterLength] = readVarint(buf, index);
			index = afterLength;
			const end = index + Number(length);
			if (end > buf.length) break;
			fields.push({ field, wire, value: buf.subarray(index, end) });
			index = end;
		} else if (wire === 5) {
			fields.push({ field, wire, value: buf.subarray(index, index + 4) });
			index += 4;
		} else if (wire === 1) {
			fields.push({ field, wire, value: buf.subarray(index, index + 8) });
			index += 8;
		} else {
			break;
		}
	}
	return fields;
};

const SCHEMAS = {
	callsign: {
		1: ['accountId', 'number'],
		2: ['nickname', 'string'],
		3: ['level', 'number'],
		4: ['exp', 'number'],
		5: ['lockRegion', 'string'],
		6: ['lastLoginAt', 'number'],
		7: ['rank', 'rank'],
		9: ['clanId', 'number'],
		10: ['selectedItems', 'selectedItem', true],
		11: ['clanName', 'string'],
		12: ['externalName', 'string'],
		13: ['externalIcon', 'string'],
		15: ['vipCards', 'vipCard', true],
		16: ['usedClassGroups', 'usedClassGroup', true]
	},
	rank: { 1: ['rank', 'number'], 2: ['rankPoints', 'number'], 3: ['maxRank', 'number'], 4: ['seasonId', 'number'], 5: ['rankMarkCount', 'number'] },
	selectedItem: { 1: ['selectType', 'number'], 2: ['id', 'number'], 3: ['instanceId', 'number'] },
	vipCard: { 1: ['cardType', 'number'], 2: ['startTime', 'number'], 3: ['endTime', 'number'] },
	usedClassGroup: { 1: ['classGroupId', 'number'], 2: ['times', 'number'] },
	costume: { 2: ['slotId', 'number'], 4: ['isChosen', 'bool'], 5: ['classGroupId', 'number'] },
	badge: { 1: ['badgeId', 'number'], 2: ['count', 'number'] },
	stats: {
		1: ['matchCount', 'number'],
		2: ['wins', 'number'],
		3: ['kills', 'number'],
		4: ['totalNewItemsValue', 'number'],
		5: ['maxNewItemsValue', 'number'],
		6: ['totalSurvivalTime', 'number']
	},
	savedItem: { 1: ['slotId', 'number'], 2: ['item', 'item'] },
	item: {
		1: ['id', 'number'],
		2: ['instanceId', 'number'],
		3: ['count', 'number'],
		4: ['location', 'number'],
		5: ['classId', 'number'],
		6: ['cellIndex', 'number'],
		7: ['expireAt', 'number'],
		8: ['tradable', 'bool'],
		9: ['status', 'number'],
		10: ['type', 'number'],
		11: ['subType', 'number'],
		13: ['gearScore', 'number'],
		14: ['seasonId', 'number'],
		15: ['durationSec', 'number']
	},
	classGroup: { 1: ['classGroupId', 'number'], 2: ['weaponType', 'number'] },
	avatar: { 1: ['bodyType', 'number'], 2: ['face', 'number'], 3: ['hairstyle', 'number'] },
	blacklist: { 1: ['banReason', 'number'], 2: ['expireDuration', 'number'], 3: ['banTime', 'number'], 4: ['banExpireTime', 'number'] },
	clan: { 1: ['clanId', 'number'], 2: ['channelSecret', 'string'] },
	idc: { 1: ['region', 'string'], 2: ['name', 'string'], 3: ['serverIp', 'string'], 4: ['isDefault', 'bool'] },
	personal: {
		1: ['account', 'callsign'],
		2: ['costume', 'costume'],
		3: ['maxRank', 'number'],
		4: ['rankMarkCount', 'number'],
		5: ['currentCollectionValue', 'number'],
		6: ['maxCollectionLevel', 'number'],
		7: ['collectionMarkCount', 'number'],
		11: ['badges', 'badge', true],
		14: ['lifeStats', 'stats'],
		15: ['seasonStats', 'stats'],
		16: ['collectionValue', 'number'],
		17: ['campValue', 'number'],
		18: ['warehouseValue', 'number'],
		19: ['coinsValue', 'number'],
		21: ['savedCoins', 'number'],
		22: ['savedItems', 'savedItem', true],
		23: ['classGroups', 'classGroup', true]
	},
	searchResult: { 1: ['account', 'callsign'] },
	authLogin: {
		1: ['accountId', 'number'],
		2: ['lockRegion', 'string'],
		3: ['noticeRegion', 'string'],
		4: ['token', 'string'],
		5: ['tokenTtl', 'number'],
		6: ['ipRegion', 'string'],
		7: ['appServerId', 'number'],
		8: ['serverUrl', 'string'],
		9: ['blacklist', 'blacklist'],
		10: ['ageCheck', 'bool']
	},
	loginData: {
		1: ['accountId', 'number'],
		2: ['lockRegion', 'string'],
		3: ['nickname', 'string'],
		4: ['createdAt', 'number'],
		5: ['level', 'number'],
		6: ['exp', 'number'],
		8: ['gems', 'number'],
		9: ['noticeAddress', 'string'],
		10: ['serverTime', 'number'],
		11: ['noticeRegion', 'string'],
		12: ['ttl', 'number'],
		13: ['ipRegion', 'string'],
		14: ['lastLoginAt', 'number'],
		15: ['loginDays', 'number'],
		16: ['chatAddress', 'string'],
		17: ['avatar', 'avatar'],
		18: ['idcList', 'idc', true],
		19: ['blacklist', 'blacklist'],
		20: ['eventGateway', 'string'],
		21: ['clan', 'clan']
	}
};

const decodeBySchema = (buf, schemaName) => {
	const schema = SCHEMAS[schemaName];
	const out = {};
	for (const item of parseFields(buf)) {
		const rule = schema[item.field];
		if (!rule) continue;
		const [name, type, repeated] = rule;
		if (type === 'string') {
			const value = item.value.toString('utf8');
			if (repeated) (out[name] ??= []).push(value);
			else out[name] = value;
		} else if (type === 'number') {
			const value = typeof item.value === 'bigint' ? toNumber(item.value) : item.value;
			if (repeated) (out[name] ??= []).push(value);
			else out[name] = value;
		} else if (type === 'bool') {
			out[name] = Number(item.value) !== 0;
		} else {
			const value = decodeBySchema(item.value, type);
			if (repeated) (out[name] ??= []).push(value);
			else out[name] = value;
		}
	}
	return out;
};

const aesEncrypt = data => {
	const cipher = crypto.createCipheriv('aes-128-cbc', AES_KEY, AES_IV);
	return Buffer.concat([cipher.update(data), cipher.final()]);
};

const request = async (url, { method = 'POST', body, headers = {}, json = false } = {}) => {
	const init = { method, headers: { ...headers } };
	if (body !== undefined) {
		init.body = json ? JSON.stringify(body) : body;
		if (json) init.headers['content-type'] = 'application/json';
	}
	const res = await fetch(url, init);
	const raw = Buffer.from(await res.arrayBuffer());
	return { status: res.status, raw, text: raw.toString('utf8') };
};

const throwHttp = (res, context) => {
	const message = res.text.trim() || `HTTP ${res.status}`;
	const code = message.startsWith('BR_') ? message : null;
	throw new GngError(`${context}: ${message}`, res.status, code, res.raw);
};

const msdkJson = async (path, payload, context) => {
	const res = await request(`${MSDK_BASE}${path}`, {
		body: payload,
		json: true,
		headers: { 'user-agent': MSDK_UA, accept: 'application/json' }
	});
	let data;
	try {
		data = JSON.parse(res.text);
	} catch {
		throw new GngError(`${context}: invalid JSON response`, res.status, null, res.raw);
	}
	if (data.code !== 0 || !data.data) {
		throw new GngError(`${context}: ${data.error || data.message || `code ${data.code}`}`, res.status, data.code ?? null, data);
	}
	return data.data;
};

const deviceParams = overrides => {
	const device = {
		deviceId: crypto.randomBytes(8).toString('hex'),
		brand: 'Google',
		model: 'Pixel 7',
		product: 'panther',
		manufacturer: 'Google',
		device: 'panther',
		board: 'panther',
		hardware: 'qcom',
		cpu: 'arm64-v8a',
		cpuFrequency: '',
		network: 'wifi',
		telecomOperator: '',
		glRenderer: 'Adreno (TM) 740',
		glVersion: 'OpenGL ES 3.2',
		memory: 8 * 1024 * 1024 * 1024,
		dpi: '420',
		screenWidth: 1080,
		screenHeight: 2400,
		language: 'en-US',
		androidVersion: '13',
		androidApiLevel: '33',
		systemPlatform: 'android',
		systemSoftware: '13',
		osVersion: '13',
		cpuArchitecture: 2,
		...overrides
	};
	return pb([
		pbString(1, 'com.dois.greedgame'),
		pbString(2, 'Gold and Glory'),
		pbString(3, device.deviceId),
		pbString(4, device.telecomOperator),
		pbString(5, device.network),
		pbString(6, device.brand),
		pbString(7, device.model),
		pbString(8, device.product),
		pbString(9, device.manufacturer),
		pbString(10, device.device),
		pbString(11, device.model),
		pbString(12, device.board),
		pbString(13, device.cpu),
		pbString(14, device.cpuFrequency),
		pbString(15, device.hardware),
		pbString(16, device.systemSoftware),
		pbString(17, device.systemPlatform),
		pbString(18, device.androidVersion),
		pbString(19, device.androidApiLevel),
		pbString(20, device.glRenderer),
		pbString(21, device.glVersion),
		pbVarint(22, device.memory),
		pbString(23, device.dpi),
		pbVarint(24, device.screenHeight),
		pbVarint(25, device.screenWidth),
		pbString(26, device.language),
		pbVarint(27, 2),
		pbString(31, device.osVersion)
	]);
};

const authHeaders = regionIp => ({
	'content-type': 'application/octet-stream',
	accept: 'application/octet-stream',
	'x-ga': AES_HEADER,
	'x-forwarded-for': regionIp
});

const gameHeaders = (session, regionIp) => ({
	...authHeaders(regionIp),
	authorization: `Bearer ${session.token}`
});

const authCall = async (command, payload, regionIp) => {
	const res = await request(`${LOGIN_BASE}/${command}`, { body: aesEncrypt(payload), headers: authHeaders(regionIp) });
	if (res.status !== 200) throwHttp(res, command);
	return res;
};

const gameCall = async (session, command, payload) => {
	const res = await request(`${session.serverUrl}/${command}`, {
		body: aesEncrypt(payload),
		headers: gameHeaders(session, session.regionIp)
	});
	if (res.status !== 200) throwHttp(res, command);
	return res;
};

export const createGuest = async ({ password } = {}) => {
	const secret = password || crypto.randomBytes(16).toString('hex');
	const registered = await msdkJson('/api/v2/oauth/guest:register', {
		app_id: Number(APP_ID),
		password: secret,
		client_type: CLIENT_TYPE,
		source: CLIENT_TYPE,
		redirect_uri: REDIRECT_URI
	}, 'guest register');
	const token = await msdkJson('/api/v2/oauth/guest/token:grant', {
		uid: registered.uid,
		password: secret,
		client_id: APP_ID,
		client_secret: '',
		client_type: CLIENT_TYPE,
		redirect_uri: REDIRECT_URI,
		response_type: 'token',
		source: CLIENT_TYPE
	}, 'guest token');
	return {
		uid: token.uid,
		openId: token.open_id,
		accessToken: token.access_token,
		refreshToken: token.refresh_token,
		password: secret,
		expiresAt: token.expiry_time,
		guest: true
	};
};

const authRegister = async (creds, regionIp, device) => {
	const res = await request(`${LOGIN_BASE}/AuthRegister`, {
		body: aesEncrypt(pb([
			pbString(1, creds.accessToken),
			pbString(2, creds.openId),
			pbVarint(3, 4),
			pbString(4, CLIENT_VERSION),
			pbMessage(5, device)
		])),
		headers: authHeaders(regionIp)
	});
	if (res.status === 200) return decodeBySchema(res.raw, 'loginData');
	if (res.text.includes('BR_ACCOUNT_EXIST')) return null;
	throwHttp(res, 'AuthRegister');
};

const authLogin = async (creds, regionIp, device) => {
	const res = await authCall('AuthLogin', pb([
		pbString(1, creds.openId),
		pbVarint(2, 4),
		pbString(3, creds.accessToken),
		pbVarint(4, 0),
		pbString(7, CLIENT_VERSION),
		pbMessage(8, device)
	]), regionIp);
	const data = decodeBySchema(res.raw, 'authLogin');
	if (!data.token) throw new GngError('AuthLogin: missing token', res.status, null, res.raw);
	if (!data.serverUrl) throw new GngError('AuthLogin: missing server url', res.status, null, res.raw);
	return data;
};

export const getLoginData = async session => {
	const res = await gameCall(session, 'GetLoginData', pb([pbMessage(1, session.device)]));
	return decodeBySchema(res.raw, 'loginData');
};

export const refresh = async session => {
	const auth = await authLogin(session.guest, session.regionIp, session.device);
	session.token = auth.token;
	session.tokenTtl = auth.tokenTtl ?? null;
	session.serverUrl = auth.serverUrl;
	return session;
};

export const login = async ({ creds, regionIp = DEFAULT_REGION_IP, device: deviceOverrides } = {}) => {
	const guest = creds || await createGuest();
	const device = deviceParams(deviceOverrides);
	await authRegister(guest, regionIp, device);
	const auth = await authLogin(guest, regionIp, device);
	const session = {
		accountId: auth.accountId,
		lockRegion: auth.lockRegion ?? null,
		ipRegion: auth.ipRegion ?? null,
		serverUrl: auth.serverUrl,
		token: auth.token,
		tokenTtl: auth.tokenTtl ?? null,
		regionIp,
		guest,
		device,
		createdAt: Math.floor(Date.now() / 1000)
	};
	session.data = await getLoginData(session);
	session.nickname = session.data.nickname ?? null;
	session.level = session.data.level ?? null;
	session.exp = session.data.exp ?? null;
	session.gems = session.data.gems ?? null;
	session.avatar = session.data.avatar ?? null;
	session.chatAddress = session.data.chatAddress ?? null;
	session.eventGateway = session.data.eventGateway ?? null;
	return session;
};

export const search = async (session, nickname) => {
	if (!nickname) throw new GngError('search: nickname is required');
	const res = await gameCall(session, 'SearchAccountInfo', pb([pbString(2, nickname)]));
	const data = decodeBySchema(res.raw, 'searchResult');
	if (!data.account) throw new GngError('search: no account found', res.status, 'BR_ACCOUNT_NOT_FOUND', res.raw);
	return data.account;
};

export const stalk = async (session, accountId) => {
	if (!accountId) throw new GngError('stalk: accountId is required');
	const res = await gameCall(session, 'GetPersonalShowByAccountID', pb([pbVarint(1, accountId)]));
	const data = decodeBySchema(res.raw, 'personal');
	if (!data.account) throw new GngError('stalk: no account found', res.status, 'BR_ACCOUNT_NOT_FOUND', res.raw);
	return data;
};

export const find = async (session, nickname) => {
	const account = await search(session, nickname);
	const profile = await stalk(session, account.accountId);
	return { account, profile };
};

export const logout = session => {
	session.token = null;
	return true;
};

export default {
	createGuest,
	login,
	getLoginData,
	search,
	stalk,
	find,
	refresh,
	logout,
	GngError
};
