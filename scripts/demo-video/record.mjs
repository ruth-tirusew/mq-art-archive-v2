#!/usr/bin/env node
// Records the Artiv training video by driving the real apps in a browser (Playwright), with chapter
// cards, narration captions, a visible cursor and highlights burned into the picture.
//
//   node scripts/demo-video/record.mjs                 # the full video
//   node scripts/demo-video/record.mjs --cut=artist    # artists only (skips the team's invite chapter)
//   node scripts/demo-video/record.mjs --cut=bd        # people who invite artists
//   node scripts/demo-video/record.mjs --list          # print the plan and runtime, record nothing
//   node scripts/demo-video/record.mjs --chapters=studio,page --shots   # just those, plus a debug picture per beat
//
// Output (scripts/demo-video/out/): demo-<cut>.webm, captions-<cut>.vtt (subtitles), narration-<cut>.md
// (the script with timestamps, for a voiceover), chapters-<cut>.json (chapter start times).
// See README.md for the environment variables and what is safe to run.

import { createRequire } from 'node:module';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chapters } from './chapters.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
// Playwright is already a dependency of the web app; reuse it instead of installing a second copy.
const { chromium } = createRequire(path.join(repoRoot, 'apps/web/package.json'))('@playwright/test');

// ---------- options ----------
const args = Object.fromEntries(
	process.argv.slice(2).map((a) => {
		const [k, v] = a.replace(/^--/, '').split('=');
		return [k, v ?? true];
	})
);
const cut = args.cut ?? 'full';
const only = args.chapters ? String(args.chapters).split(',') : null;
const speed = Number(args.speed ?? 1); // 2 = twice as fast, for a quick check
const outDir = path.resolve(args.out ?? path.join(here, 'out'));
const env = {
	web: (process.env.WEB_URL ?? 'http://localhost:8082').replace(/\/$/, ''),
	admin: (process.env.ADMIN_URL ?? 'http://localhost:5174').replace(/\/$/, ''),
	artistEmail: process.env.DEMO_ARTIST_EMAIL,
	artistPassword: process.env.DEMO_ARTIST_PASSWORD,
	handle: process.env.DEMO_ARTIST_HANDLE ?? 'gebrekristosdesta',
	adminEmail: process.env.DEMO_ADMIN_EMAIL,
	adminPassword: process.env.DEMO_ADMIN_PASSWORD
};
const have = {
	artist: Boolean(env.artistEmail && env.artistPassword),
	admin: Boolean(env.adminEmail && env.adminPassword)
};

// ---------- which chapters ----------
const wanted = chapters.filter((c) => {
	if (only) return only.includes(c.id);
	return cut === 'full' || c.audience.includes(cut);
});
const missing = (r) => r && !have[r];
const plan = wanted
	.map((c) => ({ ...c, skip: missing(c.requires) }))
	.map((c) => ({ ...c, steps: c.steps.filter((s) => !missing(s.requires)) }));

const words = (t) => (t ? t.trim().split(/\s+/).length : 0);
const readMs = (t) => (t ? Math.round((words(t) / 2.5) * 1000 + 600) : 0);
const beatMs = (s) => Math.max(s.hold ?? 0, readMs(s.say));
const CARD_MS = 2600;

if (args.list) {
	let total = 0;
	for (const c of plan) {
		const ms = c.skip ? 0 : CARD_MS + c.steps.reduce((n, s) => n + beatMs(s), 0);
		total += ms;
		console.log(`${c.skip ? '— skipped (needs the ' + c.requires + ' login)' : fmt(ms / 1000).padStart(6)}  ${c.id.padEnd(8)} ${c.title}`);
	}
	console.log(`\nabout ${fmt(total / 1000 / speed)} for the "${cut}" cut`);
	process.exit(0);
}

