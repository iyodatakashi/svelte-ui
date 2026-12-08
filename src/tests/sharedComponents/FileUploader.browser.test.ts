import { test, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import FileUploader from '#lib/sharedComponents/FileUploader.svelte';
import ComponentWrapper from '#tests/helpers/ComponentWrapper.svelte';
import themeVariables from '#lib/assets/styles/variables.scss?inline';
import { t } from '#lib/models/i18n/i18n';

test('FileUploader - レンダリング', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-test'
	});

	const uploader = container.querySelector<HTMLElement>('[data-testid="file-uploader"]');
	expect(uploader).toBeInTheDocument();
});

test('FileUploader - カスタムサイズ', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-size-test',
		width: '300px',
		height: 200
	});

	const uploader = container.querySelector<HTMLElement>(
		'[data-testid="file-uploader"]'
	) as HTMLElement;
	// CSS変数はgetComputedStyleで確認
	const computedStyle = getComputedStyle(uploader);
	expect(computedStyle.getPropertyValue('--internal-file-uploader-width').trim()).toBe('300px');
	expect(computedStyle.getPropertyValue('--internal-file-uploader-height').trim()).toBe('200px');
});

test('FileUploader - 角丸', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-rounded-test',
		rounded: true
	});

	const uploader = container.querySelector<HTMLElement>('[data-testid="file-uploader"]');
	expect(uploader).toHaveClass('file-uploader--rounded');
});

test('FileUploader - 複数ファイル対応', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-multiple-test',
		multiple: true
	});

	const input = container.querySelector<HTMLElement>('input[type="file"]');
	expect(input).toHaveAttribute('multiple');
});

test('FileUploader - ファイル形式制限', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-accept-test',
		accept: '.pdf,.doc,.docx'
	});

	const input = container.querySelector<HTMLElement>('input[type="file"]');
	expect(input).toHaveAttribute('accept', '.pdf,.doc,.docx');
});

test('FileUploader - カスタムアイコン', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-icon-test',
		icon: 'cloud_upload',
		iconSize: 48
	});

	const icon = container.querySelector<HTMLElement>('.material-symbols-outlined');
	expect(icon).toBeInTheDocument();
});

test('FileUploader - プレースホルダー', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-placeholder-test',
		placeholder: 'カスタムプレースホルダー'
	});

	const description = container.querySelector<HTMLElement>('.file-uploader__description');
	expect(description).toBeInTheDocument();
});

test('FileUploader - フォーカス', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-focus-test'
	});

	const button = container.querySelector<HTMLButtonElement>(
		'button.file-uploader__button'
	) as HTMLButtonElement;
	expect(button).toBeInTheDocument();

	button.focus();
	expect(document.activeElement).toBe(button);
});

test('FileUploader - ファイルサイズ制限', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-size-limit-test',
		maxFileSize: 1024 * 1024 // 1MB
	});

	const uploader = container.querySelector<HTMLElement>('[data-testid="file-uploader"]');
	expect(uploader).toBeInTheDocument();
});

test('FileUploader - ドラッグ&ドロップ', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-drag-test'
	});

	const button = container.querySelector<HTMLElement>('.file-uploader__button');
	expect(button).toBeInTheDocument();

	// ドラッグ&ドロップ機能の存在確認
	expect(button).toHaveAttribute('aria-label');
});

test('FileUploader - CSS変数', async () => {
	const { container } = await render(ComponentWrapper, {
		component: FileUploader,
		id: 'file-uploader-css-test'
	});

	const uploader = container.querySelector<HTMLElement>('[data-testid="file-uploader"]');
	expect(uploader).toBeInTheDocument();

	// CSS変数の存在確認
	const computedStyle = getComputedStyle(uploader!);
	expect(computedStyle.getPropertyValue('--internal-file-uploader-width')).toBeTruthy();
});

// =========================================================================
// リアクティブ性テスト
// =========================================================================

test('FileUploader width property changes reactively', async () => {
	const screen = await render(ComponentWrapper, {
		component: FileUploader,
		width: 200
	});

	const uploader = screen.getByTestId('file-uploader');
	await expect
		.element(uploader)
		.toHaveAttribute('style', expect.stringContaining('--internal-file-uploader-width: 200px'));

	// プロパティを更新
	screen.rerender({
		component: FileUploader,
		width: 300
	});

	await expect
		.element(uploader)
		.toHaveAttribute('style', expect.stringContaining('--internal-file-uploader-width: 300px'));
});

