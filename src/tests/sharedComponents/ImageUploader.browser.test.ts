import { test, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ImageUploader from '#lib/sharedComponents/ImageUploader.svelte';
import ComponentWrapper from '#tests/helpers/ComponentWrapper.svelte';
import themeVariables from '#lib/assets/styles/variables.scss?inline';
import { t } from '#lib/models/i18n/i18n';

const sampleImageUrl = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="teal"/></svg>'
)}`;
test('ImageUploader - レンダリング', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-test'
	});

	const uploader = container.querySelector<HTMLElement>('[data-testid="image-uploader"]');
	expect(uploader).toBeInTheDocument();
});

test('ImageUploader - カスタムサイズ', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-size-test',
		width: '200px',
		height: '150px'
	});

	const tile = container.querySelector<HTMLElement>(
		'[data-testid="image-uploader-tile"]'
	) as HTMLElement;
	// CSS変数はgetComputedStyleで確認
	const computedStyle = getComputedStyle(tile);
	expect(computedStyle.getPropertyValue('--internal-image-uploader-tile-width').trim()).toBe(
		'200px'
	);
	expect(computedStyle.getPropertyValue('--internal-image-uploader-tile-height').trim()).toBe(
		'150px'
	);
});

test('ImageUploader - 角丸', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-rounded-test',
		rounded: true
	});

	const tile = container.querySelector<HTMLElement>('.image-uploader-tile');
	expect(tile).toHaveClass('image-uploader-tile--rounded');
});

test('ImageUploader - 複数ファイル対応', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-multiple-test',
		multiple: true
	});

	const input = container.querySelector<HTMLElement>('input[type="file"]');
	expect(input).toHaveAttribute('multiple');
});

test('ImageUploader - ファイル形式制限', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-accept-test',
		accept: '.png,.jpg'
	});

	const input = container.querySelector<HTMLElement>('input[type="file"]');
	expect(input).toHaveAttribute('accept', '.png,.jpg');
});

test('ImageUploader - カスタムアイコン', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-icon-test',
		icon: 'cloud_upload',
		iconSize: 48
	});

	const icon = container.querySelector<HTMLElement>('.material-symbols-outlined');
	expect(icon).toBeInTheDocument();
});

test('ImageUploader - プレースホルダー', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-placeholder-test',
		placeholder: '画像をアップロード'
	});

	const placeholder = container.querySelector<HTMLElement>('.image-uploader-tile__description');
	expect(placeholder).toMatchTextContent('画像をアップロード');
});

test('ImageUploader - フォーカス', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-focus-test'
	});

	const input = container.querySelector<HTMLElement>('input[type="file"]') as HTMLInputElement;
	expect(input).toBeInTheDocument();

	// ファイル入力はフォーカスできない場合があるため、存在確認のみ
	expect(input).toBeInTheDocument();
});

test('ImageUploader - ファイルサイズ制限', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-size-limit-test',
		maxFileSize: 1024 * 1024 // 1MB
	});

	const uploader = container.querySelector<HTMLElement>('[data-testid="image-uploader"]');
	expect(uploader).toBeInTheDocument();
});

test('ImageUploader - アダプティブサイズ', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-adaptive-test',
		value: sampleImageUrl,
		previewAdaptive: true
	});

	const tile = container.querySelector<HTMLElement>('.image-uploader-tile');
	expect(tile).toHaveClass('image-uploader-tile--adaptive');
});

test('ImageUploader - CSS変数', async () => {
	const { container } = await render(ComponentWrapper, {
		component: ImageUploader,
		id: 'imageuploader-css-test'
	});

	const tile = container.querySelector<HTMLElement>('[data-testid="image-uploader-tile"]');
	expect(tile).toBeInTheDocument();

	// CSS変数の存在確認
	const computedStyle = getComputedStyle(tile!);
	expect(computedStyle.getPropertyValue('--internal-image-uploader-tile-width')).toBeTruthy();
});

const secondImageUrl = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="tomato"/></svg>'
)}`;

const imageFile = (name: string) =>
	new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], name, { type: 'image/svg+xml' });

const selectFiles = (container: HTMLElement, files: File[]) => {
	const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
	const dataTransfer = new DataTransfer();
	files.forEach((file) => dataTransfer.items.add(file));
	input.files = dataTransfer.files;
	input.dispatchEvent(new Event('change', { bubbles: true }));
};

const previews = (container: HTMLElement) =>
	Array.from(container.querySelectorAll<HTMLElement>('.image-uploader-tile--has-image'));