function fmt(sec) {
	const s = Math.round(sec);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
const vttTime = (sec) => {
	const ms = Math.round(sec * 1000);
	const p = (n, l = 2) => String(n).padStart(l, '0');
	return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
};

// ---------- what gets drawn on top of the page ----------
// Runs in every page (and again after every navigation). Everything it makes is ignored by the mouse.
function overlayScript() {
	const ensure = () => {
		let root = document.getElementById('__demo_root');
		if (root) return root;
		root = document.createElement('div');
		root.id = '__demo_root';
		root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;font-family:Inter,system-ui,sans-serif';
		root.innerHTML = `
			<style>
				@keyframes __ripple{from{transform:translate(-50%,-50%) scale(.2);opacity:.9}to{transform:translate(-50%,-50%) scale(1.6);opacity:0}}
				@keyframes __pulse{0%,100%{box-shadow:0 0 0 4px #c9774a,0 0 0 10px rgba(201,119,74,.25)}50%{box-shadow:0 0 0 4px #c9774a,0 0 0 16px rgba(201,119,74,.12)}}
				#__demo_cap{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);max-width:1040px;width:max-content;padding:14px 28px 16px;border-radius:14px;
					background:rgba(18,16,14,.9);border:1px solid rgba(255,255,255,.14);color:#fff;font-weight:600;font-size:26px;line-height:1.35;text-align:center;
					transition:opacity .25s;opacity:0;box-shadow:0 12px 40px rgba(0,0,0,.35)}
				#__demo_cap .chip{display:block;margin-bottom:6px;font:600 12px/1 ui-monospace,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:#e0a578}
				#__demo_cur{position:fixed;left:0;top:0;width:30px;height:30px;opacity:0;transition:transform .35s cubic-bezier(.22,1,.36,1),opacity .2s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))}
			</style>
			<div id="__demo_cap"></div>
			<svg id="__demo_cur" viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
		(document.documentElement || document.body).appendChild(root);
		return root;
	};
	window.__demo = {
		set(cap, chip) {
			ensure();
			const c = document.getElementById('__demo_cap');
			c.replaceChildren();
			if (cap && chip) {
				const label = document.createElement('span');
				label.className = 'chip';
				label.textContent = chip;
				c.appendChild(label);
			}
			if (cap) c.appendChild(document.createTextNode(cap));
			c.style.opacity = cap ? '1' : '0';
		},
		cursor(x, y, instant, hidden) {
			ensure();
			const el = document.getElementById('__demo_cur');
			if (instant) el.style.transition = 'none';
			el.style.opacity = hidden ? '0' : '1';
			el.style.transform = `translate(${x - 4}px,${y - 2}px)`;
			if (instant) requestAnimationFrame(() => (el.style.transition = ''));
		},
		click(x, y) {
			const r = document.createElement('div');
			r.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:46px;height:46px;border-radius:50%;border:3px solid #c9774a;animation:__ripple .6s ease-out forwards`;
			ensure().appendChild(r);
			setTimeout(() => r.remove(), 700);
		},
		ring(rect) {
			const r = document.createElement('div');
			r.style.cssText = `position:fixed;left:${rect.x - 6}px;top:${rect.y - 6}px;width:${rect.width + 12}px;height:${rect.height + 12}px;border-radius:10px;animation:__pulse 1s ease-in-out infinite`;
			ensure().appendChild(r);
			setTimeout(() => r.remove(), 2600);
		}
	};
}

const cardCss = `
	*{box-sizing:border-box;margin:0}
	body{height:100vh;display:flex;align-items:center;justify-content:center;background:#14110f;color:#f6efe4;font-family:Fraunces,'DejaVu Serif',Georgia,serif}
	.wrap{max-width:1000px;padding:0 60px}
	.eyebrow{font:600 15px ui-monospace,Menlo,monospace;letter-spacing:.3em;text-transform:uppercase;color:#c9774a;margin-bottom:26px}
	h1{font-weight:500;font-size:64px;line-height:1.08;letter-spacing:-.01em}
	p.sub{margin-top:22px;font:400 24px/1.4 Inter,system-ui,sans-serif;color:#cfc4b4}
	ul{list-style:none;padding:0;margin-top:34px}
	li{font:500 28px/1.35 Inter,system-ui,sans-serif;margin:0 0 18px;padding-left:34px;position:relative;opacity:0;transform:translateY(8px);animation:in .5s ease forwards}
	li::before{content:'';position:absolute;left:0;top:.5em;width:12px;height:12px;border-radius:50%;background:#c9774a}
	@keyframes in{to{opacity:1;transform:none}}
	.fade{animation:fade .6s ease both}@keyframes fade{from{opacity:0}to{opacity:1}}
	.foot{margin-top:28px;font:400 18px Inter,system-ui,sans-serif;color:#9d9284}
`;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const chapterCard = (c, n, total) =>
	`<style>${cardCss}</style><div class="wrap fade"><p class="eyebrow">Chapter ${n} of ${total}</p><h1>${esc(c.title)}</h1><p class="sub">${esc(c.subtitle ?? '')}</p></div>`;
const slideCard = (s, durMs) => {
	const step = s.items?.length ? Math.round((durMs * 0.7) / s.items.length) : 0;
	const items = (s.items ?? []).map((t, i) => `<li style="animation-delay:${400 + i * step}ms">${esc(t)}</li>`).join('');
	return `<style>${cardCss}</style><div class="wrap fade"><h1>${esc(s.heading)}</h1><ul>${items}</ul>${s.foot ? `<p class="foot">${esc(s.foot)}</p>` : ''}</div>`;
};

