const W = 1920,
	ink = "#120e0b",
	paper = "#fff1cf",
	blue = "#014bb0",
	red = "#e73709",
	pink = "#fb86ad",
	gold = "#ffca07";
const tau = 2 * Math.PI,
	clamp = (x) => Math.max(0, Math.min(1, x)),
	lerp = (a, b, t) => a + (b - a) * t;
const step = (a, b, t) => clamp((t - a) / (b - a)),
	ease = (x) => x * x * (3 - 2 * x),
	S = (a, b, t) => ease(step(a, b, t));
const out = (x) => 1 - (1 - x) ** 3,
	osc = (t, a, k = 14) =>
		t < a ? 0 : Math.exp(-k * (t - a)) * Math.sin(38 * (t - a));
const canvas = document.querySelector("canvas"),
	g = canvas.getContext("2d", { alpha: false });
let H,
	scale,
	art = {},
	plates = {},
	grain;
function layer(w, h) {
	const c = document.createElement("canvas");
	c.width = w;
	c.height = h;
	return c;
}
function rect(x, y, w, h, c) {
	g.fillStyle = c;
	g.fillRect(x, y, w, h);
}
function dot(x, y, r, c) {
	if (r <= 0) return;
	g.beginPath();
	g.arc(x, y, r, 0, tau);
	g.fillStyle = c;
	g.fill();
}
function ring(x, y, r, c, w) {
	if (r <= 0) return;
	g.beginPath();
	g.arc(x, y, r, 0, tau);
	g.strokeStyle = c;
	g.lineWidth = w;
	g.stroke();
}
function path(p, c) {
	g.fillStyle = c;
	g.fill(new Path2D(p));
}
function clipBox(x, y, w, h) {
	g.beginPath();
	g.rect(x, y, w, h);
	g.clip();
}
function star(x, y, r, c, angle = 0, n = 4, short = 0.23) {
	if (r < 0.1) return;
	g.save();
	g.translate(x, y);
	g.rotate(angle);
	g.beginPath();
	for (let i = 0; i < 2 * n; i++) {
		const a = (tau * i) / (2 * n),
			d = (i % 2 ? short : 1) * r;
		g.lineTo(d * Math.cos(a), d * Math.sin(a));
	}
	g.closePath();
	g.fillStyle = c;
	g.fill();
	g.restore();
}
function glint(x, y, r, angle) {
	star(x, y, r * 1.28, ink, angle, 4, 0.17);
	star(x, y, r * 1.24, gold, angle, 4, 0.12);
	star(x, y, r, paper, angle, 4, 0.19);
	dot(x, y, r * 0.2, "#fff");
}
function rays(x, y, start, end, t, dist, color, n, phase = 0) {
	const q = step(start, end, t);
	if (q <= 0 || q >= 1) return;
	g.save();
	g.translate(x, y);
	for (let i = 0; i < n; i++) {
		const a = phase + (i * tau) / n + 0.035 * Math.sin(i * 10),
			d = dist * (0.74 + 0.28 * Math.sin(i * 37)),
			w = d * 0.042 * Math.sin(Math.PI * q);
		const b = d * (0.13 + 0.91 * q * q),
			e = d * (0.17 + 0.91 * out(q));
		g.save();
		g.rotate(a);
		path(
			"M" + b + " " + -w + " L" + e + " 0 L" + b + " " + w + " Z",
			i % 3 ? color : paper,
		);
		g.restore();
	}
	g.restore();
}
function target(x, y, size, c) {
	if (size < 1) return;
	g.save();
	g.translate(x, y);
	ring(0, 0, size * 0.62, c, 3);
	rect(-size, -1.5, size * 2, 3, c);
	rect(-1.5, -size, 3, size * 2, c);
	g.restore();
}
window.load = async (width, height) => {
	canvas.width = width;
	canvas.height = height;
	scale = width / W;
	H = height / scale;
	await Promise.all(
		[
			"eye",
			"enter",
			"tablet",
			"desk",
			"printworks",
			"release-globe",
			"umpire-wordmark",
			"logo-black",
		].map(async (name) => {
			const img = new Image();
			img.src = name + ".png";
			await img.decode();
			art[name] = img;
		}),
	);
	const word = art["umpire-wordmark"];
	for (const c of [ink, paper, blue, red, gold]) {
		const m = layer(2065, 645),
			k = m.getContext("2d");
		k.drawImage(word, -21, -22);
		k.globalCompositeOperation = "source-in";
		k.fillStyle = c;
		k.fillRect(0, 0, m.width, m.height);
		plates[c] = m;
	}
	let tex = layer(512, 512),
		ctx = tex.getContext("2d"),
		m = ctx.createImageData(512, 512),
		seed = 739;
	for (let k = 0; k < m.data.length; k += 4) {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		const v = seed >>> 24;
		m.data[k] = m.data[k + 1] = m.data[k + 2] = v > 127 ? 255 : 0;
		m.data[k + 3] = Math.floor((v % 128) / 5);
	}
	ctx.putImageData(m, 0, 0);
	grain = g.createPattern(tex, "repeat");
};
function texture(x, y, w, h, strength) {
	g.save();
	g.globalAlpha = strength;
	rect(x, y, w, h, grain);
	g.restore();
}
function cover(name, x, y, w, h, zoom, u, v) {
	const im = art[name],
		s = Math.max(w / im.width, h / im.height) * zoom;
	const left = x - (im.width * s - w) * u,
		top = y - (im.height * s - h) * v;
	g.translate(left, top);
	g.scale(s, s);
	g.drawImage(im, 0, 0);
}
function edge(x, y, length, angle, q, color) {
	if (q <= 0 || q >= 1) return;
	const k = 4 * q * (1 - q);
	g.save();
	g.translate(x, y);
	g.rotate(angle);
	rect(-52 * k, 0, 52 * k, length, ink);
	rect(-48 * k, 0, 38 * k, length, color);
	rect(-7 * k, 0, 6 * k, length, paper);
	for (let j = 0; j < 4; j++)
		for (let i = 0; i < length / 15; i++)
			dot(-(59 + 13 * j) * k, i * 15 + 7 * (j % 2), k * (5.6 - j), color);
	g.restore();
}
function eye(t) {
	const q = S(0.06, 0.41, t),
		r = step(0.16, 0.56, t),
		spark = 80 * Math.sin(Math.PI * r) ** 2;
	glint(364, 256, spark, 0.55 * q);
	glint(
		383,
		281,
		23 * Math.sin(Math.PI * step(0.29, 0.5, t)) ** 2,
		0.3 - t * 2,
	);
	if (t < 0.51) {
		g.save();
		g.clip(new Path2D("M318 276L382 288L381 338L322 328Z"));
		g.translate(299 + 120 * q, 268);
		g.rotate(0.26);
		rect(-12, 0, 15, 80, "#fff");
		rect(9, 0, 4, 80, gold);
		g.restore();
	}
}
function key(t) {
	const hit = osc(t, 0.85),
		z = 1 - S(0.726, 0.85, t),
		lift = 25 * z - 14 * hit;
	if (Math.abs(lift) > 0.02) {
		const shape = new Path2D(
			"M120 461L173 294Q181 250 210 241L348 202Q369 116 514 -60H820V530H610L567 490L531 493L148 437Z",
		);
		g.save();
		g.clip(shape);
		g.drawImage(art.enter, 0, -lift);
		g.restore();
	}
	rays(420, 215, 0.835, 1.22, t, 260, gold, 19, 0.4);
	glint(346, 221, 42 * Math.sin(Math.PI * step(0.82, 1.14, t)) ** 2, t * 3);
	glint(572, 353, 25 * Math.sin(Math.PI * step(1.01, 1.38, t)) ** 2, t * 2);
}
function proof(t) {
	const q = step(1.04, 1.65, t);
	if (q <= 0 || q >= 1) return;
	g.save();
	const p = new Path2D("M238 282 Q309 223 431 216 Q506 209 580 246");
	g.setLineDash([365, 440]);
	g.lineDashOffset = 365 - 740 * q;
	g.lineWidth = 7;
	g.strokeStyle = paper;
	g.stroke(p);
	g.restore();
	const r = Math.sin(Math.PI * step(1.24, 1.64, t));
	ring(622, 242, 22 + 47 * q, red, 4 * r + 0.01);
	glint(610, 252, 31 * r, 0.1 + q);
}
function desk(t) {
	const q = step(1.37, 2.14, t);
	if (!q || q === 1) return;
	glint(616, 175, 46 * Math.sin(Math.PI * q) ** 2, 0.5 * q);
	glint(
		681,
		119,
		30 * Math.sin(Math.PI * step(0.36, 1, q)) ** 2,
		0.3 - 0.45 * q,
	);
	g.save();
	g.globalAlpha = 0.6 * Math.sin(q * Math.PI);
	g.lineWidth = 3;
	g.strokeStyle = paper;
	for (let i = 0; i < 2; i++) {
		const u = 259 + i * 12;
		g.beginPath();
		g.moveTo(u, 227);
		g.bezierCurveTo(
			u + 14,
			212,
			u - 22,
			202,
			u + Math.sin(8 * q) * 8,
			220 - 55 * q,
		);
		g.stroke();
	}
	g.restore();
}
function comic(t) {
	const a = S(0.35, 0.675, t),
		b = S(0.898, 1.195, t),
		c = S(1.3, 1.618, t);
	const split = W * (1 - 0.5 * a),
		left = H * (1 - 0.5 * b),
		right = H * (1 - 0.5 * c);
	const slow = 1 - S(0.08, 2.71, t);
	function panel(name, x, y, w, h, z, u, v, decor) {
		if (w < 0.01 || h < 0.01) return;
		g.save();
		clipBox(x, y, w + 0.4, h + 0.4);
		cover(name, x, y, w, h, z, u, v);
		decor(t);
		g.restore();
	}
	const eyeZoom = 1.02 + 0.13 * slow + 0.37 * (1 - out(step(0, 0.41, t)));
	panel(
		"eye",
		0,
		0,
		split,
		left,
		eyeZoom,
		0.48 + 0.055 * slow,
		0.54 + 0.46 * b,
		eye,
	);
	if (a > 0) {
		g.save();
		clipBox(split, 0, W - split, H);
		panel(
			"enter",
			split,
			0,
			W / 2,
			right,
			1 + 0.11 * slow + 0.036 * osc(t, 0.85),
			0.67,
			0.515 + 0.08 * c,
			key,
		);
		g.restore();
	}
	if (b > 0)
		panel("tablet", 0, left, W / 2, H / 2, 1.2 + 0.034 * slow, 0.27, 0, proof);
	if (c > 0)
		panel(
			"desk",
			W / 2,
			right,
			W / 2,
			H / 2,
			1.056 + 0.114 * slow,
			0.38,
			0,
			desk,
		);
	edge(split, 0, H, 0, a, gold);
	edge(W / 2, left, W / 2, Math.PI / 2, b, pink);
	edge(W, right, W / 2, Math.PI / 2, c, blue);
	if (t < 0.22) {
		const z = out(step(-0.028, 0.187, t)),
			r = lerp(64, W * 0.77, z);
		g.save();
		g.beginPath();
		g.rect(-10, -10, W + 20, H + 20);
		g.arc(0.48 * W, 0.48 * H, r, 0, tau);
		g.fillStyle = ink;
		g.fill("evenodd");
		g.restore();
		ring(0.48 * W, 0.48 * H, r, gold, 18 * (1 - z));
		ring(0.48 * W, 0.48 * H, r + 30, red, 7 * (1 - z));
	}
}

