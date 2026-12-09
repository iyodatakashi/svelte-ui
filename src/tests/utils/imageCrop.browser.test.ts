import { afterEach, describe, expect, test, vi } from 'vitest';
import { CropTooLargeError, cropImageFile, type CropRect } from '#lib/utils/imageCrop';

// 圧縮しにくい（ノイズの）画像。品質を下げると大きさがはっきり変わる
const noisyImage = async (type: string, quality?: number, width = 800, height = 400) => {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d')!;
	const data = context.createImageData(width, height);
	let seed = 1;
	for (let i = 0; i < data.data.length; i++) {
		seed = (seed * 1103515245 + 12345) % 2147483648;
		data.data[i] = i % 4 === 3 ? 255 : seed % 256;
	}
	context.putImageData(data, 0, 0);
	const blob = await new Promise<Blob>((resolve) =>
		canvas.toBlob((b) => resolve(b!), type, quality)
	);
	return new File([blob], type === 'image/png' ? 'noise.png' : 'noise.jpg', { type });
};

const rect: CropRect = { x: 200, y: 0, width: 400, height: 400 };

const sizeOf = async (file: File) => {
	const bitmap = await createImageBitmap(file);
	return { width: bitmap.width, height: bitmap.height };
};

describe('cropImageFile と maxBytes', () => {
	test('上限を超えなければ、品質を変えない（上限なしと同じファイルになる）', async () => {
		const source = await noisyImage('image/jpeg', 0.92);
		const unlimited = await cropImageFile(source, rect);
		const limited = await cropImageFile(source, rect, unlimited.size);
		expect(limited.size).toBe(unlimited.size);
		expect(await sizeOf(limited)).toEqual({ width: 400, height: 400 });
	});

	test('JPEG が上限を超えたら、画素数はそのままで品質を下げて収める', async () => {
		const source = await noisyImage('image/jpeg', 0.92);
		const full = await cropImageFile(source, rect);
		const maxBytes = Math.floor(full.size * 0.8);
		const result = await cropImageFile(source, rect, maxBytes);
		expect(result.size).toBeLessThanOrEqual(maxBytes);
		expect(result.type).toBe('image/jpeg');
		expect(result.name).toBe('noise.jpg');
		expect(await sizeOf(result)).toEqual({ width: 400, height: 400 });
	});

	test('下限の品質でも収まらなければ、画素数は縮めず、CropTooLargeError を投げる', async () => {
		const source = await noisyImage('image/jpeg', 0.92);
		const full = await cropImageFile(source, rect);
		await expect(cropImageFile(source, rect, Math.floor(full.size * 0.2))).rejects.toBeInstanceOf(
			CropTooLargeError
		);
	});

	test('PNG は品質を下げられないので、上限以内ならそのまま、超えたら CropTooLargeError を投げる', async () => {
		const source = await noisyImage('image/png');
		const full = await cropImageFile(source, rect);
		const fits = await cropImageFile(source, rect, full.size);
		expect(fits.size).toBe(full.size);
		expect(fits.type).toBe('image/png');
		expect(await sizeOf(fits)).toEqual({ width: 400, height: 400 });
		await expect(cropImageFile(source, rect, full.size - 1)).rejects.toBeInstanceOf(
			CropTooLargeError
		);
	});

	test('切り抜いたファイルの画素数は、選んだ範囲の元の画素数そのまま（大きな画像でも縮めない）', async () => {
		const source = await noisyImage('image/png', undefined, 5000, 3600);
		const result = await cropImageFile(source, { x: 0, y: 0, width: 5000, height: 3600 });
		expect(await sizeOf(result)).toEqual({ width: 5000, height: 3600 });
	});
});

describe('cropImageFile でブラウザが書き出せないとき', () => {
	afterEach(() => vi.restoreAllMocks());

	test('書き出しが失敗・空なら、CropTooLargeError を投げる', async () => {
		const source = await noisyImage('image/jpeg', 0.92);
		vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) =>
			callback(null)
		);
		await expect(cropImageFile(source, rect)).rejects.toBeInstanceOf(CropTooLargeError);
		vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) =>
			callback(new Blob([], { type: 'image/jpeg' }))
		);
		await expect(cropImageFile(source, rect)).rejects.toBeInstanceOf(CropTooLargeError);
	});

	test('元の種類で書き出せない（別の種類になる）なら、種類を変えずに CropTooLargeError を投げる', async () => {
		const source = await noisyImage('image/jpeg', 0.92);
		vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) =>
			callback(new Blob(['x'], { type: 'image/png' }))
		);
		await expect(cropImageFile(source, rect)).rejects.toBeInstanceOf(CropTooLargeError);
	});
});