// ---------- driver ----------
// Each run records into its own temp folder, so two runs (say, a different cut in another terminal) never
// delete each other's video. Old folders from crashed runs are harmless; delete `out/` to clear them.
const tmpDir = path.join(outDir, `.tmp-${process.pid}`);
mkdirSync(tmpDir, { recursive: true });
const shotsDir = path.join(outDir, `debug-${only ? 'custom' : cut}`);
if (args.shots) mkdirSync(shotsDir, { recursive: true });

const browser = await chromium.launch({ headless: !args.headed });
const context = await browser.newContext({
	viewport: { width: 1280, height: 720 },
	locale: 'en-GB',
	recordVideo: { dir: tmpDir, size: { width: 1280, height: 720 } }
});
await context.addInitScript(overlayScript);
const page = await context.newPage();
const t0 = Date.now();
const now = () => (Date.now() - t0) / 1000;

const timeline = []; // { chapter, start, end, text }
const chapterStarts = [];
const warnings = [];
let caption = '';
let chip = '';
let cur = { x: 640, y: 360 };
let loggedAs = null;

const apply = async (onCard = false) => {
	await page.evaluate(([c, h]) => window.__demo?.set(c, h), [caption, chip]).catch(() => {});
	await page.evaluate(([x, y, hide]) => window.__demo?.cursor(x, y, true, hide), [cur.x, cur.y, onCard]).catch(() => {});
};
const sleep = (ms) => page.waitForTimeout(Math.max(0, Math.round(ms / speed)));

async function moveTo(x, y) {
	const steps = 22;
	const from = { ...cur };
	for (let i = 1; i <= steps; i++) {
		const ease = 1 - Math.pow(1 - i / steps, 3);
		const px = from.x + (x - from.x) * ease;
		const py = from.y + (y - from.y) * ease;
		await page.mouse.move(px, py);
		await page.evaluate(([a, b]) => window.__demo?.cursor(a, b, true), [px, py]).catch(() => {});
		await page.waitForTimeout(14);
	}
	cur = { x, y };
}

async function target(selector) {
	const loc = page.locator(selector).first();
	try {
		await loc.waitFor({ state: 'visible', timeout: 8000 });
		await loc.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
		await page.waitForTimeout(120);
		const box = await loc.boundingBox();
		if (!box) throw new Error('no box');
		return { loc, box, x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 120) };
	} catch {
		warnings.push(`not found: ${selector} (on ${page.url()})`);
		return null;
	}
}

async function login(kind) {
	if (loggedAs === kind) return;
	await context.clearCookies();
	const base = kind === 'admin' ? env.admin : env.web;
	const [email, password] = kind === 'admin' ? [env.adminEmail, env.adminPassword] : [env.artistEmail, env.artistPassword];
	await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded' });
	await page.locator('input[type="email"]').fill(email);
	await page.locator('input[type="password"]').fill(password);
	await Promise.all([
		page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => warnings.push(`login as ${kind} did not leave /login`)),
		page.locator('button[type="submit"]').first().click()
	]);
	loggedAs = kind;
	await apply();
}

const url = (app, p) => {
	const path_ = p.replace('{handle}', env.handle);
	return /^https?:/.test(path_) ? path_ : `${app === 'admin' ? env.admin : env.web}${path_}`;
};