const textFile = (name: string) => new File(['x'], name, { type: 'text/plain' });

const selectFiles = (container: HTMLElement, files: File[]) => {
	const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
	const dataTransfer = new DataTransfer();
	files.forEach((file) => dataTransfer.items.add(file));
	input.files = dataTransfer.files;
	input.dispatchEvent(new Event('change', { bubbles: true }));
};

const listItems = (container: HTMLElement) =>
	Array.from(container.querySelectorAll<HTMLElement>('.file-uploader__file-list-item'));

test('FileUploader - 単一: ファイルを選ぶと value はその File になり、onchange に File を渡す', async () => {
	const onchange = vi.fn();
	const { container } = await render(FileUploader, { value: null, onchange });

	const file = textFile('a.txt');
	selectFiles(container, [file]);

	await expect.poll(() => onchange.mock.calls.length).toBe(1);
	expect(onchange).toHaveBeenCalledWith(file);
	expect(listItems(container)).toHaveLength(1);
});

test('FileUploader - 単一: × を押すと空に戻り、onRemove に File を渡し、onchange は呼ばない', async () => {
	const onRemove = vi.fn();
	const onchange = vi.fn();
	const file = textFile('a.txt');
	const { container } = await render(FileUploader, { value: file, onRemove, onchange });

	listItems(container)[0].querySelector<HTMLButtonElement>('button')!.click();

	await expect.poll(() => listItems(container)).toHaveLength(0);
	expect(onRemove).toHaveBeenCalledWith(file);
	expect(onchange).not.toHaveBeenCalled();
});

test('FileUploader - 複数: 選んだファイルを末尾に足し、× でその File だけを抜く', async () => {
	const onchange = vi.fn();
	const onRemove = vi.fn();
	const first = textFile('first.txt');
	const { container } = await render(FileUploader, {
		value: [first],
		multiple: true,
		onchange,
		onRemove
	});

	const added = textFile('added.txt');
	selectFiles(container, [added]);

	await expect.poll(() => listItems(container)).toHaveLength(2);
	expect(onchange).toHaveBeenCalledWith([first, added]);

	listItems(container)[0].querySelector<HTMLButtonElement>('button')!.click();

	await expect.poll(() => listItems(container)).toHaveLength(1);
	expect(onRemove).toHaveBeenCalledWith(first);
	expect(listItems(container)[0].textContent).toContain('added.txt');
});

test('FileUploader - × は選ぶためのボタンの外にあり、キーボードで押せる', async () => {
	const { container } = await render(FileUploader, { value: textFile('a.txt') });

	const pickButton = container.querySelector<HTMLButtonElement>('button.file-uploader__button')!;
	expect(pickButton.querySelector('button')).toBeNull();

	const removeButton = listItems(container)[0].querySelector<HTMLButtonElement>('button')!;
	expect(removeButton.tabIndex).toBeGreaterThanOrEqual(0);
});

test('FileUploader - customStyle は枠線と背景を描く箱に当たる', async () => {
	const { container } = await render(FileUploader, {
		value: null,
		customStyle: 'border: none; border-radius: 0px'
	});

	const box = container.querySelector<HTMLElement>('[data-testid="file-uploader"]')!;
	const style = getComputedStyle(box);
	expect(style.borderTopStyle).toBe('none');
	expect(style.borderTopLeftRadius).toBe('0px');
});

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

const fileNames = (container: HTMLElement) =>
	listItems(container).map((item) => item.textContent?.replace('cancel', '').trim());

const spinnerIn = (item: HTMLElement) => item.querySelector('[data-testid="loading-spinner"]');