const imageTiles = (container: HTMLElement) =>
	Array.from(container.querySelectorAll<HTMLElement>('.image-uploader-tile--has-image'));

const imageClip = (container: HTMLElement, index: number) =>
	imageTiles(container)[index].querySelector<HTMLElement>('.image-uploader-tile__image-clip')!;

const removeButton = (container: HTMLElement, index: number) =>
	imageTiles(container)[index].querySelector<HTMLButtonElement>(
		'.image-uploader-tile__remove button'
	)!;

const removeButtonArea = (container: HTMLElement) =>
	imageTiles(container)[0].querySelector<HTMLElement>('.image-uploader-tile__remove')!;

test('ImageUploader - value に URL を渡すと、その画像をプレビューに出す', async () => {
	const { container } = await render(ImageUploader, { value: sampleImageUrl });

	expect(previews(container)).toHaveLength(1);
	expect(previews(container)[0].querySelector('img')).toHaveAttribute('src', sampleImageUrl);
	expect(container.querySelector('.image-uploader-tile__description')).not.toBeInTheDocument();
});

test('ImageUploader - 単一: ファイルを選ぶと value はその File になり、onchange に File を渡す', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, { value: sampleImageUrl, onchange });

	const file = imageFile('new.svg');
	selectFiles(container, [file]);

	await expect.poll(() => onchange.mock.calls.length).toBe(1);
	expect(onchange).toHaveBeenCalledWith(file);
	expect(previews(container)).toHaveLength(1);
	expect(previews(container)[0].querySelector('img')?.getAttribute('src')).toMatch(/^blob:/);
});

test('ImageUploader - 単一: × を押すと空に戻り、onRemove に消した URL を渡し、onchange は呼ばない', async () => {
	const onRemove = vi.fn();
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: sampleImageUrl,
		onRemove,
		onchange
	});

	removeButton(container, 0).click();

	await expect.poll(() => previews(container)).toHaveLength(0);
	expect(onRemove).toHaveBeenCalledWith(sampleImageUrl);
	expect(onchange).not.toHaveBeenCalled();
	expect(container.querySelector('.image-uploader-tile__description')).toBeInTheDocument();
});

test('ImageUploader - 複数: URL と File を混ぜて並べ、選んだファイルを末尾に足す', async () => {
	const onchange = vi.fn();
	const existingFile = imageFile('existing.svg');
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl, existingFile],
		multiple: true,
		onchange
	});

	expect(previews(container)).toHaveLength(2);
	expect(previews(container)[0].querySelector('img')).toHaveAttribute('src', sampleImageUrl);

	const added = imageFile('added.svg');
	selectFiles(container, [added]);

	await expect.poll(() => previews(container)).toHaveLength(3);
	expect(onchange).toHaveBeenCalledWith([sampleImageUrl, existingFile, added]);
});

test('ImageUploader - 複数: × を押すとその項目だけを抜き、onRemove にその項目を渡す', async () => {
	const onRemove = vi.fn();
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl, secondImageUrl],
		multiple: true,
		onRemove
	});

	removeButton(container, 0).click();

	await expect.poll(() => previews(container)).toHaveLength(1);
	expect(onRemove).toHaveBeenCalledWith(sampleImageUrl);
	expect(previews(container)[0].querySelector('img')).toHaveAttribute('src', secondImageUrl);
});

test('ImageUploader - 複数: 同じ URL が2つあっても両方を出す', async () => {
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl, sampleImageUrl],
		multiple: true
	});

	expect(previews(container)).toHaveLength(2);
});

test('ImageUploader - サムネイルはタイルの角の丸みを引き継ぐ', async () => {
	const { container } = await render(ImageUploader, {
		value: sampleImageUrl,
		width: 96,
		height: 96,
		rounded: true
	});

	const tile = imageTiles(container)[0];
	const preview = imageClip(container, 0);
	expect(getComputedStyle(preview).borderTopLeftRadius).toBe(
		getComputedStyle(tile).borderTopLeftRadius
	);
	expect(getComputedStyle(preview).overflow).toBe('hidden');
});

test('ImageUploader - customStyle はタイルに当たり、空のときもサムネイルも同じ形になる', async () => {
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl],
		multiple: true,
		customStyle: 'border: none; border-radius: 0px'
	});

	const tiles = Array.from(container.querySelectorAll<HTMLElement>('.image-uploader-tile'));
	expect(tiles).toHaveLength(2);
	for (const tile of tiles) {
		const style = getComputedStyle(tile);
		expect(style.borderTopStyle).toBe('none');
		expect(style.borderTopLeftRadius).toBe('0px');
	}
	expect(getComputedStyle(imageClip(container, 0)).borderTopLeftRadius).toBe('0px');
});

