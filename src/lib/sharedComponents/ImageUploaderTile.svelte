<!-- ImageUploaderTile.svelte -->

<script lang="ts">
	import Icon from './Icon.svelte';
	import IconButton from './IconButton.svelte';
	import LoadingSpinner from './LoadingSpinner.svelte';
	import { getStyleFromNumber } from '#lib/utils/style';
	import type { ImageUploaderTileProps } from '#lib/models/uploader/uploader.types';

	// =========================================================================
	// Props, States & Constants
	// =========================================================================

	let {
		// 基本プロパティ
		file,
		src,
		placeholder = '',

		// HTML属性系
		id,
		pickButton,

		// スタイル/レイアウト
		width = '120px',
		height = '120px',
		aspectRatio,
		rounded = false,
		customStyle,
		previewAdaptive = false,

		// アイコン系
		icon = 'add_photo_alternate',
		iconSize = 32,
		iconFilled = false,
		iconWeight = 300,
		iconGrade = 0,
		iconOpticalSize = iconSize,
		iconVariant = 'outlined',

		// 状態/動作
		isDragOver = false,
		loading = false,
		disabled = false,

		// ARIA/アクセシビリティ
		removeFileAriaLabel,

		// 入力イベント
		onRemove
	}: ImageUploaderTileProps = $props();

	// =========================================================================
	// $derived
	// =========================================================================
	const imageSrc = $derived(file ? URL.createObjectURL(file) : (src ?? ''));
	const hasImage = $derived(imageSrc !== '');
	const widthStyle = $derived(getStyleFromNumber(width));
	const aspectRatioStyle = $derived(
		aspectRatio === undefined || aspectRatio === '' ? undefined : String(aspectRatio)
	);
	const heightStyle = $derived(aspectRatioStyle ? 'auto' : getStyleFromNumber(height));
	const isAdaptive = $derived(hasImage && previewAdaptive && !aspectRatioStyle);

	// =========================================================================
	// Effects
	// =========================================================================
	// ファイルから作った URL は、差し替わったときと消えるときに解放する
	$effect(() => {
		const url = imageSrc;
		if (!file) return;
		return () => URL.revokeObjectURL(url);
	});

	// 画像の有無が切り替わる間だけ transition を止め、背景と枠線を一度に変える。
	// 要素は作り直さない（作り直すと、選ぶボタンにあったキーボードのフォーカスが body に落ちる）。
	// 止めるのは切り替えの描画が済むまでの 2 フレームで、hover やドラッグ中の色の変化は滑らかなまま
	let isSwitching = $state(false);
	let previousHasImage: boolean | undefined;
	$effect.pre(() => {
		const current = hasImage;
		if (previousHasImage === undefined || previousHasImage === current) {
			previousHasImage = current;
			return;
		}
		previousHasImage = current;
		isSwitching = true;
		let frame = requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => (isSwitching = false));
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

{#snippet content()}
	{#if hasImage}
		<!-- 角の丸みをタイルから引き継ぎ、画像をタイルの形で切り取る。タイルの大きさは props だけで決まり、画像の大きさで伸びない -->
		<div class="image-uploader-tile__image-clip">
			<img src={imageSrc} alt={file?.name ?? ''} class="image-uploader-tile__image" />
		</div>
	{:else}
		<div class="image-uploader-tile__description">
			<Icon
				size={iconSize}
				filled={iconFilled}
				weight={iconWeight}
				grade={iconGrade}
				opticalSize={iconOpticalSize}
				variant={iconVariant}>{icon}</Icon
			>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- placeholder は改行などに HTML を書ける仕様。利用者のコードが渡す文字列で、入力値ではない -->
			{@html placeholder}
		</div>
	{/if}
{/snippet}

<div
	{id}
	class="image-uploader-tile"
	class:image-uploader-tile--has-image={hasImage}
	class:image-uploader-tile--rounded={rounded}
	class:image-uploader-tile--adaptive={isAdaptive}
	class:image-uploader-tile--drag-over={isDragOver && !loading && !disabled}
	class:image-uploader-tile--loading={loading}
	class:image-uploader-tile--disabled={disabled}
	class:image-uploader-tile--switching={isSwitching}
	style:--internal-image-uploader-tile-width={widthStyle}
	style:--internal-image-uploader-tile-height={heightStyle}
	style:--internal-image-uploader-tile-aspect-ratio={aspectRatioStyle}
	style={customStyle}
	data-testid="image-uploader-tile"
>
	{#if pickButton}
		<button
			type="button"
			{...pickButton}
			{disabled}
			class="image-uploader-tile__body image-uploader-tile__button"
		>
			{@render content()}
		</button>
	{:else}
		<div class="image-uploader-tile__body">
			{@render content()}
		</div>
	{/if}
	{#if loading}
		<div class="image-uploader-tile__loading">
			<LoadingSpinner />
		</div>
	{/if}
	{#if hasImage && onRemove && !loading && !disabled}
		<!-- × は切り取りの外に置き、丸い形でも切れないようにする -->
		<div class="image-uploader-tile__remove">
			<IconButton
				iconFilled={true}
				size={24}
				color="var(--svelte-ui-text-color)"
				onclick={(event) => {
					event.stopPropagation();
					onRemove();
				}}
				ariaLabel={removeFileAriaLabel}
			>
				cancel
			</IconButton>
		</div>
	{/if}
</div>

<style lang="scss">
	@use '#lib/assets/styles/component-base' as base;

	@include base.box-sizing;
	@include base.button-reset;

	/* タイル: 空のときの外枠とサムネイルが共有する形（大きさ・角の丸み・枠線・背景） */
	.image-uploader-tile {
		display: flex;
		flex-direction: column;
		position: relative;
		flex: none;
		width: var(--internal-image-uploader-tile-width);
		max-width: 100%;
		height: var(--internal-image-uploader-tile-height);
		aspect-ratio: var(--internal-image-uploader-tile-aspect-ratio, auto);
		background-color: var(--svelte-ui-image-uploader-bg);
		border: var(--svelte-ui-image-uploader-border-width)
			var(--svelte-ui-image-uploader-border-style) var(--svelte-ui-image-uploader-border-color);
		border-radius: var(--svelte-ui-image-uploader-border-radius);
		transition: border-color var(--svelte-ui-transition-duration);
	}

	/* 空のときは、中身（アイコンと placeholder）が入りきらなければ縦に伸びる */
	.image-uploader-tile:not(.image-uploader-tile--has-image) {
		height: auto;
		min-height: var(--internal-image-uploader-tile-height);
	}

	.image-uploader-tile--rounded {
		border-radius: var(--svelte-ui-image-uploader-border-radius-rounded);
	}

	.image-uploader-tile--has-image {
		background-color: transparent;
		border-style: solid;
		border-color: var(--svelte-ui-image-uploader-image-border-color);
	}

	.image-uploader-tile--adaptive {
		height: auto;
	}

	@media (hover: hover) {
		.image-uploader-tile:not(
				.image-uploader-tile--has-image,
				.image-uploader-tile--loading,
				.image-uploader-tile--disabled
			):hover {
			border-color: var(--svelte-ui-image-uploader-hover-border-color);
		}
	}

	.image-uploader-tile--drag-over {
		border-color: var(--svelte-ui-primary-color);
	}

	.image-uploader-tile__body {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		position: relative;
		flex: 1 1 auto;
		width: 100%;
		min-height: 0;
		padding: 16px;
		border-radius: inherit;
		overflow: hidden;
		transition: background-color var(--svelte-ui-transition-duration);
	}

	/* 画像の有無が切り替わる間は、背景と枠線を一度に変える */
	.image-uploader-tile--switching,
	.image-uploader-tile--switching .image-uploader-tile__body {
		transition: none;
	}

	.image-uploader-tile--has-image .image-uploader-tile__body {
		padding: 0;
	}

	.image-uploader-tile__button {
		cursor: pointer;
	}

	@media (hover: hover) {
		.image-uploader-tile:not(
				.image-uploader-tile--has-image,
				.image-uploader-tile--loading,
				.image-uploader-tile--disabled
			)
			.image-uploader-tile__button:hover {
			background-color: var(--svelte-ui-image-uploader-hover-bg);
		}
	}

	.image-uploader-tile--drag-over .image-uploader-tile__body {
		background-color: var(--svelte-ui-image-uploader-hover-bg);
	}

	/* フォーカスの輪は、タイルいっぱいに重ねた画像より上の層に描く */
	.image-uploader-tile__button:focus-visible {
		outline: none;
	}

	.image-uploader-tile__button:focus-visible::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: inherit;
		outline: var(--svelte-ui-focus-outline-inner);
		outline-offset: var(--svelte-ui-focus-outline-offset-inner);
		pointer-events: none;
	}

	.image-uploader-tile__image-clip {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		overflow: hidden;
	}

	.image-uploader-tile__image {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center;
	}

	/* previewAdaptive はタイルの高さを画像に合わせるので、通常の流れに置く */
	.image-uploader-tile--adaptive .image-uploader-tile__image-clip {
		position: relative;
		inset: auto;
		width: 100%;
	}

	.image-uploader-tile--adaptive .image-uploader-tile__image {
		height: auto;
		object-fit: contain;
	}

	.image-uploader-tile__description {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16px;
		color: var(--svelte-ui-text-subtle-color);
		text-align: center;
	}

	@media (hover: hover) {
		.image-uploader-tile:not(.image-uploader-tile--loading, .image-uploader-tile--disabled)
			.image-uploader-tile__button:hover
			.image-uploader-tile__description {
			color: var(--svelte-ui-image-uploader-hover-color);
		}
	}

	.image-uploader-tile--drag-over .image-uploader-tile__description {
		color: var(--svelte-ui-image-uploader-hover-color);
	}

	/* 保存中: 暗くも薄くもせず、中央にスピナーを重ねる。要素は無いものとして扱わず、マウスはタイルに当たったまま */
	.image-uploader-tile--loading,
	.image-uploader-tile--loading .image-uploader-tile__button {
		cursor: wait;
	}

	/* disabled: ほかの入力の部品と同じく、押せないことをカーソルで示す（薄くするのは ImageUploader の根の要素） */
	.image-uploader-tile--disabled,
	.image-uploader-tile--disabled .image-uploader-tile__button {
		cursor: not-allowed;
	}

	.image-uploader-tile--loading .image-uploader-tile__description {
		visibility: hidden;
	}

	/* LoadingSpinner は既定で幅いっぱい・高さ 100px なので、タイル全体に重ねた層の真ん中に置く */
	.image-uploader-tile__loading {
		display: flex;
		position: absolute;
		inset: 0;
		z-index: 2;
		justify-content: center;
		align-items: center;
		pointer-events: none;
	}

	.image-uploader-tile__remove {
		position: absolute;
		top: 4px;
		right: 4px;
		z-index: 2;
		background-color: var(--svelte-ui-surface-color);
		border-radius: var(--svelte-ui-border-radius-rounded);
		opacity: 0;
		transition: opacity var(--svelte-ui-transition-duration);
	}

	@media (hover: hover) {
		.image-uploader-tile:hover .image-uploader-tile__remove {
			opacity: 1;
		}
	}

	/* hover の無い端末と、キーボードで中に入ったときは × を出しておく */
	@media (hover: none) {
		.image-uploader-tile__remove {
			opacity: 1;
		}
	}

	/* :focus-within だと、マウスで押したあとも選ぶボタンにフォーカスが残り、× が出っ放しになる */
	.image-uploader-tile:has(:focus-visible) .image-uploader-tile__remove {
		opacity: 1;
	}
</style>