test('FileUploader - 複数で upload を渡すと、上げている項目にだけスピナーを出して × を消し、失敗したファイルを外す', async () => {
	const uploads = new Map<string, ReturnType<typeof deferred<unknown>>>();
	const upload = vi.fn((file: File) => {
		const pending = deferred<unknown>();
		uploads.set(file.name, pending);
		return pending.promise;
	});
	const onchange = vi.fn();
	const saved = textFile('saved.txt');
	const { container } = await render(FileUploader, {
		value: [saved],
		multiple: true,
		upload,
		onchange
	});

	const first = textFile('first.txt');
	const second = textFile('second.txt');
	selectFiles(container, [first, second]);
	await expect.poll(() => listItems(container)).toHaveLength(3);

	expect(upload).toHaveBeenCalledTimes(2);
	expect(onchange).toHaveBeenCalledTimes(1);
	expect(onchange).toHaveBeenCalledWith([saved, first, second]);
	expect(container.querySelector('[data-testid="file-uploader"]')).toHaveAttribute(
		'aria-busy',
		'true'
	);
	expect(listItems(container).map((item) => spinnerIn(item) !== null)).toEqual([false, true, true]);
	expect(
		listItems(container).map((item) => item.querySelector('.file-uploader__remove') !== null)
	).toEqual([true, false, false]);
	// 複数では、上げているあいだも選ぶボタンはそのまま使える
	expect(container.querySelector('button.file-uploader__button')).not.toHaveAttribute(
		'aria-disabled'
	);

	// 成功しても値は File のまま（戻り値は使わない）
	uploads.get('second.txt')!.resolve('ignored');
	await expect.poll(() => spinnerIn(listItems(container)[2])).toBeNull();
	expect(fileNames(container)).toEqual(['saved.txt', 'first.txt', 'second.txt']);

	uploads.get('first.txt')!.reject(new Error('failed'));
	await expect.poll(() => fileNames(container)).toEqual(['saved.txt', 'second.txt']);
	expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
	expect(container.querySelector('[data-testid="file-uploader"]')).not.toHaveAttribute('aria-busy');
	expect(onchange).toHaveBeenCalledTimes(1);
});

test('FileUploader - 単一で上げているあいだは選び直し・ドロップを受け付けず、失敗したら選ぶ前のファイルに戻す', async () => {
	const pending = deferred<unknown>();
	const upload = vi.fn(() => pending.promise);
	const onchange = vi.fn();
	const openPicker = vi.spyOn(HTMLInputElement.prototype, 'click');
	try {
		const previous = textFile('previous.txt');
		const { container } = await render(FileUploader, { value: previous, upload, onchange });

		selectFiles(container, [textFile('new.txt')]);
		await expect.poll(() => fileNames(container)).toEqual(['new.txt']);
		expect(spinnerIn(listItems(container)[0])).toBeInTheDocument();
		expect(container.querySelector('.file-uploader__remove')).toBeNull();

		const box = container.querySelector<HTMLElement>('[data-testid="file-uploader"]')!;
		const pickButton = box.querySelector<HTMLButtonElement>('button.file-uploader__button')!;
		expect(pickButton.disabled).toBe(false);
		expect(pickButton).toHaveAttribute('aria-disabled', 'true');
		expect(getComputedStyle(pickButton).cursor).toBe('wait');

		pickButton.click();
		pickButton.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		expect(openPicker).not.toHaveBeenCalled();
		const dataTransfer = new DataTransfer();
		dataTransfer.items.add(textFile('dropped.txt'));
		pickButton.dispatchEvent(
			new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer })
		);
		selectFiles(container, [textFile('another.txt')]);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(upload).toHaveBeenCalledTimes(1);
		expect(onchange).toHaveBeenCalledTimes(1);

		pending.reject(new Error('failed'));
		await expect.poll(() => fileNames(container)).toEqual(['previous.txt']);
		expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
		expect(container.querySelector('.file-uploader__remove')).toBeInTheDocument();
		expect(pickButton).not.toHaveAttribute('aria-disabled');
	} finally {
		openPicker.mockRestore();
	}
});

test('FileUploader - onRemove は待たない。Promise を返しても、× を押したらすぐ外す', async () => {
	const onRemove = vi.fn(() => new Promise<void>(() => {}));
	const a = textFile('a.txt');
	const { container } = await render(FileUploader, {
		value: [a, textFile('b.txt')],
		multiple: true,
		onRemove
	});

	listItems(container)[0].querySelector<HTMLButtonElement>('button')!.click();
	await expect.poll(() => fileNames(container)).toEqual(['b.txt']);
	expect(onRemove).toHaveBeenCalledWith(a);
	expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
});

