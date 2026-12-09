import { describe, expect, test } from 'vitest';
import {
	CROP_MAX_ZOOM,
	clampCropView,
	getCropRect,
	initialCropView,
	isCroppableType,
	panCropView,
	toPixelRect,
	zoomCropView
} from '#lib/utils/imageCrop';

const wide = { width: 800, height: 400 };
const tall = { width: 400, height: 1200 };

describe('getCropRect', () => {
	test('はじめは、枠の比で画像に収まる最も大きい範囲を中央から取る（object-fit: cover と同じ）', () => {
		expect(getCropRect(initialCropView(wide), wide, 1)).toEqual({
			x: 200,
			y: 0,
			width: 400,
			height: 400
		});
		expect(getCropRect(initialCropView(tall), tall, 3)).toEqual({
			x: 0,
			y: 600 - 400 / 3 / 2,
			width: 400,
			height: 400 / 3
		});
	});

	test('拡大すると、範囲は中心を保って 1 / 拡大率 になる', () => {
		const rect = getCropRect({ ...initialCropView(wide), zoom: 2 }, wide, 1);
		expect(rect).toEqual({ x: 300, y: 100, width: 200, height: 200 });
	});
});

describe('clampCropView', () => {
	test('範囲が画像からはみ出さないよう中心を寄せ、拡大率を 1〜上限に収める', () => {
		expect(clampCropView({ zoom: 0.5, centerX: -100, centerY: 9999 }, wide, 1)).toEqual({
			zoom: 1,
			centerX: 200,
			centerY: 200
		});
		expect(clampCropView({ zoom: 99, centerX: 400, centerY: 200 }, wide, 1).zoom).toBe(
			CROP_MAX_ZOOM
		);
	});
});

describe('panCropView', () => {
	test('画像を右へ動かすと、範囲は左へ動く。端で止まる', () => {
		const view = initialCropView(wide);
		// 枠の幅の 1/4 だけ右へ（範囲 400px の 1/4 = 100px）
		expect(getCropRect(panCropView(view, wide, 1, 0.25, 0), wide, 1).x).toBe(100);
		expect(getCropRect(panCropView(view, wide, 1, 5, 0), wide, 1).x).toBe(0);
		expect(getCropRect(panCropView(view, wide, 1, -5, 0), wide, 1).x).toBe(400);
	});

	test('拡大率 1 で画像と同じ比なら動かない', () => {
		const view = initialCropView(wide);
		expect(panCropView(view, wide, 2, 0.3, 0.3)).toEqual(view);
	});
});

describe('zoomCropView', () => {
	test('指定した点に写る画像の点を動かさずに拡大する', () => {
		const view = initialCropView(wide);
		// 枠の左上の点（画像の 200, 0）を保って 2 倍
		const rect = getCropRect(zoomCropView(view, wide, 1, 2, 0, 0), wide, 1);
		expect(rect).toEqual({ x: 200, y: 0, width: 200, height: 200 });
	});

	test('縮めて画像からはみ出すときは、中に寄せる', () => {
		const zoomed = zoomCropView(initialCropView(wide), wide, 1, 2, 1, 1);
		const rect = getCropRect(zoomCropView(zoomed, wide, 1, 1, 1, 1), wide, 1);
		expect(rect).toEqual({ x: 200, y: 0, width: 400, height: 400 });
	});
});

describe('toPixelRect', () => {
	test('範囲の端を元の画素の境目に合わせ、縮めも広げもしない', () => {
		expect(toPixelRect({ x: 200, y: 0, width: 400, height: 400 })).toEqual({
			x: 200,
			y: 0,
			width: 400,
			height: 400
		});
		expect(toPixelRect({ x: 0.6, y: 10.2, width: 99.4, height: 50.5 })).toEqual({
			x: 1,
			y: 10,
			width: 99,
			height: 51
		});
	});

	test('画像の右端・下端までの範囲は、丸めても画像からはみ出さない', () => {
		const rect = toPixelRect({ x: 0.6, y: 0.5, width: 99.4, height: 99.5 });
		expect(rect.x + rect.width).toBe(100);
		expect(rect.y + rect.height).toBe(100);
	});
});

describe('isCroppableType', () => {
	test('JPEG・PNG・WebP は切り抜き、GIF・SVG は切り抜かない', () => {
		expect(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].every(isCroppableType)).toBe(
			true
		);
		expect(isCroppableType('image/gif')).toBe(false);
		expect(isCroppableType('image/svg+xml')).toBe(false);
	});
});
