<!-- ImageUploader.svelte -->

<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { t } from '#lib/models/i18n/i18n';
	import { announceToScreenReader } from '#lib/utils/accessibility';
	import { insertInOriginalOrder } from '#lib/utils/uploaderValue';
	import ImageUploaderTile from './ImageUploaderTile.svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type {
		ImageUploaderItem,
		ImageUploaderProps,
		UploaderError
	} from '#lib/models/uploader/uploader.types';

	// =========================================================================
	// Props, States & Constants
	// =========================================================================

	let {
		// 基本プロパティ
		value = $bindable(),
		multiple = false,
		maxFileSize = 5 * 1024 * 1024,
		placeholder = '',

		// HTML属性系
		id = `image-uploader-${Math.random().toString(36).substring(2, 15)}`,
		accept = '.jpg,.jpeg,.png,.gif,.webp,.svg',

		// スタイル/レイアウト
		width = '120px',
		height = '120px',
		aspectRatio,
		rounded = false,
		customStyle,

		// アイコン系
		icon = 'add_photo_alternate',
		iconSize = 32,
		iconFilled = false,
		iconWeight = 300,
		iconGrade = 0,
		iconOpticalSize = iconSize,
		iconVariant = 'outlined',
		removeFileAriaLabel = t('imageUploader.removeFile'),

		// 状態/動作
		previewAdaptive = false,
		disabled = false,

		// 入力イベント
		onchange = () => {}, // No params for type inference
		onRemove = () => {}, // No params for type inference
		onError = () => {}, // No params for type inference
		upload,
		remove,

		// フォーカスイベント
		onfocus = () => {}, // No params for type inference
		onblur = () => {}, // No params for type inference

		// キーボードイベント
		onkeydown = () => {}, // No params for type inference
		onkeyup = () => {}, // No params for type inference

		// マウスイベント
		onmouseenter = () => {}, // No params for type inference
		onmouseleave = () => {}, // No params for type inference

		// タッチイベント
		ontouchstart = () => {}, // No params for type inference
		ontouchend = () => {}, // No params for type inference

		// ポインターイベント
		onpointerenter = () => {}, // No params for type inference
		onpointerleave = () => {} // No params for type inference
	}: ImageUploaderProps = $props();

	let fileInputRef: HTMLInputElement;
	let isHover: boolean = $state(false);
	/** upload が終わるのを待っている画像 */
	const busyItems = new SvelteSet<ImageUploaderItem>();
	/** まだ終わっていない remove（単一では、これが終わってから upload を呼ぶ） */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- upload を始めるときに読むだけで、表示には使わないので反応性は要らない
	const pendingRemovals = new Set<Promise<unknown>>();
	/** 上げ終わって URL に差し替えたファイル。消すのに失敗して戻すとき、消す前の並びの File を URL に読み替える */
	const uploadedUrls = new WeakMap<File, string>();

	// =========================================================================
	// Effects
	// =========================================================================
	$effect(() => {
		const files = items.filter((item): item is File => item instanceof File);
		if (files.length > 0) {
			const fileCount = files.length;
			const fileNames = files.map((file) => file.name).join(', ');
			announceToScreenReader(
				`${fileCount} image${fileCount > 1 ? 's' : ''} selected: ${fileNames}`
			);
		}
	});

	// =========================================================================
	// Methods
	// =========================================================================
	// 単一で、いまの画像を上げているあいだは、選び直しとドロップを受け付けない
	// disabled のあいだは、選ぶ・ドロップ・× と、利用側へのイベントの知らせを止める（Input と同じ）
	const handleClick = () => {
		if (disabled || isPickBlocked) return;
		fileInputRef?.click();
	};

	const handleFocus = (event: FocusEvent) => {
		if (disabled) return;
		onfocus?.(event);
	};

	const handleBlur = (event: FocusEvent) => {
		if (disabled) return;
		onblur?.(event);
	};

	const handleKeyDown = (event: KeyboardEvent) => {
		if (disabled) return;
		onkeydown?.(event);
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			handleClick();
		}
	};

	const handleKeyUp = (event: KeyboardEvent) => {
		if (disabled) return;
		onkeyup?.(event);
	};

	const handleMouseEnter = (event: MouseEvent) => {
		if (disabled) return;
		onmouseenter?.(event);
	};

	const handleMouseLeave = (event: MouseEvent) => {
		if (disabled) return;
		onmouseleave?.(event);
	};

	const handleTouchStart = (event: TouchEvent) => {
		if (disabled) return;
		ontouchstart?.(event);
	};

	const handleTouchEnd = (event: TouchEvent) => {
		if (disabled) return;
		ontouchend?.(event);
	};

	const handlePointerEnter = (event: PointerEvent) => {
		if (disabled) return;
		onpointerenter?.(event);
	};

	const handlePointerLeave = (event: PointerEvent) => {
		if (disabled) return;
		onpointerleave?.(event);
	};

	// 受け付けないファイルなら、その理由と、そのまま出せる文言を返す
	const findError = (file: File): UploaderError | null => {
		// サポートされる画像タイプ
		const supportedTypes = [
			'image/jpeg',
			'image/jpg',
			'image/png',
			'image/gif',
			'image/webp',
			'image/svg+xml'
		];

		if (!supportedTypes.includes(file.type)) {
			return {
				file,
				reason: 'unsupported-type',
				message: t('imageUploader.unsupportedFileFormat')
			};
		}

		if (file.size > maxFileSize) {
			return {
				file,
				reason: 'too-large',
				message: t('imageUploader.fileSizeExceeded', {
					maxSize: (maxFileSize / 1024 / 1024).toFixed(1)
				})
			};
		}

		return null;
	};

	// ダイアログとドロップで届いた FileList は配列に移してから値にする
	const handleFileChange = (fileList: FileList | null) => {
		if (!fileList || disabled || isPickBlocked) return;

		// 受け付けないファイルは、1 つずつ onError で知らせて外し、残りはそのまま加える。表示は利用側に任せる
		const validFiles = Array.from(fileList).filter((file) => {
			const error = findError(file);
			if (error) onError(error);
			return !error;
		});

		if (validFiles.length > 0) {
			if (multiple) {
				const nextValue = [...items, ...validFiles];
				value = nextValue;
				(onchange as (value: ImageUploaderItem[]) => void)(nextValue);
				validFiles.forEach((file) => void uploadFile(file, undefined));
			} else {
				const previous = items[0] ?? null;
				const nextValue = validFiles[0];
				value = nextValue;
				(onchange as (value: ImageUploaderItem | null) => void)(nextValue);
				void uploadFile(nextValue, previous);
			}
		}

		if (fileInputRef) {
			fileInputRef.value = '';
		}
	};

	/** 値の中の 1 つを差し替える（next が undefined なら取り除く）。もう値に無ければ何もしない */
	const replaceItem = (target: ImageUploaderItem, next: ImageUploaderItem | null | undefined) => {
		if (!items.includes(target)) return;
		if (multiple) {
			value =
				next === undefined || next === null
					? items.filter((item) => item !== target)
					: items.map((item) => (item === target ? next : item));
		} else {
			value = next ?? null;
		}
	};

	/** 画像を先に読み込んでおく。選んだ画像から URL に差し替えるとき、空白を挟まない */
	const preload = async (url: string) => {
		const image = new Image();
		image.src = url;
		await image.decode().catch(() => undefined);
	};

	// upload が渡されていれば、選んだファイルをその場で上げる。上げているあいだはそのタイルにスピナーを出し、
	// 終われば値の中のファイルを URL に差し替える。失敗したら選ぶ前に戻す（知らせるのは利用側）。
	// 単一では、前の画像を消す remove が終わってから上げ、サーバーに届く順を「消す → 置く」にする
	const uploadFile = async (file: File, previous: ImageUploaderItem | null | undefined) => {
		if (!upload) return;

		busyItems.add(file);
		try {
			if (!multiple) await Promise.allSettled([...pendingRemovals]);
			const url = await upload(file);
			await preload(url);
			uploadedUrls.set(file, url);
			replaceItem(file, url);
		} catch {
			replaceItem(file, previous);
		} finally {
			busyItems.delete(file);
		}
	};

	// × を押したら、すぐ値から外して onRemove で知らせる。remove が渡されていれば裏で呼び、
	// 失敗したら外したものを戻す（知らせるのは利用側）
	const removeItem = (index: number) => {
		const removed = items[index];
		if (disabled || removed === undefined || isItemBusy(removed)) return;

		const snapshot = [...items];
		value = multiple ? items.filter((_, i) => i !== index) : null;
		onRemove(removed);
		if (!remove) return;

		const pending = new Promise<unknown>((resolve) => resolve(remove(removed)));
		pendingRemovals.add(pending);
		void pending
			.catch(() => restoreItem(removed, snapshot))
			.finally(() => pendingRemovals.delete(pending));
	};

	// 消すのに失敗したものを戻す。値はいまの値から作り、利用側があとから書き換えた値を上書きしない。
	// 単一では、空のままのときだけ戻す（あいだに選んだ画像や、外から入った値を残す）
	const restoreItem = (item: ImageUploaderItem, snapshot: ImageUploaderItem[]) => {
		if (items.includes(item)) return;
		if (multiple) {
			const order = snapshot.map((entry) =>
				entry instanceof File ? (uploadedUrls.get(entry) ?? entry) : entry
			);
			value = insertInOriginalOrder(items, item, order);
		} else if (items.length === 0) {
			value = item;
		}
	};

	export const reset = () => {
		if (fileInputRef) {
			fileInputRef.value = '';
			value = multiple ? [] : null;
		}
	};

	// =========================================================================
	// $derived
	// =========================================================================
	const items: ImageUploaderItem[] = $derived(Array.isArray(value) ? value : value ? [value] : []);
	// 同じ URL が複数あっても each のキーが重ならないようにする
	const itemKeys = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- 派生値の計算の中だけで使う一時的な Map で、反応性は要らない
		const counts = new Map<ImageUploaderItem, number>();
		return items.map((item) => {
			const count = counts.get(item) ?? 0;
			counts.set(item, count + 1);
			return count === 0 ? item : `${typeof item === 'string' ? item : item.name}\u0000${count}`;
		});
	});
	const hasImage = $derived(items.length > 0);
	// 上げている画像（タイルごと）
	const isItemBusy = (item: ImageUploaderItem) => busyItems.has(item);
	const isBusy = $derived(items.some((item) => busyItems.has(item)));
	// 選ぶためのタイル: 単一なら画像があってもこのタイル、複数なら末尾の「追加」のタイル
	const pickItem = $derived(!multiple && hasImage ? items[0] : undefined);
	const isPickBlocked = $derived(pickItem !== undefined && busyItems.has(pickItem));

	const pickButton: HTMLButtonAttributes = $derived({
		onclick: handleClick,
		onfocus: handleFocus,
		onblur: handleBlur,
		onkeydown: handleKeyDown,
		onkeyup: handleKeyUp,
		onmouseenter: handleMouseEnter,
		onmouseleave: handleMouseLeave,
		ontouchstart: handleTouchStart,
		ontouchend: handleTouchEnd,
		onpointerenter: handlePointerEnter,
		onpointerleave: handlePointerLeave,
		ondragover: (event) => {
			event.stopPropagation();
			event.preventDefault();
			isHover = !disabled && !isPickBlocked;
		},
		ondragleave: (event) => {
			event.stopPropagation();
			event.preventDefault();
			isHover = false;
		},
		ondrop: (event) => {
			event.stopPropagation();
			event.preventDefault();
			isHover = false;
			const fileList = event.dataTransfer?.files;
			if (fileList) {
				handleFileChange(fileList);
			}
		},
		'aria-label': t('imageUploader.uploadImage'),
		'aria-disabled': isPickBlocked ? 'true' : undefined
	});