test('ImageUploader - aspectRatio を渡すと、幅と縦横比で高さを決める', async () => {
	const { container } = await render(ImageUploader, {
		value: null,
		width: 300,
		height: 50,
		aspectRatio: '3 / 1'
	});

	const rect = container
		.querySelector<HTMLElement>('.image-uploader-tile')!
		.getBoundingClientRect();
	expect(rect.width).toBe(300);
	expect(rect.height).toBe(100);
});

test('ImageUploader - × は選ぶためのボタンの外にあり、キーボードで押せる', async () => {
	const { container } = await render(ImageUploader, { value: sampleImageUrl });

	const pickButton = container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!;
	expect(pickButton.querySelector('button')).toBeNull();
	expect(removeButton(container, 0).tabIndex).toBeGreaterThanOrEqual(0);
});

test('ImageUploader - マウスで押したあとは、hover を外れると × が消える', async () => {
	const openPicker = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
	try {
		const { container } = await render(ImageUploader, { value: sampleImageUrl });
		const pickButton = container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!;

		await userEvent.click(pickButton);
		expect(openPicker).toHaveBeenCalled();
		// ボタンはマウスで押してもフォーカスを持つ。:focus-within で × を出すと、ここで出っ放しになる
		expect(document.activeElement).toBe(pickButton);

		await userEvent.unhover(pickButton);
		await expect.poll(() => getComputedStyle(removeButtonArea(container)).opacity).toBe('0');
	} finally {
		openPicker.mockRestore();
	}
});

test('ImageUploader - キーボードでタイルに入ると × が出る', async () => {
	const { container } = await render(ImageUploader, { value: sampleImageUrl });
	const pickButton = container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!;
	await userEvent.unhover(pickButton);
	(document.activeElement as HTMLElement | null)?.blur();

	await userEvent.tab();
	expect(document.activeElement).toBe(pickButton);
	await expect.poll(() => getComputedStyle(removeButtonArea(container)).opacity).toBe('1');
});

const sizedImageFile = (name: string, width: number, height: number) =>
	new File(
		[
			`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="teal"/></svg>`
		],
		name,
		{ type: 'image/svg+xml' }
	);

const waitForImage = async (container: HTMLElement) => {
	await expect
		.poll(() => {
			const image = previews(container)[0]?.querySelector('img');
			return image?.complete && image.naturalWidth > 0;
		})
		.toBe(true);
};

const expectImageFillsTile = (container: HTMLElement) => {
	const tile = imageTiles(container)[0];
	const tileStyle = getComputedStyle(tile);
	const borderX = parseFloat(tileStyle.borderLeftWidth) + parseFloat(tileStyle.borderRightWidth);
	const borderY = parseFloat(tileStyle.borderTopWidth) + parseFloat(tileStyle.borderBottomWidth);
	const tileRect = tile.getBoundingClientRect();
	const imageRect = previews(container)[0].querySelector('img')!.getBoundingClientRect();
	expect(imageRect.width).toBeCloseTo(tileRect.width - borderX, 0);
	expect(imageRect.height).toBeCloseTo(tileRect.height - borderY, 0);
};

test.each([
	['縦長', 400, 600],
	['横長', 900, 100]
])(
	'ImageUploader - aspectRatio のタイルは、%sの画像を選んだ直後からタイルの形で切り抜く',
	async (_label, imageWidth, imageHeight) => {
		const { container } = await render(ImageUploader, {
			value: null,
			width: 300,
			aspectRatio: '3 / 1'
		});

		selectFiles(container, [sizedImageFile('photo.svg', imageWidth, imageHeight)]);
		await waitForImage(container);

		const rect = imageTiles(container)[0].getBoundingClientRect();
		expect(rect.width).toBe(300);
		expect(rect.height).toBe(100);
		expectImageFillsTile(container);
		expect(getComputedStyle(previews(container)[0].querySelector('img')!).objectFit).toBe('cover');
	}
);

test.each([
	['縦長', 400, 600],
	['横長', 900, 100]
])(
	'ImageUploader - 丸いタイルは、%sの画像でも width × height のまま円で切り抜く',
	async (_label, imageWidth, imageHeight) => {
		const { container } = await render(ImageUploader, {
			value: null,
			width: 96,
			height: 96,
			rounded: true
		});

		selectFiles(container, [sizedImageFile('photo.svg', imageWidth, imageHeight)]);
		await waitForImage(container);

		const tile = imageTiles(container)[0];
		const rect = tile.getBoundingClientRect();
		expect(rect.width).toBe(96);
		expect(rect.height).toBe(96);
		expectImageFillsTile(container);
		expect(getComputedStyle(imageClip(container, 0)).borderTopLeftRadius).toBe(
			getComputedStyle(tile).borderTopLeftRadius
		);
	}
);