const slugs = [
	[0, 0, 414, 645],
	[414, 0, 540, 645],
	[954, 0, 368, 645],
	[1322, 148, 148, 497],
	[1470, 0, 595, 645],
	[1315, 0, 155, 148],
];
function mark(t) {
	if (t < 1.646) return;
	const bounce = osc(t, 2.725, 15);
	g.save();
	g.translate(W * 0.5, H * 0.496);
	const unit = ((W * 0.744) / 2065) * (1 - 0.025 * bounce);
	g.scale(unit, unit);
	g.translate(-1032.5, -322.5);
	const hits = [1.85, 1.975, 2.1, 2.225, 2.35, 2.725];
	for (let i = 0; i < 6; i++) {
		const [x, y, w, h] = slugs[i],
			d = t - hits[i],
			p = step(i === 5 ? -0.345 : -0.193, 0, d);
		if (!p) continue;
		const q = 1 - out(p),
			j = osc(d, 0, 16),
			z = 1 + 0.64 * q - 0.067 * j;
		g.save();
		g.translate(
			x + w / 2 - q * 77,
			y + h / 2 - q * (i === 5 ? 655 : 100) + 9 * j,
		);
		g.scale(z, z);
		g.rotate(q * (i % 2 ? 0.13 : -0.13));
		g.globalAlpha = S(0, 0.39, p);
		function press(color, dx, dy) {
			g.drawImage(plates[color], x, y, w, h, -w / 2 + dx, -h / 2 + dy, w, h);
		}
		const slide = 1 - S(-0.07, 0.113, d),
			offset = 19 + q * 30;
		press(blue, -slide * 37, offset + slide * 8);
		press(red, 7 + slide * 40, offset + 3);
		for (let k = 0; k < 6; k++)
			press(ink, offset * (1 - k / 6) * 0.57, offset * (1 - k / 6));
		press(ink, -3, -1);
		press(ink, 4, -3);
		press(i === 5 && d < 0 ? gold : p < 0.47 ? red : paper, 0, 0);
		g.restore();
	}
	rays(1392, 72, 2.716, 3.04, t, 258, gold, 13, 0.125);
	glint(
		1443,
		24,
		49 * Math.sin(Math.PI * step(2.71, 3.1, t)) ** 2,
		0.22 + t * 2,
	);
	g.restore();
}
function intro(t) {
	comic(t);
	const dark = S(1.64, 2.33, t);
	if (dark > 0) {
		g.save();
		g.globalAlpha = 0.052 * dark;
		rect(0, 0, W, H, ink);
		g.restore();
	}
	mark(t);
	texture(0, 0, W, H, 0.22);
}
function pressFloor(t) {
	const z = 1.008 + 0.196 * step(0, 1.12, t) ** 1.56;
	g.save();
	cover("printworks", 0, 0, W, H, z, 0.709, 0.36);
	const x = 1187,
		y = 325;
	for (let n = 0; n < 12; n++) {
		let ex = 240 + ((n * 179) % 1700),
			ey = 940;
		if (n % 3 === 0) {
			ey = 0;
			ex = 384 + n * 124;
		}
		const v = (t * 1.25 + 0.182 * n) % 1.0,
			d = 0.07 + 1.12 * v * v,
			e = d + 0.018 + 0.2 * d * d;
		const a = lerp(x, ex, d),
			b = lerp(y, ey, d),
			f = lerp(x, ex, e),
			m = lerp(y, ey, e);
		const r = 0.8 + 3 * d;
		path(
			"M" +
				(a - r) +
				" " +
				b +
				"L" +
				(a + r) +
				" " +
				b +
				"L" +
				f +
				" " +
				m +
				"Z",
			n % 2 ? paper : gold,
		);
	}
	glint(
		x,
		y,
		33 + 52 * Math.sin(Math.PI * step(0.015, 0.38, t)) ** 2,
		0.42 + t * 0.61,
	);
	const r = step(0.24, 0.62, t);
	rays(237, 478, 0.245, 0.624, t, 125, gold, 12, 0.3);
	glint(237, 478, 35 * Math.sin(Math.PI * r), 0.71);
	g.restore();
}
function world(t) {
	const q = out(step(0.58, 1.95, t));
	g.save();
	cover("release-globe", 0, 0, W, H, 1.148 - 0.142 * q, 0.71, 0.46);
	const routes = [
		[
			909, 239, 960, 209, 995, 215, 1034, 236, 1089, 174, 1199, 151, 1283, 203,
			1333, 205, 1357, 181, 1389, 173,
		],
		[
			979, 374, 994, 337, 1112, 281, 1173, 277, 1286, 226, 1377, 238, 1446, 238,
			1499, 234, 1523, 225, 1557, 249,
		],
		[
			1079, 538, 1120, 478, 1192, 421, 1285, 395, 1376, 370, 1424, 361, 1464,
			323,
		],
	];
	routes.forEach((v, i) => {
		const a = step(0.715 + i * 0.163, 1.29 + i * 0.192, t);
		if (a === 0) return;
		const parts = (v.length - 2) / 6,
			j = Math.min(parts - 1, Math.floor(a * parts)),
			s = a * parts - j;
		function axis(idx) {
			const k = j * 6 + idx,
				b = 1 - s;
			return (
				b ** 3 * v[k] +
				3 * b * b * s * v[k + 2] +
				3 * b * s * s * v[k + 4] +
				s ** 3 * v[k + 6]
			);
		}
		const x = axis(0),
			y = axis(1),
			r = 1 - S(0.92, 1, a);
		dot(x, y, 11 * r, ink);
		dot(x, y, 8 * r, gold);
		glint(x, y, 33 * r, t * 5);
		const end = step(0.8, 1, a);
		ring(
			v.at(-2),
			v.at(-1),
			end < 1 ? 17 + end * 22 : 0,
			paper,
			4 * (1 - end) + 0.01,
		);
	});
	g.restore();
}
function paperTurn(t) {
	const q = S(0.516, 0.917, t),
		x = lerp(-490, W + 210, q),
		slope = 370;
	if (q < 1) pressFloor(t);
	if (q === 0) return;
	g.save();
	g.beginPath();
	g.moveTo(-2, 0);
	g.lineTo(x, 0);
	g.lineTo(x + slope, H);
	g.lineTo(-2, H);
	g.closePath();
	g.clip();
	world(t);
	g.restore();
	g.save();
	g.transform(1, 0, slope / H, 1, x, 0);
	rect(-5, 0, 28, H, ink);
	rect(20, 0, 76, H, pink);
	rect(95, 0, 15, H, ink);
	rect(110, 0, 20, H, paper);
	rect(130, 0, 9, H, ink);
	for (let j = 0; j < 4; j++)
		for (let y = -10; y < H + 19; y += 16)
			dot(28 + j * 16, y + (j % 2) * 8, 1 + j, red);
	g.restore();
}
function pop(t, start) {
	const d = t - start;
	return out(step(-0.21, 0, d)) + 0.069 * osc(d, 0, 14);
}
function signoff(t) {
	const q = step(1.293, 1.895, t),
		u = ease(q),
		cx = lerp(0.767, 0.5, u) * W,
		cy = lerp(0.416, 0.5, u) * H;
	if (!q) return;
	const radius = 20 + Math.hypot(W / 2, H / 2) * u + 80 * u;
	if (u < 1) {
		dot(cx, cy, radius + 67 * u, ink);
		dot(cx, cy, radius + 56 * u, red);
		dot(cx, cy, radius + 26 * u, ink);
	}
	dot(cx, cy, radius, gold);
	g.save();
	g.beginPath();
	g.arc(cx, cy, radius, 0, tau);
	g.clip();
	const sweep = out(step(1.55, 2.42, t));
	for (let i = 0; i < 2; i++) {
		g.save();
		if (i) {
			g.translate(W, H);
			g.rotate(Math.PI);
		}
		g.fillStyle = "#ed8209";
		g.globalAlpha = 0.49;
		g.beginPath();
		for (let b = 0; b < 34; b++)
			for (let a = 0; a < 39; a++) {
				const m = 1 - (a * 1.04 + b * 1.28) / (34 * sweep + 0.001);
				if (m <= 0) continue;
				const x = a * 18 + (b % 2) * 9,
					y = b * 16,
					r = m * 7;
				g.moveTo(x + r, y);
				g.arc(x, y, r, 0, tau);
			}
		g.fill();
		g.restore();
	}
	const reg = S(1.75, 2.1, t);
	for (const x of [70, W - 70])
		for (const y of [70, H - 70]) target(x, y, 24 * reg, ink);
	texture(0, 0, W, H, 0.56);
	const arrival = pop(t, 1.865),
		b = osc(t, 2.1);
	if (arrival > 0) {
		const z = arrival * (1 - 0.018 * b);
		g.save();
		g.translate(425, H * 0.5);
		g.scale(z, z);
		g.rotate(-0.128 * (1 - arrival));
		g.drawImage(art["logo-black"], -267, -267, 534, 534);
		glint(-92, 34, 41 * Math.sin(Math.PI * step(2.03, 2.42, t)) ** 2, 0.5 + t);
		glint(53, 34, 34 * Math.sin(Math.PI * step(2.155, 2.54, t)) ** 2, 0.6 + t);
		g.restore();
	}
	const slide = S(1.755, 2.098, t);
	if (slide > 0) {
		g.save();
		const w = 1064,
			h = (w * 645) / 2065;
		const xxx = 670,
			yy = H * 0.5 - h * 0.476;
		const regShift = 1 - S(2.035, 2.198, t);
		g.translate(xxx + w * 0.5, yy + h * 0.5);
		g.scale(1 - 0.022 * b, 1 - 0.022 * b);
		g.translate(-w * 0.5, -h * 0.5);
		for (const [c, delay, shift] of [
			[red, 0, 26],
			[paper, 0.045, 12],
			[ink, 0.085, 0],
		]) {
			const f = S(1.753 + delay, 2.011 + delay, t);
			if (f === 0) continue;
			g.save();
			const end = (w + 135) * f;
			g.beginPath();
			g.moveTo(-10, -50);
			g.lineTo(end, -50);
			g.lineTo(end - 120, h + 40);
			g.lineTo(-10, h + 40);
			g.closePath();
			g.clip();
			g.drawImage(plates[c], shift * regShift, shift * 0.5 * regShift, w, h);
			g.restore();
		}
		g.restore();
	}
	g.restore();
}
window.draw = (which, t) => {
	g.setTransform(scale, 0, 0, scale, 0, 0);
	g.globalAlpha = 1;
	rect(0, 0, W, H, ink);
	if (which === "intro") intro(t);
	else {
		if (t < 1.9) paperTurn(t);
		signoff(t);
	}
};