test('FileUploader - remove: × で表示はすぐ消し、失敗したら、あいだに足したファイルがあっても元の位置に戻す', async () => {
	const removals: ReturnType<typeof deferred<unknown>>[] = [];
	const remove = vi.fn(() => {
		const pending = deferred<unknown>();
		removals.push(pending);
		return pending.promise;
	});
	const onRemove = vi.fn();
	const onchange = vi.fn();
	const b = textFile('b.txt');
	const { container } = await render(FileUploader, {
		value: [textFile('a.txt'), b, textFile('c.txt')],
		multiple: true,
		remove,
		onRemove,
		onchange
	});

	listItems(container)[1].querySelector<HTMLButtonElement>('button')!.click();
	await expect.poll(() => fileNames(container)).toEqual(['a.txt', 'c.txt']);
	expect(container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
	expect(remove).toHaveBeenCalledWith(b);
	expect(onRemove).toHaveBeenCalledWith(b);

	selectFiles(container, [textFile('d.txt')]);
	await expect.poll(() => fileNames(container)).toEqual(['a.txt', 'c.txt', 'd.txt']);

	removals[0].reject(new Error('failed'));
	await expect.poll(() => fileNames(container)).toEqual(['a.txt', 'b.txt', 'c.txt', 'd.txt']);
	expect(onRemove).toHaveBeenCalledTimes(1);
	expect(onchange).toHaveBeenCalledTimes(1);
});

test('FileUploader - remove: 失敗して戻すとき、利用側が外から書き換えた値を上書きしない', async () => {
	const pending = deferred<unknown>();
	const a = textFile('a.txt');
	const screen = await render(FileUploader, {
		value: [a, textFile('b.txt')],
		multiple: true,
		remove: () => pending.promise
	});
	const { container } = screen;

	listItems(container)[1].querySelector<HTMLButtonElement>('button')!.click();
	await expect.poll(() => fileNames(container)).toEqual(['a.txt']);
	await screen.rerender({ value: [a, textFile('c.txt')] });
	await expect.poll(() => fileNames(container)).toEqual(['a.txt', 'c.txt']);

	pending.reject(new Error('failed'));
	await expect.poll(() => fileNames(container)).toEqual(['a.txt', 'b.txt', 'c.txt']);
});

test('FileUploader - 単一で remove が終わる前に選んだファイルは、remove が終わってから上げる。remove が失敗しても選んだほうを残す', async () => {
	const removal = deferred<unknown>();
	const uploading = deferred<unknown>();
	const calls: string[] = [];
	const remove = vi.fn(() => {
		calls.push('remove');
		return removal.promise;
	});
	const upload = vi.fn(() => {
		calls.push('upload');
		return uploading.promise;
	});
	const { container } = await render(FileUploader, {
		value: textFile('old.txt'),
		remove,
		upload
	});

	listItems(container)[0].querySelector<HTMLButtonElement>('button')!.click();
	await expect.poll(() => listItems(container)).toHaveLength(0);

	selectFiles(container, [textFile('new.txt')]);
	await expect.poll(() => fileNames(container)).toEqual(['new.txt']);
	expect(spinnerIn(listItems(container)[0])).toBeInTheDocument();
	await new Promise((resolve) => setTimeout(resolve, 50));
	expect(upload).not.toHaveBeenCalled();

	removal.reject(new Error('failed'));
	await expect.poll(() => upload.mock.calls.length).toBe(1);
	expect(calls).toEqual(['remove', 'upload']);
	expect(fileNames(container)).toEqual(['new.txt']);

	uploading.resolve(undefined);
	await expect.poll(() => container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
	expect(fileNames(container)).toEqual(['new.txt']);
});

test('FileUploader - 単一で remove が失敗したら、空のままなら消したファイルを戻す', async () => {
	const pending = deferred<unknown>();
	const { container } = await render(FileUploader, {
		value: textFile('old.txt'),
		remove: () => pending.promise
	});

	listItems(container)[0].querySelector<HTMLButtonElement>('button')!.click();
	await expect.poll(() => listItems(container)).toHaveLength(0);
	pending.reject(new Error('failed'));
	await expect.poll(() => fileNames(container)).toEqual(['old.txt']);
});

test('FileUploader - disabled: 選ぶボタンと input を disabled にし、選ぶ・ドロップ・× を受け付けず、ほかの入力の部品と同じく薄くする', async () => {
	const theme = document.createElement('style');
	theme.textContent = themeVariables;
	document.head.appendChild(theme);
	const onchange = vi.fn();
	const onfocus = vi.fn();
	const openPicker = vi.spyOn(HTMLInputElement.prototype, 'click');
	try {
		const { container } = await render(FileUploader, {
			value: [textFile('a.txt')],
			multiple: true,
			disabled: true,
			onchange,
			onfocus
		});

		const box = container.querySelector<HTMLElement>('[data-testid="file-uploader"]')!;
		expect(box).toHaveClass('file-uploader--disabled');
		expect(getComputedStyle(box).opacity).toBe('0.5');
		expect(getComputedStyle(box).cursor).toBe('not-allowed');

		const pickButton = box.querySelector<HTMLButtonElement>('button.file-uploader__button')!;
		expect(pickButton.disabled).toBe(true);
		expect(getComputedStyle(pickButton).cursor).toBe('not-allowed');
		expect(box.querySelector<HTMLInputElement>('input[type="file"]')!.disabled).toBe(true);
		pickButton.focus();
		expect(document.activeElement).not.toBe(pickButton);
		expect(onfocus).not.toHaveBeenCalled();

		expect(box.querySelector('.file-uploader__remove')).toBeNull();

		pickButton.click();
		expect(openPicker).not.toHaveBeenCalled();
		const dataTransfer = new DataTransfer();
		dataTransfer.items.add(textFile('dropped.txt'));
		pickButton.dispatchEvent(
			new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer })
		);
		selectFiles(container, [textFile('b.txt')]);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(onchange).not.toHaveBeenCalled();
		expect(fileNames(container)).toEqual(['a.txt']);
	} finally {
		openPicker.mockRestore();
		theme.remove();
	}
});