</script>

{#snippet tile(item: ImageUploaderItem | undefined, index: number, isPicker: boolean)}
	<ImageUploaderTile
		file={item instanceof File ? item : undefined}
		src={typeof item === 'string' ? item : undefined}
		{placeholder}
		id={id && item !== undefined ? `${id}-preview-${index}` : undefined}
		pickButton={isPicker ? pickButton : undefined}
		{width}
		{height}
		{aspectRatio}
		{rounded}
		{customStyle}
		{previewAdaptive}
		{icon}
		{iconSize}
		{iconFilled}
		{iconWeight}
		{iconGrade}
		{iconOpticalSize}
		{iconVariant}
		isDragOver={isPicker && isHover}
		loading={item !== undefined && isItemBusy(item)}
		{disabled}
		{removeFileAriaLabel}
		onRemove={item !== undefined ? () => removeItem(index) : undefined}
	/>
{/snippet}

<div
	class="image-uploader"
	class:image-uploader--multiple={multiple}
	class:image-uploader--disabled={disabled}
	aria-busy={isBusy ? 'true' : undefined}
	data-testid="image-uploader"
>
	{#if multiple}
		{#each items as item, index (itemKeys[index])}
			{@render tile(item, index, false)}
		{/each}
	{/if}
	{@render tile(pickItem, 0, true)}

	<input
		bind:this={fileInputRef}
		{disabled}
		{accept}
		{multiple}
		class="image-uploader__input"
		{id}
		type="file"
		onchange={(event) => {
			const target = event.target as HTMLInputElement;
			if (target.files && target.files.length > 0) {
				handleFileChange(target.files);
			}
		}}
	/>
</div>

<style lang="scss">
	@use '#lib/assets/styles/component-base' as base;

	@include base.box-sizing;

	.image-uploader {
		position: relative;
		width: 100%;
	}

	.image-uploader--multiple {
		display: flex;
		flex-wrap: wrap;
		gap: var(--svelte-ui-image-uploader-preview-gap);
	}

	/* disabled: ほかの入力の部品と同じく、全体を薄くし、カーソルで押せないことを示す */
	.image-uploader--disabled {
		opacity: var(--svelte-ui-input-disabled-opacity);
		cursor: not-allowed;
	}

	.image-uploader__input {
		display: none;
	}
</style>
