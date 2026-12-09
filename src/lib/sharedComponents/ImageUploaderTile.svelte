<!-- ImageUploaderTile.svelte -->

<script lang="ts">
	import Button from './Button.svelte';
	import Icon from './Icon.svelte';
	import IconButton from './IconButton.svelte';
	import LoadingSpinner from './LoadingSpinner.svelte';
	import Slider from './Slider.svelte';
	import { t } from '#lib/models/i18n/i18n';
	import {
		CROP_MAX_ZOOM,
		CROP_MIN_ZOOM,
		getCropRect,
		initialCropView,
		panCropView,
		zoomCropView,
		type CropView
	} from '#lib/utils/imageCrop';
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
		cropping = false,

		// ARIA/アクセシビリティ
		removeFileAriaLabel,

		// 入力イベント
		onRemove,
		onCropApply,
		onCropCancel,
		onCropLoadError,
		onCropDrop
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
	// 切り抜きの調整
	// =========================================================================
	// 画像はタイルの中でそのまま動かし、拡大する。枠はタイルの中身の形そのもので、見えている範囲が切り抜く範囲になる
	let cropAreaRef: HTMLDivElement | undefined = $state();
	let toolbarRef: HTMLDivElement | undefined = $state();
	let tileRef: HTMLDivElement | undefined = $state();
	let frameWidth = $state(0);
	let frameHeight = $state(0);
	let naturalSize: { width: number; height: number } | null = $state(null);
	let view: CropView = $state({ zoom: CROP_MIN_ZOOM, centerX: 0, centerY: 0 });

	const isCropReady = $derived(
		cropping && naturalSize !== null && frameWidth > 0 && frameHeight > 0
	);
	const isCropInteractive = $derived(isCropReady && !loading);
	// 枠の比は、タイルの中身の大きさから取る（width・height・aspectRatio の単位に依らない）。
	// previewAdaptive では枠の比を画像の比にし、拡大だけで切り抜く
	const cropAspectRatio = $derived(
		isAdaptive && naturalSize ? naturalSize.width / naturalSize.height : frameWidth / frameHeight
	);
	const cropRect = $derived(
		isCropReady && naturalSize ? getCropRect(view, naturalSize, cropAspectRatio) : null
	);
	const cropImageStyle = $derived.by(() => {
		if (!cropRect || !naturalSize) return undefined;
		const scale = frameWidth / cropRect.width;
		return [
			`width: ${naturalSize.width * scale}px`,
			`height: ${naturalSize.height * scale}px`,
			`transform: translate(${-cropRect.x * scale}px, ${-cropRect.y * scale}px)`
		].join('; ');
	});
	const cropTileAspectRatio = $derived(
		cropping && isAdaptive && naturalSize
			? `${naturalSize.width} / ${naturalSize.height}`
			: undefined
	);

	const handleCropImageLoad = (event: Event) => {
		if (!cropping) return;
		const image = event.currentTarget as HTMLImageElement;
		naturalSize = { width: image.naturalWidth, height: image.naturalHeight };
		view = initialCropView(naturalSize);
	};

	// 読み込めない（壊れている）画像は調整できないので、使う側に知らせる
	const handleCropImageError = () => {
		if (!cropping) return;
		onCropLoadError?.();
	};

	const pan = (dx: number, dy: number) => {
		if (!naturalSize || frameWidth === 0 || frameHeight === 0) return;
		view = panCropView(view, naturalSize, cropAspectRatio, dx / frameWidth, dy / frameHeight);
	};

	/** anchor はタイルの中の点（px）。省くと中心 */
	const zoomTo = (zoom: number, anchor?: { x: number; y: number }) => {
		if (!naturalSize || frameWidth === 0 || frameHeight === 0) return;
		view = zoomCropView(
			view,
			naturalSize,
			cropAspectRatio,
			zoom,
			anchor ? anchor.x / frameWidth : 0.5,
			anchor ? anchor.y / frameHeight : 0.5
		);
	};

	const applyCrop = () => {
		if (!isCropInteractive || !cropRect) return;
		onCropApply?.(cropRect);
	};

	const cancelCrop = () => {
		if (!cropping || loading) return;
		onCropCancel?.();
	};

	// 調整中のタイルにファイルを落とせる。画像を動かすドラッグはポインターのイベントで、ファイルのドラッグ（dragover など）とは別に届く。
	// ファイルを運んでいるときだけ、落とせる見た目にする
	let isCropDragOver = $state(false);
	const carriesFiles = (event: DragEvent) =>
		Array.from(event.dataTransfer?.types ?? []).includes('Files');

	// ファイルを運んでいるときは、受け付けないとき（切り抜いているあいだ）も既定の動き（ファイルを開く）を止める
	const handleCropDragOver = (event: DragEvent) => {
		if (!carriesFiles(event)) return;
		event.preventDefault();
		event.stopPropagation();
		isCropDragOver = !!onCropDrop;
	};

	const handleCropDragLeave = (event: DragEvent) => {
		const next = event.relatedTarget;
		if (next instanceof Node && tileRef?.contains(next)) return;
		isCropDragOver = false;
	};

	const handleCropDrop = (event: DragEvent) => {
		isCropDragOver = false;
		if (!carriesFiles(event)) return;
		event.preventDefault();
		event.stopPropagation();
		const files = event.dataTransfer?.files;
		if (onCropDrop && files && files.length > 0) onCropDrop(files);
	};

	const ZOOM_STEP = 1.1;
	const KEY_PAN_STEP = 8;
	const KEY_PAN_STEP_LARGE = 48;

	const handleCropKeyDown = (event: KeyboardEvent) => {
		if (!isCropInteractive) return;
		const step = event.shiftKey ? KEY_PAN_STEP_LARGE : KEY_PAN_STEP;
		switch (event.key) {
			case 'ArrowLeft':
				pan(-step, 0);
				break;
			case 'ArrowRight':
				pan(step, 0);
				break;
			case 'ArrowUp':
				pan(0, -step);
				break;
			case 'ArrowDown':
				pan(0, step);
				break;
			case '+':
			case '=':
				zoomTo(view.zoom * ZOOM_STEP);
				break;
			case '-':
			case '_':
				zoomTo(view.zoom / ZOOM_STEP);
				break;
			case 'Enter':
				applyCrop();
				break;
			default:
				return;
		}
		event.preventDefault();
	};

	// Escape は、タイルとその下の操作のどこにフォーカスがあっても取り消す。外の Dialog などは閉じない
	$effect(() => {
		const tile = tileRef;
		if (!tile || !cropping) return;
		const handleEscape = (event: KeyboardEvent) => {
			if (event.key !== 'Escape') return;
			event.preventDefault();
			event.stopPropagation();
			cancelCrop();
		};
		tile.addEventListener('keydown', handleEscape);
		return () => tile.removeEventListener('keydown', handleEscape);
	});

	// ドラッグで動かし、2 本指で拡大する。指を離した外で押しても、ポインターを捕まえているので動き続ける
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- 押している指の位置を手元で数えるだけで、表示には使わないので反応性は要らない
	const pointers = new Map<number, { x: number; y: number }>();

	const pointInFrame = (event: { clientX: number; clientY: number }) => {
		const rect = cropAreaRef?.getBoundingClientRect();
		return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : { x: 0, y: 0 };
	};

	const handleCropPointerDown = (event: PointerEvent) => {
		if (!isCropInteractive) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		try {
			cropAreaRef?.setPointerCapture(event.pointerId);
		} catch {
			// 捕まえられないポインター（すでに離れた指など）は、要素の上にある間だけ追う
		}
		pointers.set(event.pointerId, pointInFrame(event));
	};

	const handleCropPointerMove = (event: PointerEvent) => {
		const previous = pointers.get(event.pointerId);
		if (!previous || !isCropInteractive) return;
		const before = [...pointers.values()];
		const current = pointInFrame(event);
		pointers.set(event.pointerId, current);
		if (pointers.size === 1) {
			pan(current.x - previous.x, current.y - previous.y);
			return;
		}
		const after = [...pointers.values()];
		if (before.length < 2 || after.length < 2) return;
		const distance = (points: { x: number; y: number }[]) =>
			Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
		const middle = (points: { x: number; y: number }[]) => ({
			x: (points[0].x + points[1].x) / 2,
			y: (points[0].y + points[1].y) / 2
		});
		const middleBefore = middle(before);
		const middleAfter = middle(after);
		pan(middleAfter.x - middleBefore.x, middleAfter.y - middleBefore.y);
		const previousDistance = distance(before);
		if (previousDistance > 0) zoomTo((view.zoom * distance(after)) / previousDistance, middleAfter);
	};

	const handleCropPointerEnd = (event: PointerEvent) => {
		pointers.delete(event.pointerId);
	};

	// ホイールとトラックパッドのピンチ（ctrlKey 付きのホイール）で拡大する。ページのスクロールを止めるため passive にしない。
	// Safari のトラックパッドのピンチは gesture のイベントで届く
	$effect(() => {
		const area = cropAreaRef;
		if (!area || !cropping) return;

		const handleWheel = (event: WheelEvent) => {
			if (!isCropInteractive) return;
			event.preventDefault();
			const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
			const factor = Math.exp(-pixels * (event.ctrlKey ? 0.01 : 0.002));
			zoomTo(view.zoom * factor, pointInFrame(event));
		};

		let gestureStartZoom = view.zoom;
		const handleGestureStart = (event: Event) => {
			event.preventDefault();
			gestureStartZoom = view.zoom;
		};
		const handleGestureChange = (event: Event) => {
			event.preventDefault();
			// タッチの 2 本指はポインターのイベントで扱う
			if (!isCropInteractive || pointers.size >= 2) return;
			const scale = (event as Event & { scale?: number }).scale ?? 1;
			zoomTo(gestureStartZoom * scale);
		};

		area.addEventListener('wheel', handleWheel, { passive: false });
		area.addEventListener('gesturestart', handleGestureStart);
		area.addEventListener('gesturechange', handleGestureChange);
		return () => {
			area.removeEventListener('wheel', handleWheel);
			area.removeEventListener('gesturestart', handleGestureStart);
			area.removeEventListener('gesturechange', handleGestureChange);
		};
	});

	// 調整に入ったら、キーボードですぐ動かせるよう、タイルにフォーカスを移す
	$effect(() => {
		if (isCropReady && cropAreaRef && !cropAreaRef.contains(document.activeElement)) {
			cropAreaRef.focus({ preventScroll: true });
		}
	});

	// 調整の操作は、タイルに添えて浮かせる（最上位の層に出すので、周りのレイアウトを動かさず、親の overflow で切れない）。
	// Popup はスクロール・リサイズ・外のクリックで閉じるが、調整は「適用」か「取り消し」まで続けるので、ここで位置を追う
	$effect(() => {
		const toolbar = toolbarRef;
		const tile = tileRef;
		if (!toolbar || !tile || !isCropReady || loading) return;

		const margin = 8;
		const place = () => {
			const rect = tile.getBoundingClientRect();
			const width = toolbar.offsetWidth;
			const height = toolbar.offsetHeight;
			const viewportWidth = document.documentElement.clientWidth;
			const viewportHeight = window.innerHeight;
			const left = Math.max(
				margin,
				Math.min(rect.left + (rect.width - width) / 2, viewportWidth - width - margin)
			);
			const below = rect.bottom + margin;
			const above = rect.top - height - margin;
			// 下に入れば下、入らず上に入れば上。どちらにも入らなければ、横と同じく画面の中に収める
			const fitsBelow = below + height + margin <= viewportHeight;
			const top = fitsBelow
				? below
				: above >= margin
					? above
					: Math.max(margin, Math.min(below, viewportHeight - height - margin));
			toolbar.style.left = `${left}px`;
			toolbar.style.top = `${top}px`;
		};

		toolbar.showPopover?.();
		place();
		let frame = 0;
		const schedule = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(place);
		};
		const observer = new ResizeObserver(schedule);
		observer.observe(tile);
		observer.observe(toolbar);
		window.addEventListener('scroll', schedule, { capture: true, passive: true });
		window.addEventListener('resize', schedule);
		return () => {
			cancelAnimationFrame(frame);
			observer.disconnect();
			window.removeEventListener('scroll', schedule, { capture: true });
			window.removeEventListener('resize', schedule);
			if (toolbar.matches?.(':popover-open')) toolbar.hidePopover();
		};
	});

	// =========================================================================
	// Effects
	// =========================================================================
	// ファイルから作った URL は、差し替わったときと消えるときに解放する
	$effect(() => {
		const url = imageSrc;
		if (!file) return;
		return () => URL.revokeObjectURL(url);
	});

	// 調整する画像が変わったら、位置と拡大を初めに戻す（大きさは読み込みで取り直す）
	$effect.pre(() => {
		void imageSrc;
		void cropping;
		naturalSize = null;
		pointers.clear();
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
	{#if cropping && hasImage}
		<div class="image-uploader-tile__image-clip">
			<img
				src={imageSrc}
				alt={file?.name ?? ''}
				class="image-uploader-tile__crop-image"
				style={cropImageStyle}
				draggable="false"
				onload={handleCropImageLoad}
				onerror={handleCropImageError}
			/>
		</div>
	{:else if hasImage}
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
	bind:this={tileRef}
	{id}
	class="image-uploader-tile"
	class:image-uploader-tile--has-image={hasImage}
	class:image-uploader-tile--cropping={cropping}
	class:image-uploader-tile--rounded={rounded}
	class:image-uploader-tile--adaptive={isAdaptive}
	class:image-uploader-tile--drag-over={(isDragOver || (cropping && isCropDragOver)) &&
		!loading &&
		!disabled}
	class:image-uploader-tile--loading={loading}
	class:image-uploader-tile--disabled={disabled}
	class:image-uploader-tile--switching={isSwitching}
	style:--internal-image-uploader-tile-width={widthStyle}
	style:--internal-image-uploader-tile-height={heightStyle}
	style:--internal-image-uploader-tile-aspect-ratio={cropTileAspectRatio ?? aspectRatioStyle}
	style={customStyle}
	data-testid="image-uploader-tile"
>
	{#if cropping}
		<!-- 調整中は、押してもファイルを選ばない。ドラッグで動かし、ピンチ・ホイール・+ − で拡大する。
		     矢印キーなどを自分で扱う 1 つの操作なので application の役割にする（svelte はこれを操作の役割と見なさない） -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			bind:this={cropAreaRef}
			bind:clientWidth={frameWidth}
			bind:clientHeight={frameHeight}
			class="image-uploader-tile__body image-uploader-tile__crop-area"
			role="application"
			tabindex="0"
			aria-label={t('imageUploader.cropArea')}
			aria-busy={!isCropReady || loading ? 'true' : undefined}
			onkeydown={handleCropKeyDown}
			onpointerdown={handleCropPointerDown}
			onpointermove={handleCropPointerMove}
			onpointerup={handleCropPointerEnd}
			onpointercancel={handleCropPointerEnd}
			ondragover={handleCropDragOver}
			ondragleave={handleCropDragLeave}
			ondrop={handleCropDrop}
		>
			{@render content()}
		</div>
	{:else if pickButton}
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
	{#if cropping}
		<!-- 調整の操作。タイルが小さくても使えるよう、タイルの外に浮かせる。DOM ではタイルの直後に置き、Tab で順に入る -->
		<div
			bind:this={toolbarRef}
			popover="manual"
			class="image-uploader-tile__crop-toolbar"
			role="group"
			aria-label={t('imageUploader.cropToolbar')}
			data-testid="image-uploader-crop-toolbar"
		>
			<IconButton
				size={32}
				ariaLabel={t('imageUploader.zoomOut')}
				disabled={!isCropInteractive || view.zoom <= CROP_MIN_ZOOM}
				onclick={() => zoomTo(view.zoom / ZOOM_STEP)}
			>
				zoom_out
			</IconButton>
			<Slider
				value={view.zoom}
				min={CROP_MIN_ZOOM}
				max={CROP_MAX_ZOOM}
				step={0.01}
				width={112}
				ariaLabel={t('imageUploader.zoom')}
				disabled={!isCropInteractive}
				oninput={(zoom) => zoomTo(Number(zoom))}
			/>
			<IconButton
				size={32}
				ariaLabel={t('imageUploader.zoomIn')}
				disabled={!isCropInteractive || view.zoom >= CROP_MAX_ZOOM}
				onclick={() => zoomTo(view.zoom * ZOOM_STEP)}
			>
				zoom_in
			</IconButton>
			<!-- 取り消しのボタンは置かない（適用のつもりで押し違えると、調整が無駄になる）。やめるときは Escape か、適用してから × -->
			<div class="image-uploader-tile__crop-actions">
				<Button variant="filled" size="small" disabled={!isCropInteractive} onclick={applyCrop}>
					{t('imageUploader.cropApply')}
				</Button>
			</div>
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

	/* 調整中: 枠を実線の主色にし、中身を掴んで動かせることをカーソル（つかむ手）で示す。画像の上には印を重ねない */
	.image-uploader-tile--cropping {
		border-style: solid;
		border-color: var(--svelte-ui-primary-color);
	}

	.image-uploader-tile__crop-area {
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.image-uploader-tile__crop-area:active {
		cursor: grabbing;
	}

	.image-uploader-tile--loading .image-uploader-tile__crop-area {
		cursor: wait;
	}

	/* 調整中にファイルを運んできたら、空のタイルと同じ色を画像の上に重ねる */
	.image-uploader-tile--drag-over .image-uploader-tile__crop-area::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		background-color: var(--svelte-ui-image-uploader-hover-bg);
		pointer-events: none;
	}

	.image-uploader-tile__crop-area:focus-visible {
		outline: none;
	}

	.image-uploader-tile__crop-area:focus-visible::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: inherit;
		outline: var(--svelte-ui-focus-outline-inner);
		outline-offset: var(--svelte-ui-focus-outline-offset-inner);
		pointer-events: none;
	}

	/* 位置と大きさは、切り抜く範囲から計算した style で決める。計算できるまでは出さない */
	.image-uploader-tile__crop-image {
		display: block;
		position: absolute;
		top: 0;
		left: 0;
		max-width: none;
		transform-origin: 0 0;
		pointer-events: none;
	}

	.image-uploader-tile__crop-image:not([style]) {
		visibility: hidden;
	}

	/* 調整の操作: Popup と同じ面（枠線・角・影・背景）で、タイルに添えて浮かせる。位置は script が left・top で決める */
	.image-uploader-tile__crop-toolbar {
		position: fixed;
		inset: auto;
		max-width: calc(100vw - 16px);
		margin: 0;
		padding: 4px 4px 4px 8px;
		color: var(--svelte-ui-text-color);
		background: var(--svelte-ui-surface-elevated-color);
		border: solid 1px var(--svelte-ui-border-weak-color);
		border-radius: var(--svelte-ui-popup-border-radius);
		box-shadow:
			0 11px 15px -7px var(--svelte-ui-shadow-color-strong),
			0 24px 38px 3px var(--svelte-ui-shadow-color),
			0 9px 46px 8px var(--svelte-ui-shadow-color-weak);
		cursor: auto;
	}

	.image-uploader-tile__crop-toolbar:popover-open {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 4px;
	}

	.image-uploader-tile__crop-actions {
		display: flex;
		margin-left: 4px;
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