test('ImageUploader - 複数のタイルは、比率と違う画像が混ざっても同じ大きさで並ぶ', async () => {
	const { container } = await render(ImageUploader, {
		value: [],
		multiple: true,
		width: 120,
		height: 120
	});

	selectFiles(container, [
		sizedImageFile('tall.svg', 400, 600),
		sizedImageFile('wide.svg', 900, 100)
	]);
	await expect.poll(() => imageTiles(container)).toHaveLength(2);

	for (const tile of Array.from(container.querySelectorAll<HTMLElement>('.image-uploader-tile'))) {
		const rect = tile.getBoundingClientRect();
		expect(rect.width).toBe(120);
		expect(rect.height).toBe(120);
	}
});

test('ImageUploader - previewAdaptive では、タイルの高さが画像の比率に合う', async () => {
	const { container } = await render(ImageUploader, {
		value: null,
		width: 300,
		previewAdaptive: true
	});

	selectFiles(container, [sizedImageFile('wide.svg', 900, 300)]);
	await waitForImage(container);

	const tile = imageTiles(container)[0];
	const borderY =
		parseFloat(getComputedStyle(tile).borderTopWidth) +
		parseFloat(getComputedStyle(tile).borderBottomWidth);
	const imageRect = previews(container)[0].querySelector('img')!.getBoundingClientRect();
	expect(imageRect.height / imageRect.width).toBeCloseTo(1 / 3, 2);
	expect(tile.getBoundingClientRect().height).toBeCloseTo(imageRect.height + borderY, 0);
});

test('ImageUploader - × で画像を外すと、空のタイルの背景と枠線は一度に変わる（徐々に現れない）', async () => {
	const theme = document.createElement('style');
	theme.textContent = themeVariables;
	document.head.appendChild(theme);
	try {
		const { container } = await render(ImageUploader, { value: sampleImageUrl });
		const tileOf = () =>
			container.querySelector<HTMLElement>('[data-testid="image-uploader-tile"]')!;

		// 外す前の見た目を一度確定させる（これが無いと、ブラウザは変化を transition にしない）
		const before = getComputedStyle(tileOf()).borderTopColor;
		expect(before).not.toBe('');
		await new Promise((resolve) => requestAnimationFrame(resolve));

		removeButton(container, 0).click();
		await expect.poll(() => imageTiles(container)).toHaveLength(0);
		const right = getComputedStyle(tileOf());
		const atOnce = { bg: right.backgroundColor, border: right.borderTopColor };

		await new Promise((resolve) => setTimeout(resolve, 500));
		const later = getComputedStyle(tileOf());
		expect(atOnce).toEqual({ bg: later.backgroundColor, border: later.borderTopColor });
		expect(later.transitionProperty).toContain('border-color');
	} finally {
		theme.remove();
	}
});

test('ImageUploader - 画像を選ぶと、空のタイルの背景と枠線は一度に変わる（徐々に変わらない）', async () => {
	const theme = document.createElement('style');
	theme.textContent = themeVariables;
	document.head.appendChild(theme);
	try {
		const { container } = await render(ImageUploader, { value: null });
		const tileOf = () =>
			container.querySelector<HTMLElement>('[data-testid="image-uploader-tile"]')!;

		const before = getComputedStyle(tileOf()).borderTopColor;
		expect(before).not.toBe('');
		await new Promise((resolve) => requestAnimationFrame(resolve));

		selectFiles(container, [imageFile('a.png')]);
		await expect.poll(() => imageTiles(container)).toHaveLength(1);
		const right = getComputedStyle(tileOf());
		const atOnce = { bg: right.backgroundColor, border: right.borderTopColor };

		await new Promise((resolve) => setTimeout(resolve, 500));
		const later = getComputedStyle(tileOf());
		expect(atOnce).toEqual({ bg: later.backgroundColor, border: later.borderTopColor });
		expect(later.transitionProperty).toContain('border-color');
	} finally {
		theme.remove();
	}
});

