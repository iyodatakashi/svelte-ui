import { test, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { tick } from 'svelte';
import ImageUploader from '#lib/sharedComponents/ImageUploader.svelte';
import ImageUploaderTile from '#lib/sharedComponents/ImageUploaderTile.svelte';
import { t } from '#lib/models/i18n/i18n';
import { cropImageFile } from '#lib/utils/imageCrop';
import type { ImageUploaderItem } from '#lib/models/uploader/uploader.types';

// 幅 200px ずつの 4 本の縦縞（赤・緑・青・黄）の 800 × 400 の画像。切り抜いた範囲を色で確かめる
const STRIPES = [
	[255, 0, 0],
	[0, 255, 0],
	[0, 0, 255],
	[255, 255, 0]
] as const;

const stripedImage = async (name = 'photo.png', type = 'image/png') => {
	const canvas = document.createElement('canvas');
	canvas.width = 800;
	canvas.height = 400;
	const context = canvas.getContext('2d')!;
	STRIPES.forEach(([r, g, b], index) => {
		context.fillStyle = `rgb(${r}, ${g}, ${b})`;
		context.fillRect(index * 200, 0, 200, 400);
	});
	const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), type));
	return new File([blob], name, { type });
};

const sampleImageUrl = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="teal"/></svg>'
)}`;

const selectFiles = (container: HTMLElement, files: File[]) => {
	const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
	const dataTransfer = new DataTransfer();
	files.forEach((file) => dataTransfer.items.add(file));
	input.files = dataTransfer.files;
	input.dispatchEvent(new Event('change', { bubbles: true }));
};

const cropArea = (container: HTMLElement) =>
	container.querySelector<HTMLElement>('.image-uploader-tile__crop-area');

const toolbar = (container: HTMLElement) =>
	container.querySelector<HTMLElement>('[data-testid="image-uploader-crop-toolbar"]')!;

/** 調整のタイルが出て、画像を読み込み、動かせるようになるまで待つ */
const waitForCropping = async (container: HTMLElement) => {
	await expect
		.poll(() => {
			const area = cropArea(container);
			return area !== null && !area.hasAttribute('aria-busy');
		})
		.toBe(true);
	await expect.poll(() => toolbar(container).matches(':popover-open')).toBe(true);
};

const buttonIn = (element: HTMLElement, name: string) =>
	Array.from(element.querySelectorAll('button')).find(
		(button) => button.textContent?.trim() === name || button.getAttribute('aria-label') === name
	)!;

/** 画像の大きさと、左右の端の近くの色 */
const inspect = async (file: File) => {
	const bitmap = await createImageBitmap(file);
	const canvas = document.createElement('canvas');
	canvas.width = bitmap.width;
	canvas.height = bitmap.height;
	const context = canvas.getContext('2d')!;
	context.drawImage(bitmap, 0, 0);
	const colorAt = (x: number) =>
		Array.from(context.getImageData(x, bitmap.height / 2, 1, 1).data.slice(0, 3));
	return {
		width: bitmap.width,
		height: bitmap.height,
		left: colorAt(2),
		right: colorAt(bitmap.width - 3)
	};
};

const expectColor = (actual: number[], expected: readonly number[]) => {
	actual.forEach((channel, index) => expect(Math.abs(channel - expected[index])).toBeLessThan(8));
};

test('croppable: 選んだ画像はタイルの中で調整に入り、適用するまで value も onchange も変わらない', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: sampleImageUrl,
		croppable: true,
		onchange
	});

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);

	expect(onchange).not.toHaveBeenCalled();
	// 調整中は、選ぶボタンと × を出さない
	expect(container.querySelector('.image-uploader-tile__button')).toBeNull();
	expect(container.querySelector('.image-uploader-tile__remove')).toBeNull();
	// キーボードですぐ動かせるよう、タイルにフォーカスがある
	expect(document.activeElement).toBe(cropArea(container));
	// 画像の上には印や文を重ねない。動かせることはカーソル（つかむ手）で示す
	const layers = Array.from(cropArea(container)!.children);
	expect(layers).toHaveLength(1);
	expect(layers[0]).toHaveClass('image-uploader-tile__image-clip');
	expect(getComputedStyle(cropArea(container)!).cursor).toBe('grab');
});

test('croppable: 適用すると、タイルに見えている範囲（はじめは中央）で切り抜き、元の画素・種類・名前のファイルを value と onchange に渡す', async () => {
	const onchange = vi.fn();
	let value: ImageUploaderItem | null = null;
	const { container } = await render(ImageUploader, {
		value: null,
		croppable: true,
		onchange: (next: ImageUploaderItem | null) => {
			value = next;
			onchange(next);
		}
	});

	selectFiles(container, [await stripedImage('photo.png')]);
	await waitForCropping(container);
	buttonIn(toolbar(container), t('imageUploader.cropApply')).click();

	await expect.poll(() => onchange.mock.calls.length).toBe(1);
	const file = value as unknown as File;
	expect(file).toBeInstanceOf(File);
	expect(file.name).toBe('photo.png');
	expect(file.type).toBe('image/png');
	// 120 × 120 のタイルの中身は正方形。800 × 400 から、中央の 400 × 400（緑と青）を取る
	const result = await inspect(file);
	expect(result.width).toBe(400);
	expect(result.height).toBe(400);
	expectColor(result.left, STRIPES[1]);
	expectColor(result.right, STRIPES[2]);
	// 調整を終えたら、選ぶタイルに戻る
	await expect.poll(() => container.querySelector('.image-uploader-tile__crop-area')).toBeNull();
	expect(container.querySelector('.image-uploader-tile--has-image img')).toBeTruthy();
});

test('croppable: キーボード: 矢印で画像を動かし、+ で拡大し、Enter で適用する', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, { value: null, croppable: true, onchange });

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);

	// 左へ動かし続けると、範囲は右端で止まる（青と黄）
	for (let i = 0; i < 30; i++) await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
	await userEvent.keyboard('{Enter}');

	await expect.poll(() => onchange.mock.calls.length).toBe(1);
	const moved = await inspect(onchange.mock.calls[0][0]);
	expect(moved.width).toBe(400);
	expectColor(moved.left, STRIPES[2]);
	expectColor(moved.right, STRIPES[3]);

	// 拡大すると、切り抜く範囲が小さくなる（中心は保つ）
	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);
	await userEvent.keyboard('++++');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onchange.mock.calls.length).toBe(2);
	const zoomed = await inspect(onchange.mock.calls[1][0]);
	// 範囲の端を画素の境目に合わせるので、幅は 400 / 1.1⁴ から 1 画素までずれる
	expect(Math.abs(zoomed.width - 400 / 1.1 ** 4)).toBeLessThanOrEqual(1);
	expect(zoomed.height).toBe(zoomed.width);
	expectColor(zoomed.left, STRIPES[1]);
	expectColor(zoomed.right, STRIPES[2]);
});

test('croppable: ドラッグで動かし、ホイールで拡大する', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, { value: null, croppable: true, onchange });

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);
	const area = cropArea(container)!;
	const rect = area.getBoundingClientRect();
	const at = (x: number) => ({
		pointerId: 1,
		pointerType: 'mouse',
		button: 0,
		bubbles: true,
		clientX: rect.left + x,
		clientY: rect.top + rect.height / 2
	});

	// 枠の幅だけ右へドラッグすると、範囲は左端で止まる（赤と緑）
	area.dispatchEvent(new PointerEvent('pointerdown', at(10)));
	area.dispatchEvent(new PointerEvent('pointermove', at(10 + rect.width / 2)));
	area.dispatchEvent(new PointerEvent('pointermove', at(10 + rect.width)));
	area.dispatchEvent(new PointerEvent('pointerup', at(10 + rect.width)));
	area.dispatchEvent(
		new WheelEvent('wheel', {
			deltaY: -100,
			bubbles: true,
			cancelable: true,
			clientX: rect.left,
			clientY: rect.top + rect.height / 2
		})
	);
	await tick();
	buttonIn(toolbar(container), t('imageUploader.cropApply')).click();

	await expect.poll(() => onchange.mock.calls.length).toBe(1);
	const result = await inspect(onchange.mock.calls[0][0]);
	// 左端を保って拡大したので、左端は赤のまま、幅は 400 より小さい
	expect(result.width).toBeLessThan(400);
	expectColor(result.left, STRIPES[0]);
});

test('croppable: 取り消しのボタンは無く、Escape では選ぶ前の画像のままで、同じファイルをもう一度選べる', async () => {
	const onchange = vi.fn();
	const upload = vi.fn(async () => 'https://example.com/saved.png');
	const { container } = await render(ImageUploader, {
		value: sampleImageUrl,
		croppable: true,
		onchange,
		upload
	});
	const file = await stripedImage();

	selectFiles(container, [file]);
	await waitForCropping(container);
	// バーにあるボタンは、縮小・拡大・適用だけ
	expect(
		Array.from(toolbar(container).querySelectorAll('button')).map(
			(button) => button.getAttribute('aria-label') ?? button.textContent?.trim()
		)
	).toEqual([t('imageUploader.zoomOut'), t('imageUploader.zoomIn'), t('imageUploader.cropApply')]);
	// バーにフォーカスがあっても、Escape でやめる
	buttonIn(toolbar(container), t('imageUploader.cropApply')).focus();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => cropArea(container)).toBeNull();
	expect(container.querySelector<HTMLImageElement>('.image-uploader-tile img')!.src).toBe(
		sampleImageUrl
	);
	// 選んだファイルを入力から外しているので、同じファイルを選び直せる
	expect(container.querySelector<HTMLInputElement>('input[type="file"]')!.value).toBe('');

	selectFiles(container, [file]);
	await waitForCropping(container);
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => cropArea(container)).toBeNull();
	expect(container.querySelector<HTMLImageElement>('.image-uploader-tile img')!.src).toBe(
		sampleImageUrl
	);
	expect(onchange).not.toHaveBeenCalled();
	expect(upload).not.toHaveBeenCalled();
	// フォーカスは選ぶボタンに戻る
	expect(document.activeElement).toBe(container.querySelector('.image-uploader-tile__button'));
});

test('croppable: upload は、適用したあと、切り抜いたファイルで呼ぶ', async () => {
	const upload = vi.fn(async (file: File) => URL.createObjectURL(file));
	const { container } = await render(ImageUploader, { value: null, croppable: true, upload });

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);
	expect(upload).not.toHaveBeenCalled();
	buttonIn(toolbar(container), t('imageUploader.cropApply')).click();

	await expect.poll(() => upload.mock.calls.length).toBe(1);
	const result = await inspect(upload.mock.calls[0][0]);
	expect(result.width).toBe(400);
	expect(result.height).toBe(400);
});

test('croppable: 受け付けないファイルは、調整に入る前に元のファイルで onError に渡す', async () => {
	const onError = vi.fn();
	const { container } = await render(ImageUploader, {
		value: null,
		croppable: true,
		maxFileSize: 10,
		onError
	});

	const big = await stripedImage('big.png');
	selectFiles(container, [new File(['x'], 'notes.txt', { type: 'text/plain' }), big]);
	await tick();

	expect(onError).toHaveBeenCalledTimes(2);
	expect(onError.mock.calls[0][0].reason).toBe('unsupported-type');
	expect(onError.mock.calls[1][0]).toMatchObject({ file: big, reason: 'too-large' });
	expect(cropArea(container)).toBeNull();
});

test('croppable: 複数では 1 枚ずつ、加わる位置で調整する。Escape でやめた画像だけを飛ばし、次へ進む', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl],
		multiple: true,
		croppable: true,
		onchange
	});

	selectFiles(container, [
		await stripedImage('a.png'),
		await stripedImage('b.png'),
		await stripedImage('c.png')
	]);
	await waitForCropping(container);

	// 調整のタイルは、いまの画像のうしろ、追加のタイルの前にある
	const tiles = Array.from(container.querySelectorAll('[data-testid="image-uploader-tile"]'));
	expect(tiles).toHaveLength(3);
	expect(tiles[1].querySelector('.image-uploader-tile__crop-area')).toBeTruthy();
	// 調整しているあいだも、追加のタイルは使える（列のうしろに加わる）
	expect(tiles[2].querySelector('button')!.getAttribute('aria-disabled')).toBeNull();

	buttonIn(toolbar(container), t('imageUploader.cropApply')).click();
	await expect.poll(() => onchange.mock.calls.length).toBe(1);
	expect(onchange.mock.calls[0][0]).toHaveLength(2);
	expect((onchange.mock.calls[0][0][1] as File).name).toBe('a.png');

	// 次の画像に進む
	await waitForCropping(container);
	expect(
		container.querySelector<HTMLImageElement>('.image-uploader-tile__crop-area img')!.alt
	).toBe('b.png');
	await userEvent.keyboard('{Escape}');
	await expect
		.poll(
			() => container.querySelector<HTMLImageElement>('.image-uploader-tile__crop-area img')?.alt
		)
		.toBe('c.png');
	expect(onchange).toHaveBeenCalledTimes(1);
	await waitForCropping(container);
	buttonIn(toolbar(container), t('imageUploader.cropApply')).click();
	await expect.poll(() => onchange.mock.calls.length).toBe(2);
	expect((onchange.mock.calls[1][0] as ImageUploaderItem[]).length).toBe(3);
	expect(((onchange.mock.calls[1][0] as ImageUploaderItem[])[2] as File).name).toBe('c.png');
	await expect.poll(() => cropArea(container)).toBeNull();
});

test('croppable: GIF と SVG は調整せず、そのまま加える', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: [],
		multiple: true,
		croppable: true,
		onchange
	});
	const gif = new File(['GIF89a'], 'anim.gif', { type: 'image/gif' });
	const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'logo.svg', {
		type: 'image/svg+xml'
	});

	selectFiles(container, [gif, svg]);
	await tick();

	expect(onchange).toHaveBeenCalledWith([gif, svg]);
	expect(cropArea(container)).toBeNull();
});

test('croppable: 調整の操作はタイルの外に浮かせ、部品の大きさと周りのレイアウトを変えない', async () => {
	const { container } = await render(ImageUploader, {
		value: null,
		width: 96,
		height: 96,
		rounded: true,
		croppable: true
	});
	const root = container.querySelector<HTMLElement>('[data-testid="image-uploader"]')!;
	const before = root.getBoundingClientRect();

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);

	const after = root.getBoundingClientRect();
	expect(after.width).toBe(before.width);
	expect(after.height).toBe(before.height);
	// 操作は、タイルの下に、画面からはみ出さずに出る
	const tileRect = cropArea(container)!.getBoundingClientRect();
	const barRect = toolbar(container).getBoundingClientRect();
	expect(barRect.top).toBeGreaterThan(tileRect.bottom);
	expect(barRect.left).toBeGreaterThanOrEqual(0);
	expect(barRect.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
	// スライダーは拡大率を表す
	const slider = toolbar(container).querySelector<HTMLInputElement>('input[type="range"]')!;
	expect(slider.min).toBe('1');
	expect(Number(slider.value)).toBe(1);
});

test('croppable を付けなければ、今までどおり選んだファイルをそのまま加える', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, { value: null, onchange });
	const file = await stripedImage();

	selectFiles(container, [file]);
	await tick();

	expect(onchange).toHaveBeenCalledWith(file);
	expect(cropArea(container)).toBeNull();
});

const dragEvent = (type: string, files: File[], text?: string) => {
	const dataTransfer = new DataTransfer();
	files.forEach((file) => dataTransfer.items.add(file));
	if (text) dataTransfer.setData('text/plain', text);
	return new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
};

const dropOn = (element: Element, files: File[]) => {
	element.dispatchEvent(dragEvent('dragover', files));
	element.dispatchEvent(dragEvent('drop', files));
};

const cropTile = (container: HTMLElement) =>
	cropArea(container)!.closest<HTMLElement>('[data-testid="image-uploader-tile"]')!;

test('croppable: 単一で調整中のタイルに画像を落とすと、その画像に差し替え、位置と拡大を初めに戻す', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: sampleImageUrl,
		croppable: true,
		onchange
	});

	selectFiles(container, [await stripedImage('first.png')]);
	await waitForCropping(container);
	// 動かして拡大してから、別の画像を落とす
	await userEvent.keyboard('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}++');
	dropOn(cropArea(container)!, [await stripedImage('second.png')]);

	await expect
		.poll(
			() => container.querySelector<HTMLImageElement>('.image-uploader-tile__crop-area img')?.alt
		)
		.toBe('second.png');
	await waitForCropping(container);
	expect(onchange).not.toHaveBeenCalled();
	buttonIn(toolbar(container), t('imageUploader.cropApply')).click();

	await expect.poll(() => onchange.mock.calls.length).toBe(1);
	const file = onchange.mock.calls[0][0] as File;
	expect(file.name).toBe('second.png');
	// 初めの状態（拡大率 1、中央）で切り抜く
	const result = await inspect(file);
	expect(result.width).toBe(400);
	expectColor(result.left, STRIPES[1]);
	expectColor(result.right, STRIPES[2]);
});

test('croppable: 単一で調整中に受け付けないファイルを落とすと、onError を呼び、調整中の画像はそのまま', async () => {
	const onError = vi.fn();
	const { container } = await render(ImageUploader, { value: null, croppable: true, onError });

	selectFiles(container, [await stripedImage('first.png')]);
	await waitForCropping(container);
	dropOn(cropArea(container)!, [new File(['x'], 'notes.txt', { type: 'text/plain' })]);
	await tick();

	expect(onError).toHaveBeenCalledTimes(1);
	expect(onError.mock.calls[0][0].reason).toBe('unsupported-type');
	expect(
		container.querySelector<HTMLImageElement>('.image-uploader-tile__crop-area img')!.alt
	).toBe('first.png');
});

test('croppable: 単一で調整中に GIF を落とすと、調整を終えて GIF をそのまま加える', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, { value: null, croppable: true, onchange });
	const gif = new File(['GIF89a'], 'anim.gif', { type: 'image/gif' });

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);
	dropOn(cropArea(container)!, [gif]);
	await tick();

	expect(onchange).toHaveBeenCalledWith(gif);
	expect(cropArea(container)).toBeNull();
});

test('croppable: 複数で調整中に落とした画像は、調整中のタイルにも追加のタイルにも、列のうしろに加わる', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: [],
		multiple: true,
		croppable: true,
		onchange
	});

	selectFiles(container, [await stripedImage('a.png')]);
	await waitForCropping(container);
	dropOn(cropArea(container)!, [await stripedImage('b.png')]);
	const addTile = container.querySelector('.image-uploader-tile__button')!;
	dropOn(addTile, [await stripedImage('c.png')]);
	await tick();

	const adjusting = () =>
		container.querySelector<HTMLImageElement>('.image-uploader-tile__crop-area img')?.alt;
	const names: string[] = [];
	for (let i = 0; i < 3; i++) {
		await waitForCropping(container);
		names.push(adjusting()!);
		buttonIn(toolbar(container), t('imageUploader.cropApply')).click();
		await expect.poll(() => onchange.mock.calls.length).toBe(i + 1);
	}
	expect(names).toEqual(['a.png', 'b.png', 'c.png']);
	expect((onchange.mock.calls[2][0] as File[]).map((file) => file.name)).toEqual([
		'a.png',
		'b.png',
		'c.png'
	]);
});

test('croppable: 調整中のタイルは、ファイルを運んできたときだけ落とせる見た目になり、画像を動かすドラッグではならない', async () => {
	const { container } = await render(ImageUploader, { value: null, croppable: true });

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);
	const area = cropArea(container)!;
	const rect = area.getBoundingClientRect();

	// 画像を動かすドラッグ
	const pointer = (type: string, x: number) =>
		new PointerEvent(type, {
			pointerId: 1,
			pointerType: 'mouse',
			button: 0,
			bubbles: true,
			clientX: rect.left + x,
			clientY: rect.top + 10
		});
	area.dispatchEvent(pointer('pointerdown', 10));
	area.dispatchEvent(pointer('pointermove', 40));
	await tick();
	expect(cropTile(container)).not.toHaveClass('image-uploader-tile--drag-over');
	area.dispatchEvent(pointer('pointerup', 40));

	// 文字を運んできても、落とせる見た目にしない
	area.dispatchEvent(dragEvent('dragover', [], 'hello'));
	await tick();
	expect(cropTile(container)).not.toHaveClass('image-uploader-tile--drag-over');

	// ファイルなら、空のタイルと同じ見た目（枠は主色、上に重ねる色）
	area.dispatchEvent(dragEvent('dragover', [await stripedImage()]));
	await tick();
	expect(cropTile(container)).toHaveClass('image-uploader-tile--drag-over');
	expect(getComputedStyle(area, '::before').content).not.toBe('none');

	area.dispatchEvent(dragEvent('dragleave', []));
	await tick();
	expect(cropTile(container)).not.toHaveClass('image-uploader-tile--drag-over');
});

test('croppable: 切り抜いて書き直したファイルが maxFileSize を超えたら、品質を下げて収めてから加える', async () => {
	// 低い品質で保存したノイズの JPEG は、品質 0.92 で書き直すと、半分を切り抜いても元より大きくなる
	const source = await lowQualityNoisyJpeg('photo.jpg');
	const rewritten = await cropImageFile(source, { x: 200, y: 0, width: 400, height: 400 });
	expect(rewritten.size).toBeGreaterThan(source.size);
	// 品質 0.92 で書き直すと 1 バイトだけ超える上限（元のファイルは収まる）
	const maxFileSize = rewritten.size - 1;

	const onchange = vi.fn();
	const onError = vi.fn();
	const { container } = await render(ImageUploader, {
		value: null,
		croppable: true,
		maxFileSize,
		onchange,
		onError
	});
	selectFiles(container, [source]);
	await waitForCropping(container);
	buttonIn(toolbar(container), t('imageUploader.cropApply')).click();

	await expect.poll(() => onchange.mock.calls.length).toBe(1);
	const file = onchange.mock.calls[0][0] as File;
	expect(file.size).toBeLessThanOrEqual(maxFileSize);
	expect(file.type).toBe('image/jpeg');
	// 品質だけを下げ、画素数は変えない
	const bitmap = await createImageBitmap(file);
	expect([bitmap.width, bitmap.height]).toEqual([400, 400]);
	expect(onError).not.toHaveBeenCalled();
});

const lowQualityNoisyJpeg = async (name: string) => {
	const canvas = document.createElement('canvas');
	canvas.width = 800;
	canvas.height = 400;
	const context = canvas.getContext('2d')!;
	const data = context.createImageData(800, 400);
	let seed = 1;
	for (let i = 0; i < data.data.length; i++) {
		seed = (seed * 1103515245 + 12345) % 2147483648;
		data.data[i] = i % 4 === 3 ? 255 : seed % 256;
	}
	context.putImageData(data, 0, 0);
	const blob = await new Promise<Blob>((resolve) =>
		canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.1)
	);
	return new File([blob], name, { type: 'image/jpeg' });
};

test('croppable: 下限の品質でも maxFileSize に収まらなければ、onError に too-large を渡し、value に入れず、その画像の調整を終える', async () => {
	const first = await lowQualityNoisyJpeg('a.jpg');
	// 下限の品質 0.65 で書き直しても、元（品質 0.1）より大きい
	const lowest = await new Promise<Blob>((resolve) => {
		const canvas = document.createElement('canvas');
		canvas.width = 400;
		canvas.height = 400;
		void createImageBitmap(first).then((bitmap) => {
			canvas.getContext('2d')!.drawImage(bitmap, 200, 0, 400, 400, 0, 0, 400, 400);
			canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.65);
		});
	});
	expect(lowest.size).toBeGreaterThan(first.size);

	const onchange = vi.fn();
	const onError = vi.fn();
	const upload = vi.fn(async () => 'https://example.com/a.jpg');
	const { container } = await render(ImageUploader, {
		value: [],
		multiple: true,
		croppable: true,
		maxFileSize: first.size,
		onchange,
		onError,
		upload
	});

	selectFiles(container, [first, await stripedImage('b.png')]);
	await waitForCropping(container);
	buttonIn(toolbar(container), t('imageUploader.cropApply')).click();

	await expect.poll(() => onError.mock.calls.length).toBe(1);
	expect(onError.mock.calls[0][0]).toMatchObject({
		file: first,
		reason: 'too-large',
		message: t('imageUploader.fileSizeExceeded', {
			maxSize: (first.size / 1024 / 1024).toFixed(1)
		})
	});
	expect(onchange).not.toHaveBeenCalled();
	expect(upload).not.toHaveBeenCalled();
	// 次の画像の調整に進む
	await expect
		.poll(
			() => container.querySelector<HTMLImageElement>('.image-uploader-tile__crop-area img')?.alt
		)
		.toBe('b.png');
});

test('croppable: 下にも上にもバーが入らないときは、バーを画面の中に収める', async () => {
	const { container } = await render(ImageUploader, {
		value: null,
		width: 200,
		height: `${window.innerHeight}px`,
		croppable: true
	});

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);

	await expect
		.poll(() => {
			const rect = toolbar(container).getBoundingClientRect();
			return rect.top >= 0 && rect.bottom <= window.innerHeight;
		})
		.toBe(true);
});

test('croppable: 受け付けないとき（切り抜いているあいだ）に調整中のタイルへファイルを運んでも、ブラウザの既定の動きを止め、落とせる見た目にしない', async () => {
	const file = await stripedImage();
	const { container } = await render(ImageUploaderTile, {
		file,
		cropping: true,
		onCropApply: () => {},
		onCropCancel: () => {}
	});
	const area = container.querySelector<HTMLElement>('.image-uploader-tile__crop-area')!;

	const over = dragEvent('dragover', [file]);
	area.dispatchEvent(over);
	await tick();
	expect(over.defaultPrevented).toBe(true);
	expect(container.querySelector('[data-testid="image-uploader-tile"]')).not.toHaveClass(
		'image-uploader-tile--drag-over'
	);

	const drop = dragEvent('drop', [file]);
	area.dispatchEvent(drop);
	expect(drop.defaultPrevented).toBe(true);
});

test('croppable: 矢印キー 1 回で画像を 8px、Shift と一緒なら 48px 動かす', async () => {
	const { container } = await render(ImageUploader, { value: null, croppable: true });

	selectFiles(container, [await stripedImage()]);
	await waitForCropping(container);
	const image = () =>
		container.querySelector<HTMLImageElement>('.image-uploader-tile__crop-image')!;
	const left = () => image().getBoundingClientRect().left;

	const start = left();
	await userEvent.keyboard('{ArrowRight}');
	expect(left() - start).toBeCloseTo(8, 1);
	await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
	expect(left() - start).toBeCloseTo(56, 1);
});

test('croppable: 調整する画像が読み込めなければ、加えずに onError に unsupported-type を渡し、次の画像へ進む', async () => {
	const onchange = vi.fn();
	const onError = vi.fn();
	const { container } = await render(ImageUploader, {
		value: [],
		multiple: true,
		croppable: true,
		onchange,
		onError
	});
	// 種類と大きさは通るが、中身が画像でないファイル
	const broken = new File(['not an image'], 'broken.png', { type: 'image/png' });

	selectFiles(container, [broken, await stripedImage('b.png')]);

	await expect.poll(() => onError.mock.calls.length).toBe(1);
	expect(onError.mock.calls[0][0]).toMatchObject({ file: broken, reason: 'unsupported-type' });
	// 次の画像の調整に進む
	await waitForCropping(container);
	expect(
		container.querySelector<HTMLImageElement>('.image-uploader-tile__crop-area img')!.alt
	).toBe('b.png');
	expect(onchange).not.toHaveBeenCalled();
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => cropArea(container)).toBeNull();
	expect(onchange).not.toHaveBeenCalled();
});