async function act(app, [op, a, b]) {
	switch (op) {
		case 'goto':
			await page.goto(url(app, a), { waitUntil: 'domcontentloaded' });
			await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
			await apply();
			break;
		case 'wait':
			await sleep(a);
			break;
		case 'scroll': {
			const n = Math.ceil(Math.abs(a) / 60);
			for (let i = 0; i < n; i++) {
				await page.mouse.wheel(0, Math.sign(a) * 60);
				await page.waitForTimeout(18);
			}
			break;
		}
		case 'hover': {
			const t = await target(a);
			if (t) await moveTo(t.x, t.y);
			break;
		}
		case 'click': {
			const t = await target(a);
			if (!t) break;
			await moveTo(t.x, t.y);
			await page.evaluate(([x, y]) => window.__demo?.click(x, y), [t.x, t.y]);
			await page.waitForTimeout(160);
			await t.loc.click({ timeout: 4000 }).catch((e) => warnings.push(`click failed: ${a}: ${e.message.split('\n')[0]}`));
			break;
		}
		case 'type': {
			const t = await target(a);
			if (!t) break;
			await moveTo(t.x, t.y);
			await t.loc.click({ timeout: 4000 }).catch(() => {});
			await page.keyboard.type(b, { delay: 55 });
			break;
		}
		case 'append': {
			// For a rich-text box that already has content: type on a new line at the end, not mid-text.
			const t = await target(a);
			if (!t) break;
			await moveTo(t.x, t.y);
			await t.loc.click({ timeout: 4000 }).catch(() => {});
			// Put the cursor at the very end of the content (Ctrl+End does not do it in this editor).
			await t.loc.evaluate((el) => {
				el.focus();
				const range = document.createRange();
				range.selectNodeContents(el);
				range.collapse(false);
				const sel = getSelection();
				sel.removeAllRanges();
				sel.addRange(range);
			});
			await page.waitForTimeout(250); // the editor reads the cursor from the page a moment later
			await page.keyboard.press('Enter');
			await page.keyboard.type(b, { delay: 55 });
			break;
		}
		case 'highlight': {
			const t = await target(a);
			if (t) await page.evaluate((r) => window.__demo?.ring(r), t.box);
			break;
		}
		case 'press':
			await page.keyboard.press(a);
			break;
		default:
			warnings.push(`unknown action ${op}`);
	}
}

async function showCard(html) {
	await page.setContent(html, { waitUntil: 'domcontentloaded' });
	await apply(true);
}

// ---------- run ----------
const runnable = plan.filter((c) => !c.skip);
for (const c of plan.filter((c) => c.skip)) {
	console.log(`skipping "${c.id}": set the ${c.requires} demo login (see README)`);
}

let shot = 0;
for (const [i, c] of runnable.entries()) {
	chapterStarts.push({ id: c.id, title: c.title, start: now() });
	caption = '';
	chip = '';
	caption = '';
	await showCard(chapterCard(c, i + 1, runnable.length));
	await sleep(CARD_MS);
	chip = c.title;
	if (c.requires === 'artist' || c.requires === 'admin') {
		await login(c.requires);
	}

	for (const s of c.steps) {
		const started = now();
		const dur = beatMs(s) / speed;
		caption = s.say ?? '';
		if (s.slide) await showCard(slideCard(s.slide, beatMs(s)));
		else await apply();
		for (const a of s.do ?? []) {
			if (a[0] === 'login') await login(c.requires ?? 'artist');
			else await act(s.app ?? 'web', a);
		}
		const spent = (now() - started) * 1000;
		await page.waitForTimeout(Math.max(0, dur - spent));
		if (s.say) timeline.push({ chapter: c.title, start: started, end: now(), text: s.say });
		if (args.shots) await page.screenshot({ path: path.join(shotsDir, `${String(++shot).padStart(2, '0')}-${c.id}.png`) });
	}
}
caption = '';
await apply();
await sleep(600);

const video = page.video();
await context.close();
await browser.close();

// ---------- outputs ----------
mkdirSync(outDir, { recursive: true });
const name = only ? `custom` : cut;
const videoPath = path.join(outDir, `demo-${name}.webm`);
renameSync(await video.path(), videoPath);
rmSync(tmpDir, { recursive: true, force: true });

writeFileSync(
	path.join(outDir, `captions-${name}.vtt`),
	'WEBVTT\n\n' + timeline.map((t, i) => `${i + 1}\n${vttTime(t.start)} --> ${vttTime(t.end)}\n${t.text}\n`).join('\n')
);
let md = `# Artiv training video: narration (${name} cut)\n\nTimes are from the start of the recorded video.\n`;
let last = '';
for (const t of timeline) {
	if (t.chapter !== last) md += `\n## ${t.chapter}\n\n`;
	last = t.chapter;
	md += `**${fmt(t.start)}**  ${t.text}\n\n`;
}
writeFileSync(path.join(outDir, `narration-${name}.md`), md);
writeFileSync(path.join(outDir, `chapters-${name}.json`), JSON.stringify(chapterStarts.map((c) => ({ ...c, start: Math.round(c.start * 10) / 10 })), null, 2));

console.log(`\nvideo     ${path.relative(process.cwd(), videoPath)}  (${fmt(now())})`);
console.log(`subtitles ${path.relative(process.cwd(), path.join(outDir, `captions-${name}.vtt`))}`);
console.log(`script    ${path.relative(process.cwd(), path.join(outDir, `narration-${name}.md`))}`);
if (warnings.length) {
	console.log(`\n${warnings.length} thing(s) to look at:`);
	for (const w of [...new Set(warnings)]) console.log(`  - ${w}`);
}