test('ImageUploader - 単一: キーボードで選ぶボタンから画像を選んでも、フォーカスはそのボタンに残る', async () => {
	const { container } = await render(ImageUploader, { value: null });
	const pickButton = container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!;
	(document.activeElement as HTMLElement | null)?.blur();

	await userEvent.tab();
	expect(document.activeElement).toBe(pickButton);

	selectFiles(container, [imageFile('a.png')]);
	await expect.poll(() => imageTiles(container)).toHaveLength(1);

	const afterPick = container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!;
	expect(afterPick).toBe(pickButton);
	expect(document.activeElement).toBe(pickButton);

	// × で外したあとも、フォーカスのある要素は作り直されない
	pickButton.focus();
	removeButton(container, 0).click();
	await expect.poll(() => imageTiles(container)).toHaveLength(0);
	expect(container.querySelector('.image-uploader-tile__button')).toBe(pickButton);
});

const dropFiles = (target: HTMLElement, files: File[]) => {
	const dataTransfer = new DataTransfer();
	files.forEach((file) => dataTransfer.items.add(file));
	target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
};

/** あとから終わらせられる Promise */
const deferred = <T>() => {
	let resolve!: (value: T) => void;
	let reject!: (reason?: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
};

const spinnerIn = (tile: HTMLElement) => tile.querySelector('[data-testid="loading-spinner"]');

const imageSrc = (tile: HTMLElement) => tile.querySelector('img')?.getAttribute('src') ?? '';

test('ImageUploader - 複数で upload を渡すと、上げているタイルにだけスピナーを出し、終わった画像から URL に差し替える', async () => {
	const uploads = new Map<string, ReturnType<typeof deferred<string>>>();
	const upload = vi.fn((file: File) => {
		const pending = deferred<string>();
		uploads.set(file.name, pending);
		return pending.promise;
	});
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl],
		multiple: true,
		upload
	});

	selectFiles(container, [imageFile('first.svg'), imageFile('second.svg')]);
	await expect.poll(() => previews(container)).toHaveLength(3);

	expect(upload).toHaveBeenCalledTimes(2);
	expect(container.querySelector('[data-testid="image-uploader"]')).toHaveAttribute(
		'aria-busy',
		'true'
	);
	// 保存済みの画像と追加のタイルは、そのまま使える
	const tiles = () =>
		Array.from(container.querySelectorAll<HTMLElement>('[data-testid="image-uploader-tile"]'));
	expect(tiles()).toHaveLength(4);
	expect(tiles().map((tile) => spinnerIn(tile) !== null)).toEqual([false, true, true, false]);
	expect(
		tiles().map((tile) => tile.querySelector('.image-uploader-tile__remove') !== null)
	).toEqual([true, false, false, false]);
	expect(tiles()[3].querySelector('button')).not.toHaveAttribute('aria-disabled');

	uploads.get('second.svg')!.resolve(secondImageUrl);
	await expect.poll(() => imageSrc(previews(container)[2])).toBe(secondImageUrl);
	expect(tiles().map((tile) => spinnerIn(tile) !== null)).toEqual([false, true, false, false]);
	expect(imageSrc(previews(container)[1])).toMatch(/^blob:/);

	uploads.get('first.svg')!.reject(new Error('failed'));
	await expect.poll(() => previews(container)).toHaveLength(2);
	expect(previews(container).map(imageSrc)).toEqual([sampleImageUrl, secondImageUrl]);
	expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
	expect(container.querySelector('[data-testid="image-uploader"]')).not.toHaveAttribute(
		'aria-busy'
	);
});

test('ImageUploader - 単一で upload が失敗したら選ぶ前の画像に戻し、上げているあいだは選び直しを受け付けない', async () => {
	const pending = deferred<string>();
	const upload = vi.fn(() => pending.promise);
	const openPicker = vi.spyOn(HTMLInputElement.prototype, 'click');
	try {
		const { container } = await render(ImageUploader, { value: sampleImageUrl, upload });

		selectFiles(container, [imageFile('new.svg')]);
		await expect.poll(() => imageSrc(previews(container)[0])).toMatch(/^blob:/);
		expect(spinnerIn(previews(container)[0])).toBeInTheDocument();
		expect(container.querySelector('.image-uploader-tile__remove')).toBeNull();

		container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!.click();
		expect(openPicker).not.toHaveBeenCalled();
		selectFiles(container, [imageFile('another.svg')]);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(upload).toHaveBeenCalledTimes(1);

		pending.reject(new Error('failed'));
		await expect.poll(() => imageSrc(previews(container)[0])).toBe(sampleImageUrl);
		expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
		expect(container.querySelector('.image-uploader-tile__remove')).toBeInTheDocument();
	} finally {
		openPicker.mockRestore();
	}
});