test('FileUploader - disabled: 途中の upload と remove は止めず、終われば結果を映す', async () => {
	const uploading = deferred<unknown>();
	const removal = deferred<unknown>();
	const screen = await render(FileUploader, {
		value: [textFile('saved.txt')],
		multiple: true,
		upload: () => uploading.promise,
		remove: () => removal.promise
	});
	const { container } = screen;

	const added = textFile('new.txt');
	selectFiles(container, [added]);
	await expect.poll(() => fileNames(container)).toEqual(['saved.txt', 'new.txt']);
	const saved = listItems(container)[0];
	saved.querySelector<HTMLButtonElement>('button')!.click();
	await expect.poll(() => fileNames(container)).toEqual(['new.txt']);

	// rerender は最初の props を当て直すので、いまの値も渡す（実際の利用では bind:value で保たれる）
	await screen.rerender({ value: [added], disabled: true });
	expect(spinnerIn(listItems(container)[0])).toBeInTheDocument();

	uploading.resolve(undefined);
	await expect.poll(() => container.querySelector('[data-testid="loading-spinner"]')).toBeNull();
	removal.reject(new Error('failed'));
	await expect.poll(() => fileNames(container)).toEqual(['saved.txt', 'new.txt']);
	expect(container.querySelector('.file-uploader__remove')).toBeNull();
});

test('FileUploader - 大きすぎるファイルは onError にファイル・理由・文言を渡して外し、残りは加える。部品はエラーを表示しない', async () => {
	const onError = vi.fn();
	const onchange = vi.fn();
	const { container } = await render(FileUploader, {
		value: [],
		multiple: true,
		maxFileSize: 4,
		onError,
		onchange
	});
	const box = container.querySelector<HTMLElement>('[data-testid="file-uploader"]')!;

	const big = new File(['123456789'], 'big.txt', { type: 'text/plain' });
	const small = textFile('small.txt');
	selectFiles(container, [big, small]);

	await expect.poll(() => fileNames(container)).toEqual(['small.txt']);
	expect(onError).toHaveBeenCalledTimes(1);
	expect(onError).toHaveBeenCalledWith({
		file: big,
		reason: 'too-large',
		message: t('fileUploader.maxFileSizeError', { maxSize: (4 / 1024 / 1024).toFixed(1) })
	});
	expect(onchange).toHaveBeenCalledWith([small]);

	// 赤い行も読み上げの要素も足さない
	expect(container.querySelector('[role="alert"]')).toBeNull();

	// すべて外れたときは onchange を呼ばず、高さも変わらない
	await screenSettled();
	const heightBefore = box.getBoundingClientRect().height;
	selectFiles(container, [new File(['123456789'], 'big2.txt', { type: 'text/plain' })]);
	await expect.poll(() => onError.mock.calls.length).toBe(2);
	expect(onchange).toHaveBeenCalledTimes(1);
	await screenSettled();
	expect(box.getBoundingClientRect().height).toBe(heightBefore);
	expect(container.querySelector('[role="alert"]')).toBeNull();
});

const screenSettled = () => new Promise((resolve) => requestAnimationFrame(resolve));
