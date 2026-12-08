import { test, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ImageUploaderTile from '#lib/sharedComponents/ImageUploaderTile.svelte';

const sampleImageUrl = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="teal"/></svg>'
)}`;

const tileOf = (container: HTMLElement) =>
	container.querySelector<HTMLElement>('[data-testid="image-uploader-tile"]')!;

test('ImageUploaderTile - 画像が無いときは、アイコンと placeholder を出す', async () => {
	const { container } = await render(ImageUploaderTile, { placeholder: 'Drop here' });

	const tile = tileOf(container);
	expect(tile).not.toHaveClass('image-uploader-tile--has-image');
	expect(tile.querySelector('.image-uploader-tile__description')?.textContent).toContain(
		'Drop here'
	);
	expect(tile.querySelector('img')).toBeNull();
});

test('ImageUploaderTile - src を渡すと画像だけを出し、アイコンは出さない', async () => {
	const { container } = await render(ImageUploaderTile, { src: sampleImageUrl });

	const tile = tileOf(container);
	expect(tile).toHaveClass('image-uploader-tile--has-image');
	expect(tile.querySelector('img')).toHaveAttribute('src', sampleImageUrl);
	expect(tile.querySelector('.image-uploader-tile__description')).toBeNull();
});

test('ImageUploaderTile - file を渡すと一時 URL で出し、外したときに解放する', async () => {
	const revoke = vi.spyOn(URL, 'revokeObjectURL');
	const file = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'a.svg', {
		type: 'image/svg+xml'
	});
	const { container, unmount } = await render(ImageUploaderTile, { file });

	const src = tileOf(container).querySelector('img')!.getAttribute('src')!;
	expect(src).toMatch(/^blob:/);

	unmount();
	expect(revoke).toHaveBeenCalledWith(src);
	revoke.mockRestore();
});

test('ImageUploaderTile - pickButton を渡すと中身をボタンにし、属性を当てる', async () => {
	const onclick = vi.fn();
	const { container } = await render(ImageUploaderTile, {
		pickButton: { onclick, 'aria-label': 'Choose image' }
	});

	const button = tileOf(container).querySelector<HTMLButtonElement>(
		'button.image-uploader-tile__button'
	)!;
	expect(button).toHaveAttribute('aria-label', 'Choose image');
	button.click();
	expect(onclick).toHaveBeenCalledTimes(1);
});

test('ImageUploaderTile - onRemove を渡すと、画像があるときだけ × を出す', async () => {
	const onRemove = vi.fn();
	const empty = await render(ImageUploaderTile, { onRemove });
	expect(tileOf(empty.container).querySelector('.image-uploader-tile__remove')).toBeNull();

	const withImage = await render(ImageUploaderTile, { src: sampleImageUrl, onRemove });
	withImage.container
		.querySelector<HTMLButtonElement>('.image-uploader-tile__remove button')!
		.click();
	expect(onRemove).toHaveBeenCalledTimes(1);
});

test('ImageUploaderTile - customStyle はタイルに当たり、画像はタイルの形で切り取る', async () => {
	const { container } = await render(ImageUploaderTile, {
		src: sampleImageUrl,
		customStyle: 'border: none; border-radius: 0px'
	});

	const tile = tileOf(container);
	expect(getComputedStyle(tile).borderTopStyle).toBe('none');
	const clip = tile.querySelector<HTMLElement>('.image-uploader-tile__image-clip')!;
	expect(getComputedStyle(clip).borderTopLeftRadius).toBe('0px');
	expect(getComputedStyle(clip).overflow).toBe('hidden');
});