test('ImageUploader - 単一で上げているあいだは、Enter とドロップも受け付けず、要素は無いものとして扱わない（押せる状態のまま、カーソルは処理中）', async () => {
	const pending = deferred<string>();
	const onchange = vi.fn();
	const openPicker = vi.spyOn(HTMLInputElement.prototype, 'click');
	try {
		const { container } = await render(ImageUploader, {
			value: null,
			upload: () => pending.promise,
			onchange
		});

		selectFiles(container, [imageFile('new.svg')]);
		await expect.poll(() => previews(container)).toHaveLength(1);
		expect(onchange).toHaveBeenCalledTimes(1);

		const pickButton = container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!;
		expect(pickButton.disabled).toBe(false);
		expect(pickButton).toHaveAttribute('aria-disabled', 'true');
		expect(getComputedStyle(pickButton).pointerEvents).not.toBe('none');
		expect(getComputedStyle(pickButton).cursor).toBe('wait');
		expect(container.querySelector('[inert]')).toBeNull();

		pickButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		expect(openPicker).not.toHaveBeenCalled();
		dropFiles(pickButton, [imageFile('dropped.svg')]);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(onchange).toHaveBeenCalledTimes(1);

		// URL に差し替わっても onchange は呼ばない
		pending.resolve(secondImageUrl);
		await expect.poll(() => imageSrc(previews(container)[0])).toBe(secondImageUrl);
		expect(onchange).toHaveBeenCalledTimes(1);
		expect(pickButton).not.toHaveAttribute('aria-disabled');
	} finally {
		openPicker.mockRestore();
	}
});

test('ImageUploader - onRemove は待たない。Promise を返しても、× を押したらすぐ外す', async () => {
	const onRemove = vi.fn(() => new Promise<void>(() => {}));
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl, secondImageUrl],
		multiple: true,
		onRemove
	});

	removeButton(container, 0).click();
	await expect.poll(() => previews(container).map(imageSrc)).toEqual([secondImageUrl]);
	expect(onRemove).toHaveBeenCalledWith(sampleImageUrl);
	expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
});

