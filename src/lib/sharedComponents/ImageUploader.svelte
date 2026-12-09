<!-- ImageUploader.svelte -->

<script lang="ts">
	import { tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { t } from '#lib/models/i18n/i18n';
	import { announceToScreenReader } from '#lib/utils/accessibility';
	import {
		CropTooLargeError,
		cropImageFile,
		isCroppableType,
		type CropRect
	} from '#lib/utils/imageCrop';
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
		croppable = false,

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
	let rootRef: HTMLDivElement;
	let isHover: boolean = $state(false);
	/** croppable: 調整を待っている画像。先頭を調整し、適用か取り消しで次へ進む */
	let cropQueue: File[] = $state([]);
	/** croppable: 適用した画像を切り抜いているあいだ */
	let isCropSaving = $state(false);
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

	// disabled になったら、調整中の画像は取り消す（選ぶ前の状態に戻す）
	$effect(() => {
		if (disabled && cropQueue.length > 0 && !isCropSaving) cropQueue = [];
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

	const tooLargeError = (file: File): UploaderError => ({
		file,
		reason: 'too-large',
		message: t('imageUploader.fileSizeExceeded', {
			maxSize: (maxFileSize / 1024 / 1024).toFixed(1)
		})
	});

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

		if (file.size > maxFileSize) return tooLargeError(file);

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

		// croppable では、切り抜ける画像は調整を待つ列に入れ、適用したときに加える。GIF・SVG はそのまま加える。
		// 調整中に届いた画像は、複数なら列のうしろに加え、単一なら調整中の画像と差し替えて初めからやり直す
		// （GIF・SVG なら調整を終え、その画像をそのまま加える）
		const accepted = multiple ? validFiles : validFiles.slice(0, 1);
		const toCrop = croppable ? accepted.filter((file) => isCroppableType(file.type)) : [];
		const direct = accepted.filter((file) => !toCrop.includes(file));
		const hadFocus = rootRef?.contains(document.activeElement) ?? false;
		const endsCropping = !multiple && accepted.length > 0 && cropQueue.length > 0;
		if (endsCropping) cropQueue = [];
		addFiles(direct);
		if (toCrop.length > 0) cropQueue = [...cropQueue, ...toCrop];
		if (endsCropping && cropQueue.length === 0 && hadFocus) void focusPickButton();

		if (fileInputRef) {
			fileInputRef.value = '';
		}
	};

	/** 選んだ（調整した）ファイルを値に加え、onchange で知らせ、upload に渡す */
	const addFiles = (files: File[]) => {
		if (files.length === 0) return;
		if (multiple) {
			const nextValue = [...items, ...files];
			value = nextValue;
			(onchange as (value: ImageUploaderItem[]) => void)(nextValue);
			files.forEach((file) => void uploadFile(file, undefined));
		} else {
			const previous = items[0] ?? null;
			const nextValue = files[0];
			value = nextValue;
			(onchange as (value: ImageUploaderItem | null) => void)(nextValue);
			void uploadFile(nextValue, previous);
		}
	};

	// 調整を終えたら次の画像へ進む。列が空になったら、フォーカスを選ぶボタンに戻す（調整のタイルは消えるので）
	const finishCropItem = async () => {
		const hadFocus = rootRef?.contains(document.activeElement) ?? false;
		cropQueue = cropQueue.slice(1);
		if (cropQueue.length > 0 || !hadFocus) return;
		await focusPickButton();
	};

	const focusPickButton = async () => {
		await tick();
		rootRef?.querySelector<HTMLButtonElement>('.image-uploader-tile__button')?.focus();
	};

	// 見えている範囲で切り抜いて加える。切り抜けなかったら、元のファイルも加えず onError で知らせる
	const applyCrop = async (rect: CropRect) => {
		const file = cropQueue[0];
		if (!file || isCropSaving) return;
		isCropSaving = true;
		let cropped: File | null;
		let failure: unknown;
		try {
			// 書き直すと元より大きくなることがあるので、maxFileSize に収める（超えたときだけ品質を下げる。画素数は縮めない）
			cropped = await cropImageFile(file, rect, maxFileSize);
		} catch (error) {
			failure = error;
			cropped = null;
		} finally {
			isCropSaving = false;
		}
		// 切り抜いているあいだに reset で列が消えていたら加えない（disabled になっても、進んでいる切り抜きは止めず加える）
		if (cropQueue[0] !== file) return;
		// 作れなかったら、元のファイルも加えず、onError で知らせてその画像の調整を終える。
		// 品質を下げても収まらない・書き出せないときは大きすぎたとき、読み込めないときは扱えない種類のときと同じ知らせにする
		if (cropped) addFiles([cropped]);
		else
			onError(
				failure instanceof CropTooLargeError
					? tooLargeError(file)
					: {
							file,
							reason: 'unsupported-type',
							message: t('imageUploader.unsupportedFileFormat')
						}
			);
		await finishCropItem();
	};

	// 取り消したら、その画像は加えない（単一なら選ぶ前の画像のまま）
	const cancelCrop = () => {
		if (isCropSaving) return;
		void finishCropItem();
	};

	// 調整する画像を読み込めなかったら、切り抜けなかったときと同じく、加えずに onError で知らせ、その画像の調整を終える
	const failCropLoad = () => {
		const file = cropQueue[0];
		if (!file || isCropSaving) return;
		onError({
			file,
			reason: 'unsupported-type',
			message: t('imageUploader.unsupportedFileFormat')
		});
		void finishCropItem();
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
		cropQueue = [];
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
	const isBusy = $derived(items.some((item) => busyItems.has(item)) || isCropSaving);
	// 選ぶためのタイル: 単一なら画像があってもこのタイル、複数なら末尾の「追加」のタイル
	const pickItem = $derived(!multiple && hasImage ? items[0] : undefined);
	// 調整した画像を切り抜いているあいだも受け付けない（調整中は受け付け、列に加えるか差し替える）
	const cropFile = $derived(cropQueue[0]);
	const isPickBlocked = $derived(
		(pickItem !== undefined && busyItems.has(pickItem)) || isCropSaving
	);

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

{#snippet cropTile(file: File)}
	<ImageUploaderTile
		{file}
		{placeholder}
		id={id ? `${id}-crop` : undefined}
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
		loading={isCropSaving}
		cropping
		onCropApply={(rect) => void applyCrop(rect)}
		onCropCancel={cancelCrop}
		onCropLoadError={failCropLoad}
		onCropDrop={disabled || isPickBlocked ? undefined : handleFileChange}
	/>
{/snippet}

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
	bind:this={rootRef}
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
	<!-- 調整中の画像は、加わる位置（単一なら選ぶタイルの代わり、複数なら追加のタイルの前）に出す -->
	{#if cropFile}
		{#key cropFile}
			{@render cropTile(cropFile)}
		{/key}
	{/if}
	{#if multiple || !cropFile}
		{@render tile(pickItem, 0, true)}
	{/if}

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
