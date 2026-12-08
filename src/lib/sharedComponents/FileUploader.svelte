<!-- FileUploader.svelte -->

<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import Icon from './Icon.svelte';
	import IconButton from './IconButton.svelte';
	import LoadingSpinner from './LoadingSpinner.svelte';
	import { announceToScreenReader } from '#lib/utils/accessibility';
	import { insertInOriginalOrder } from '#lib/utils/uploaderValue';
	import { getStyleFromNumber } from '#lib/utils/style';
	import { t } from '#lib/models/i18n/i18n';
	import type { FileUploaderProps, UploaderError } from '#lib/models/uploader/uploader.types';

	// =========================================================================
	// Props, States & Constants
	// =========================================================================

	let {
		// 基本プロパティ
		value = $bindable(),
		multiple = false,
		maxFileSize = 5 * 1024 * 1024,
		placeholder = t('fileUploader.placeholder'),

		// HTML属性系
		id = `file-uploader-${Math.random().toString(36).substring(2, 15)}`,
		accept = '',

		// スタイル/レイアウト
		width = undefined,
		height = undefined,
		rounded = false,
		customStyle,

		// 状態/動作
		disabled = false,
		upload,
		remove,

		// アイコン系
		icon = 'upload',
		iconSize = 32,
		iconFilled = false,
		iconWeight = 300,
		iconGrade = 0,
		iconOpticalSize = iconSize,
		iconVariant = 'outlined',
		removeFileAriaLabel = t('fileUploader.removeFile'),

		// 入力イベント
		onchange = () => {}, // No params for type inference
		onRemove = () => {}, // No params for type inference
		onError = () => {}, // No params for type inference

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
	}: FileUploaderProps = $props();

	let dropAreaRef: HTMLButtonElement;
	let fileInputRef: HTMLInputElement;
	let isHover: boolean = $state(false);
	/** upload が終わるのを待っているファイル */
	const busyFiles = new SvelteSet<File>();
	/** まだ終わっていない remove（単一では、これが終わってから upload を呼ぶ） */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- upload を始めるときに読むだけで、表示には使わないので反応性は要らない
	const pendingRemovals = new Set<Promise<unknown>>();

	// =========================================================================
	// Effects
	// =========================================================================
	$effect(() => {
		if (files.length > 0) {
			const fileCount = files.length;
			const fileNames = files.map((file) => file.name).join(', ');
			announceToScreenReader(`${fileCount} file${fileCount > 1 ? 's' : ''} selected: ${fileNames}`);
		}
	});

	// =========================================================================
	// Methods
	// =========================================================================
	// 単一で、いまのファイルを上げているあいだは、選び直しとドロップを受け付けない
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

	/** 値の中の 1 つを差し替える（next が null か undefined なら取り除く）。もう値に無ければ何もしない */
	const replaceFile = (target: File, next: File | null | undefined) => {
		if (!files.includes(target)) return;
		if (multiple) {
			value = next
				? files.map((file) => (file === target ? next : file))
				: files.filter((file) => file !== target);
		} else {
			value = next ?? null;
		}
	};

	// upload が渡されていれば、選んだファイルをその場で上げる。上げているあいだはその項目にスピナーを出す。
	// 値は File のままで、upload の戻り値は使わない。失敗したら選ぶ前に戻す（知らせるのは利用側）。
	// 単一では、前のファイルを消す remove が終わってから上げ、サーバーに届く順を「消す → 置く」にする
	const uploadFile = async (file: File, previous: File | null | undefined) => {
		if (!upload) return;

		busyFiles.add(file);
		try {
			if (!multiple) await Promise.allSettled([...pendingRemovals]);
			await upload(file);
		} catch {
			replaceFile(file, previous);
		} finally {
			busyFiles.delete(file);
		}
	};

	// × を押したら、すぐ値から外して onRemove で知らせる。remove が渡されていれば裏で呼び、
	// 失敗したら外したものを戻す（知らせるのは利用側）
	const removeFile = (index: number) => {
		const removed = files[index];
		if (disabled || !removed || busyFiles.has(removed)) return;

		const snapshot = [...files];
		value = multiple ? files.filter((_, i) => i !== index) : null;
		onRemove(removed);
		if (!remove) return;

		const pending = new Promise<unknown>((resolve) => resolve(remove(removed)));
		pendingRemovals.add(pending);
		void pending
			.catch(() => restoreFile(removed, snapshot))
			.finally(() => pendingRemovals.delete(pending));
	};

	// 消すのに失敗したものを戻す。値はいまの値から作り、利用側があとから書き換えた値を上書きしない。
	// 単一では、空のままのときだけ戻す（あいだに選んだファイルや、外から入った値を残す）
	const restoreFile = (file: File, snapshot: File[]) => {
		if (files.includes(file)) return;
		if (multiple) {
			value = insertInOriginalOrder(files, file, snapshot);
		} else if (files.length === 0) {
			value = file;
		}
	};

	// 受け付けないファイルなら、その理由と、そのまま出せる文言を返す（種類は accept でダイアログを絞るだけで、ここでは見ない）
	const findError = (file: File): UploaderError | null => {
		if (file.size > maxFileSize) {
			return {
				file,
				reason: 'too-large',
				message: t('fileUploader.maxFileSizeError', {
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
				const nextValue = [...files, ...validFiles];
				value = nextValue;
				(onchange as (value: File[]) => void)(nextValue);
				validFiles.forEach((file) => void uploadFile(file, undefined));
			} else {
				const previous = files[0] ?? null;
				const nextValue = validFiles[0];
				value = nextValue;
				(onchange as (value: File | null) => void)(nextValue);
				void uploadFile(nextValue, previous);
			}
		}

		if (fileInputRef) {
			fileInputRef.value = '';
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
	const files: File[] = $derived(Array.isArray(value) ? value : value ? [value] : []);
	const widthStyle = $derived(getStyleFromNumber(width) || '100%');
	const heightStyle = $derived(getStyleFromNumber(height));
	const isBusy = $derived(files.some((file) => busyFiles.has(file)));
	const isPickBlocked = $derived(!multiple && files[0] !== undefined && busyFiles.has(files[0]));
</script>

{#snippet iconArea()}
	<Icon
		size={iconSize}
		filled={iconFilled}
		weight={iconWeight}
		grade={iconGrade}
		opticalSize={iconOpticalSize}
		variant={iconVariant}>{icon}</Icon
	>
{/snippet}

<!-- 選ぶためのボタンは箱いっぱいに敷き、中身はその上に重ねる（× をボタンの中に入れないため） -->
<div
	class="file-uploader"
	class:file-uploader--hover={isHover && !disabled}
	class:file-uploader--rounded={rounded}
	class:file-uploader--blocked={isPickBlocked}
	class:file-uploader--disabled={disabled}
	aria-busy={isBusy ? 'true' : undefined}
	style:--internal-file-uploader-width={widthStyle}
	style:--internal-file-uploader-height={heightStyle}
	style={customStyle}
	data-testid="file-uploader"
>
	<button
		bind:this={dropAreaRef}
		class="file-uploader__button"
		onclick={handleClick}
		onfocus={handleFocus}
		onblur={handleBlur}
		onkeydown={handleKeyDown}
		onkeyup={handleKeyUp}
		onmouseenter={handleMouseEnter}
		onmouseleave={handleMouseLeave}
		ontouchstart={handleTouchStart}
		ontouchend={handleTouchEnd}
		onpointerenter={handlePointerEnter}
		onpointerleave={handlePointerLeave}
		ondragover={(event) => {
			event.stopPropagation();
			event.preventDefault();
			isHover = !disabled && !isPickBlocked;
		}}
		ondragleave={(event) => {
			event.stopPropagation();
			event.preventDefault();
			isHover = false;
		}}
		ondrop={(event) => {
			event.stopPropagation();
			event.preventDefault();
			isHover = false;
			const fileList = event.dataTransfer?.files;
			if (fileList) {
				handleFileChange(fileList);
			}
		}}
		aria-label={t('fileUploader.uploadFile')}
		aria-describedby={`${id}-description`}
		{disabled}
		aria-disabled={isPickBlocked ? 'true' : undefined}
	></button>

	{#if files.length > 0}
		<div
			id={`${id}-description`}
			class="file-uploader__description file-uploader__description--with-file"
		>
			{@render iconArea()}
		</div>
		<ul class="file-uploader__file-list">
			{#each files as file, index (file)}
				<li
					class="file-uploader__file-list-item"
					aria-busy={busyFiles.has(file) ? 'true' : undefined}
				>
					{file.name}
					{#if busyFiles.has(file)}
						<span class="file-uploader__item-loading">
							<LoadingSpinner />
						</span>
					{:else if !disabled}
						<span class="file-uploader__remove">
							<IconButton
								size={24}
								iconFilled={true}
								iconWeight={300}
								color="var(--svelte-ui-text-color)"
								onclick={(e) => {
									e.stopPropagation();
									removeFile(index);
								}}
								ariaLabel={removeFileAriaLabel}
							>
								cancel
							</IconButton>
						</span>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<div id={`${id}-description`} class="file-uploader__description">
			{@render iconArea()}
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- placeholder は改行などに HTML を書ける仕様（既定値も <br /> を含む）。利用者のコードが渡す文字列で、入力値ではない -->
			{@html placeholder}
		</div>
	{/if}

	<input
		bind:this={fileInputRef}
		{disabled}
		{accept}
		{multiple}
		class="file-uploader__input"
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
	@include base.button-reset;

	.file-uploader {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		gap: 16px;
		position: relative;
		width: var(--internal-file-uploader-width);
		height: var(--internal-file-uploader-height, var(--svelte-ui-file-uploader-height));
		min-height: 100px;
		padding: 16px;
		background-color: var(--svelte-ui-file-uploader-bg);
		border: var(--svelte-ui-file-uploader-border-width) var(--svelte-ui-file-uploader-border-style)
			var(--svelte-ui-file-uploader-border-color);
		border-radius: var(--svelte-ui-border-radius);
		transition: border-color var(--svelte-ui-transition-duration);
	}

	.file-uploader--rounded {
		border-radius: var(--svelte-ui-border-radius-rounded);
	}

	@media (hover: hover) {
		.file-uploader:not(.file-uploader--blocked, .file-uploader--disabled):hover {
			border-color: var(--svelte-ui-file-uploader-hover-border-color);
		}
	}

	.file-uploader--hover {
		border-color: var(--svelte-ui-file-uploader-hover-border-color);
	}

	.file-uploader__button {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border-radius: inherit;
		cursor: pointer;
		transition: background-color var(--svelte-ui-transition-duration);
	}

	@media (hover: hover) {
		.file-uploader:not(.file-uploader--blocked, .file-uploader--disabled)
			.file-uploader__button:hover {
			background-color: var(--svelte-ui-file-uploader-hover-bg);
		}
	}

	.file-uploader--hover .file-uploader__button {
		background-color: var(--svelte-ui-file-uploader-hover-bg);
	}

	.file-uploader__button:focus-visible {
		outline: var(--svelte-ui-focus-outline-inner);
		outline-offset: var(--svelte-ui-focus-outline-offset-inner);
	}

	/* 中身はボタンの上に重ね、押すとボタンに届くようにする。× だけは押せるようにする */
	.file-uploader__description,
	.file-uploader__file-list {
		position: relative;
		pointer-events: none;
	}

	.file-uploader__remove {
		pointer-events: auto;
	}

	/* 単一で、いまのファイルを上げているあいだ: 選べないことをカーソルで示す。要素は無いものとして扱わない */
	.file-uploader--blocked,
	.file-uploader--blocked .file-uploader__button {
		cursor: wait;
	}

	/* disabled: ほかの入力の部品と同じく、全体を薄くし、カーソルで押せないことを示す */
	.file-uploader--disabled {
		opacity: var(--svelte-ui-input-disabled-opacity);
	}

	.file-uploader--disabled,
	.file-uploader--disabled .file-uploader__button {
		cursor: not-allowed;
	}

	/* 上げている項目は、× の場所にスピナーを出す。
	   LoadingSpinner は既定で幅いっぱい・高さ 100px なので、× と同じ大きさの枠の真ん中に置く */
	.file-uploader__item-loading {
		display: flex;
		justify-content: center;
		align-items: center;
		width: 24px;
		height: 24px;
	}

	.file-uploader__description {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16px;
		color: var(--svelte-ui-text-subtle-color);
	}

	.file-uploader__input {
		display: none;
	}

	@media (hover: hover) {
		.file-uploader:not(.file-uploader--blocked, .file-uploader--disabled):hover
			.file-uploader__description,
		.file-uploader--hover .file-uploader__description {
			color: var(--svelte-ui-file-uploader-hover-color);
		}
	}

	.file-uploader__file-list {
		display: flex;
		justify-content: center;
		flex-wrap: wrap;
		gap: 8px;
		list-style: none;
		padding: 0;
		margin: 0;
		width: 100%;
	}

	.file-uploader__file-list-item {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 4px 4px 12px;
		background-color: var(--svelte-ui-file-uploader-item-bg);
		border-radius: var(--svelte-ui-border-radius-rounded);
	}
</style>