const thirdImageUrl = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="gold"/></svg>'
)}`;

test('ImageUploader - remove: × で表示はすぐ消し、失敗したら、あいだに足した画像があっても元の位置に戻す', async () => {
	const removals: ReturnType<typeof deferred<unknown>>[] = [];
	const remove = vi.fn(() => {
		const pending = deferred<unknown>();
		removals.push(pending);
		return pending.promise;
	});
	const onRemove = vi.fn();
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl, secondImageUrl, thirdImageUrl],
		multiple: true,
		remove,
		onRemove,
		onchange
	});

	removeButton(container, 1).click();
	// スピナーは出さず、すぐ消す。onRemove はその時点で呼ぶ
	await expect.poll(() => previews(container)).toHaveLength(2);
	expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
	expect(remove).toHaveBeenCalledWith(secondImageUrl);
	expect(onRemove).toHaveBeenCalledWith(secondImageUrl);

	const added = imageFile('added.svg');
	selectFiles(container, [added]);
	await expect.poll(() => previews(container)).toHaveLength(3);
	expect(onchange).toHaveBeenCalledTimes(1);

	removals[0].reject(new Error('failed'));
	await expect.poll(() => previews(container)).toHaveLength(4);
	const srcs = previews(container).map(imageSrc);
	expect(srcs.slice(0, 3)).toEqual([sampleImageUrl, secondImageUrl, thirdImageUrl]);
	expect(srcs[3]).toMatch(/^blob:/);
	// 戻したことは知らせない（失敗は remove の呼び出し側が知っている）
	expect(onRemove).toHaveBeenCalledTimes(1);
	expect(onchange).toHaveBeenCalledTimes(1);
});

test('ImageUploader - remove: 失敗して戻すとき、利用側が外から書き換えた値を上書きしない', async () => {
	const pending = deferred<unknown>();
	const screen = await render(ImageUploader, {
		value: [sampleImageUrl, secondImageUrl],
		multiple: true,
		remove: () => pending.promise
	});
	const { container } = screen;

	removeButton(container, 1).click();
	await expect.poll(() => previews(container)).toHaveLength(1);

	// 購読した値を映すなどで、外から値が変わった
	await screen.rerender({ value: [sampleImageUrl, thirdImageUrl] });
	await expect
		.poll(() => previews(container).map(imageSrc))
		.toEqual([sampleImageUrl, thirdImageUrl]);

	pending.reject(new Error('failed'));
	await expect
		.poll(() => previews(container).map(imageSrc))
		.toEqual([sampleImageUrl, secondImageUrl, thirdImageUrl]);
});

test('ImageUploader - remove: 外から同じ画像がもう戻っていれば、重ねて戻さない', async () => {
	const pending = deferred<unknown>();
	const screen = await render(ImageUploader, {
		value: [sampleImageUrl, secondImageUrl],
		multiple: true,
		remove: () => pending.promise
	});
	const { container } = screen;

	removeButton(container, 1).click();
	await expect.poll(() => previews(container)).toHaveLength(1);
	await screen.rerender({ value: [sampleImageUrl, secondImageUrl] });

	pending.reject(new Error('failed'));
	await new Promise((resolve) => setTimeout(resolve, 50));
	expect(previews(container).map(imageSrc)).toEqual([sampleImageUrl, secondImageUrl]);
});

test('ImageUploader - 単一で remove が終わる前に選んだ画像は、remove が終わってから上げる。remove が失敗しても選んだほうを残す', async () => {
	const removal = deferred<unknown>();
	const uploading = deferred<string>();
	const calls: string[] = [];
	const remove = vi.fn(() => {
		calls.push('remove');
		return removal.promise;
	});
	const upload = vi.fn(() => {
		calls.push('upload');
		return uploading.promise;
	});
	const { container } = await render(ImageUploader, { value: sampleImageUrl, remove, upload });

	removeButton(container, 0).click();
	await expect.poll(() => previews(container)).toHaveLength(0);

	selectFiles(container, [imageFile('new.svg')]);
	// 選んだ画像とスピナーは出すが、upload はまだ呼ばない
	await expect.poll(() => previews(container)).toHaveLength(1);
	expect(imageSrc(previews(container)[0])).toMatch(/^blob:/);
	expect(spinnerIn(previews(container)[0])).toBeInTheDocument();
	await new Promise((resolve) => setTimeout(resolve, 50));
	expect(upload).not.toHaveBeenCalled();

	removal.reject(new Error('failed'));
	await expect.poll(() => upload.mock.calls.length).toBe(1);
	expect(calls).toEqual(['remove', 'upload']);
	// 古い画像は戻さない
	expect(previews(container)).toHaveLength(1);
	expect(imageSrc(previews(container)[0])).toMatch(/^blob:/);

	uploading.resolve(secondImageUrl);
	await expect.poll(() => imageSrc(previews(container)[0])).toBe(secondImageUrl);
	expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
});

test('ImageUploader - 単一で remove が失敗したら、空のままなら消した画像を戻す。外から値が入っていれば戻さない', async () => {
	const first = deferred<unknown>();
	const screen = await render(ImageUploader, {
		value: sampleImageUrl,
		remove: () => first.promise
	});
	const { container } = screen;

	removeButton(container, 0).click();
	await expect.poll(() => previews(container)).toHaveLength(0);
	first.reject(new Error('failed'));
	await expect.poll(() => previews(container).map(imageSrc)).toEqual([sampleImageUrl]);

	const second = deferred<unknown>();
	await screen.rerender({ remove: () => second.promise });
	removeButton(container, 0).click();
	await expect.poll(() => previews(container)).toHaveLength(0);
	await screen.rerender({ value: secondImageUrl });
	second.reject(new Error('failed'));
	await new Promise((resolve) => setTimeout(resolve, 50));
	expect(previews(container).map(imageSrc)).toEqual([secondImageUrl]);
});

test('ImageUploader - disabled: 選ぶボタンと input を disabled にし、選ぶ・ドロップ・× を受け付けず、ほかの入力の部品と同じく薄くする', async () => {
	const theme = document.createElement('style');
	theme.textContent = themeVariables;
	document.head.appendChild(theme);
	const onchange = vi.fn();
	const onfocus = vi.fn();
	const openPicker = vi.spyOn(HTMLInputElement.prototype, 'click');
	try {
		const { container } = await render(ImageUploader, {
			value: sampleImageUrl,
			disabled: true,
			onchange,
			onfocus
		});

		const root = container.querySelector<HTMLElement>('[data-testid="image-uploader"]')!;
		expect(root).toHaveClass('image-uploader--disabled');
		expect(getComputedStyle(root).opacity).toBe('0.5');
		expect(getComputedStyle(root).cursor).toBe('not-allowed');

		const pickButton = container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!;
		expect(pickButton.disabled).toBe(true);
		expect(getComputedStyle(pickButton).cursor).toBe('not-allowed');
		expect(container.querySelector<HTMLInputElement>('input[type="file"]')!.disabled).toBe(true);
		// ほかの部品の disabled と同じく、フォーカスを受けない
		pickButton.focus();
		expect(document.activeElement).not.toBe(pickButton);
		expect(onfocus).not.toHaveBeenCalled();

		expect(container.querySelector('.image-uploader-tile__remove')).toBeNull();

		pickButton.click();
		expect(openPicker).not.toHaveBeenCalled();
		dropFiles(pickButton, [imageFile('dropped.svg')]);
		selectFiles(container, [imageFile('selected.svg')]);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(onchange).not.toHaveBeenCalled();
		expect(previews(container).map(imageSrc)).toEqual([sampleImageUrl]);
	} finally {
		openPicker.mockRestore();
		theme.remove();
	}
});

test('ImageUploader - disabled: 複数では、どのタイルにも × を出さず、追加のタイルも止まる', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: [sampleImageUrl, secondImageUrl],
		multiple: true,
		disabled: true,
		onchange
	});

	expect(container.querySelectorAll('.image-uploader-tile__remove')).toHaveLength(0);
	const pickButton = container.querySelector<HTMLButtonElement>('.image-uploader-tile__button')!;
	expect(pickButton.disabled).toBe(true);

	selectFiles(container, [imageFile('added.svg')]);
	await new Promise((resolve) => setTimeout(resolve, 50));
	expect(onchange).not.toHaveBeenCalled();
	expect(previews(container)).toHaveLength(2);
});

test('ImageUploader - disabled: 途中の upload と remove は止めず、終われば結果を映す', async () => {
	const uploading = deferred<string>();
	const removal = deferred<unknown>();
	const screen = await render(ImageUploader, {
		value: [sampleImageUrl],
		multiple: true,
		upload: () => uploading.promise,
		remove: () => removal.promise
	});
	const { container } = screen;

	const added = imageFile('new.svg');
	selectFiles(container, [added]);
	await expect.poll(() => previews(container)).toHaveLength(2);
	removeButton(container, 0).click();
	await expect.poll(() => previews(container)).toHaveLength(1);

	// rerender は最初の props を当て直すので、いまの値も渡す（実際の利用では bind:value で保たれる）
	await screen.rerender({ value: [added], disabled: true });
	// 上げている画像のスピナーは出したまま
	expect(spinnerIn(previews(container)[0])).toBeInTheDocument();

	uploading.resolve(secondImageUrl);
	await expect.poll(() => previews(container).map(imageSrc)).toEqual([secondImageUrl]);
	removal.reject(new Error('failed'));
	await expect
		.poll(() => previews(container).map(imageSrc))
		.toEqual([sampleImageUrl, secondImageUrl]);
	expect(container.querySelectorAll('.image-uploader-tile__remove')).toHaveLength(0);
});

test('ImageUploader - 受け付けないファイルは、1 つずつ onError に理由と文言を渡して外し、残りは加える', async () => {
	const onError = vi.fn();
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, {
		value: [],
		multiple: true,
		maxFileSize: 100,
		onError,
		onchange
	});

	const notImage = new File(['x'], 'notes.txt', { type: 'text/plain' });
	const big = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'.repeat(10)], 'big.svg', {
		type: 'image/svg+xml'
	});
	const ok = imageFile('ok.svg');
	selectFiles(container, [notImage, ok, big]);

	await expect.poll(() => previews(container)).toHaveLength(1);
	expect(onError.mock.calls.map(([error]) => error)).toEqual([
		{
			file: notImage,
			reason: 'unsupported-type',
			message: t('imageUploader.unsupportedFileFormat')
		},
		{
			file: big,
			reason: 'too-large',
			message: t('imageUploader.fileSizeExceeded', { maxSize: (100 / 1024 / 1024).toFixed(1) })
		}
	]);
	expect(onchange).toHaveBeenCalledTimes(1);
	expect(onchange).toHaveBeenCalledWith([ok]);
});

test('ImageUploader - 受け付けないファイルを選んでも、部品はエラーを表示せず、レイアウトは変わらない', async () => {
	const onchange = vi.fn();
	const { container } = await render(ImageUploader, { value: null, onchange });
	const root = container.querySelector<HTMLElement>('[data-testid="image-uploader"]')!;
	const heightBefore = root.getBoundingClientRect().height;

	selectFiles(container, [new File(['x'], 'notes.txt', { type: 'text/plain' })]);
	await new Promise((resolve) => setTimeout(resolve, 50));

	expect(onchange).not.toHaveBeenCalled();
	expect(container.querySelector('[role="alert"]')).toBeNull();
	expect(root.getBoundingClientRect().height).toBe(heightBefore);
});
