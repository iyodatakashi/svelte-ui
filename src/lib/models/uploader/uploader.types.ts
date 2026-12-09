import type { HTMLButtonAttributes } from 'svelte/elements';
import type {
	BivariantValueHandler,
	FocusHandler,
	KeyboardHandler,
	MouseHandler,
	PointerHandler,
	TouchHandler
} from '#lib/models/eventHandler/eventHandler.types';
import type { CropRect } from '#lib/utils/imageCrop';
import type {
	IconGrade,
	IconOpticalSize,
	IconVariant,
	IconWeight
} from '#lib/models/icon/icon.types';

/** Why a selected or dropped file was not accepted. */
export type UploaderErrorReason = 'unsupported-type' | 'too-large';

/** Passed to `onError` for each selected or dropped file that was not accepted. */
export type UploaderError = {
	file: File;
	/** `'unsupported-type'`: not an image type the component accepts (`ImageUploader` only). `'too-large'`: larger than `maxFileSize`. */
	reason: UploaderErrorReason;
	/** A ready-to-show message in the current locale. */
	message: string;
};

type FileUploaderBaseProps = {
	// 基本プロパティ
	/** Maximum file size in bytes. Shows an error if exceeded. */
	maxFileSize?: number;
	placeholder?: string;

	// HTML属性系
	id?: string;
	/** Accepted file types (e.g. `"image/*"`, `".pdf,.docx"`). */
	accept?: string;

	// スタイル/レイアウト
	width?: string | number;
	height?: string | number;
	rounded?: boolean;
	/** Applied to the box that draws the background and border. */
	customStyle?: string;

	// 状態/動作
	/**
	 * Ignores choosing, dropping and removing, and dims the component like other disabled inputs.
	 * Uploads and removals already running are not stopped. @default false
	 */
	disabled?: boolean;
	/**
	 * Saves a selected file right away. Called once for each selected or dropped file. Until it
	 * settles, that file's item shows a spinner and has no remove button. The resolved value is not
	 * used: `value` keeps the `File`. If it rejects, the file is taken out of `value` (single: the
	 * previous value comes back). Show the error yourself.
	 */
	upload?: (file: File) => Promise<unknown>;
	/**
	 * Deletes a file whose remove button was pressed. The file leaves `value` at once, and this runs
	 * in the background. If it rejects, the file comes back to where it was (single: only while no
	 * other file has been chosen). Show the error yourself. Without `multiple`, a file chosen before
	 * it settles is uploaded after it settles.
	 */
	remove?: (file: File) => Promise<unknown>;

	// アイコン系
	icon?: string;
	iconSize?: number;
	iconFilled?: boolean;
	iconWeight?: IconWeight;
	iconGrade?: IconGrade;
	iconOpticalSize?: IconOpticalSize;
	iconVariant?: IconVariant;
	removeFileAriaLabel?: string;

	// 入力イベント
	/** Called with the file when its remove button is pressed, after it leaves `value`. Not awaited. */
	onRemove?: BivariantValueHandler<File>;
	/**
	 * Called once for each selected or dropped file that is not accepted (larger than `maxFileSize`).
	 * The other files are still added (`onchange` is called after these calls). The component shows nothing itself: show `message` yourself.
	 */
	onError?: BivariantValueHandler<UploaderError>;

	// フォーカスイベント
	onfocus?: FocusHandler;
	onblur?: FocusHandler;

	// キーボードイベント
	onkeydown?: KeyboardHandler;
	onkeyup?: KeyboardHandler;

	// マウスイベント
	onmouseenter?: MouseHandler;
	onmouseleave?: MouseHandler;

	// タッチイベント
	ontouchstart?: TouchHandler;
	ontouchend?: TouchHandler;

	// ポインターイベント
	onpointerenter?: PointerHandler;
	onpointerleave?: PointerHandler;
};

export type FileUploaderSingleProps = FileUploaderBaseProps & {
	/** Supports `bind:value`. */
	value: File | null | undefined;
	multiple?: false;
	onchange?: BivariantValueHandler<File | null>;
};

export type FileUploaderMultipleProps = FileUploaderBaseProps & {
	/** Supports `bind:value`. New files are added to the end. */
	value: File[] | null | undefined;
	multiple: true;
	onchange?: BivariantValueHandler<File[]>;
};

export type FileUploaderProps = FileUploaderSingleProps | FileUploaderMultipleProps;

type ImageUploaderBaseProps = {
	// 基本プロパティ
	/** Maximum file size in bytes. Shows an error if exceeded. */
	maxFileSize?: number;
	placeholder?: string;

	// HTML属性系
	id?: string;
	/** Accepted file types (e.g. `"image/*"`). */
	accept?: string;

	// スタイル/レイアウト
	/** Width of each tile (the frame and the thumbnail). */
	width?: string | number;
	/** Height of each tile. Ignored when `aspectRatio` is set. */
	height?: string | number;
	/** Height follows `width` at this ratio (e.g. `"3 / 1"`). */
	aspectRatio?: string | number;
	rounded?: boolean;
	/** Applied to each tile, the box that draws the background and border. Thumbnails are clipped to the tile's shape. */
	customStyle?: string;
	/** Tile height follows the image aspect ratio. Ignored when `aspectRatio` is set. @default false */
	previewAdaptive?: boolean;

	// 状態/動作
	/**
	 * Ignores choosing, dropping and removing, and dims the component like other disabled inputs.
	 * Uploads and removals already running are not stopped. @default false
	 */
	disabled?: boolean;
	/**
	 * Lets the user choose which part of a selected or dropped image is shown before it is added.
	 * The image appears in its tile, where it can be dragged and zoomed (pinch, wheel, the slider
	 * below the tile, or the keyboard). Apply puts the cropped file in `value`, calls `onchange`
	 * and `upload` with it. There is no cancel button: Escape stops adjusting and leaves `value` as it was. The cropped file has the tile's shape
	 * (a rectangle even when `rounded`), the original pixels, type and name. Rewriting can make the
	 * file larger than the original; only if it is larger than `maxFileSize`, JPEG and WebP are
	 * saved again at a lower quality (down to 0.65). The pixels are never reduced to fit. If it
	 * still does not fit (and for PNG, which has no quality), or the browser cannot write it at that
	 * size in the original type, `onError` is called with
	 * `'too-large'` and the image is not added. GIF and SVG files are
	 * added without cropping. With `multiple`, the images are adjusted one at a time. While adjusting,
	 * another image can be dropped: without `multiple` it replaces the one being adjusted (starting
	 * over); with `multiple` it is adjusted after the ones already waiting. @default false
	 */
	croppable?: boolean;
	/**
	 * Saves a selected file right away and resolves with the URL of the saved image. Called once
	 * for each selected or dropped file. Until it settles, that file's tile shows a spinner and has
	 * no remove button; then the file in `value` is replaced by the URL. If it rejects, the file is
	 * taken out of `value` (single: the previous value comes back). Show the error yourself.
	 */
	upload?: (file: File) => Promise<string>;
	/**
	 * Deletes an item whose remove button was pressed. The item leaves `value` at once, and this runs
	 * in the background. If it rejects, the item comes back to where it was (single: only while no
	 * other image has been chosen). Show the error yourself. Without `multiple`, an image chosen
	 * before it settles is uploaded after it settles.
	 */
	remove?: (item: ImageUploaderItem) => Promise<unknown>;

	// アイコン系
	icon?: string;
	iconSize?: number;
	iconFilled?: boolean;
	iconWeight?: IconWeight;
	iconGrade?: IconGrade;
	iconOpticalSize?: IconOpticalSize;
	iconVariant?: IconVariant;
	removeFileAriaLabel?: string;

	// 入力イベント
	/** Called with the item when its remove button is pressed, after it leaves `value`. Not awaited. */
	onRemove?: BivariantValueHandler<ImageUploaderItem>;
	/**
	 * Called once for each selected or dropped file that is not accepted (not a supported image
	 * type, or larger than `maxFileSize`). The other files are still added (`onchange` is called after these calls). The component shows
	 * nothing itself: show `message` yourself.
	 */
	onError?: BivariantValueHandler<UploaderError>;

	// フォーカスイベント
	onfocus?: FocusHandler;
	onblur?: FocusHandler;

	// キーボードイベント
	onkeydown?: KeyboardHandler;
	onkeyup?: KeyboardHandler;

	// マウスイベント
	onmouseenter?: MouseHandler;
	onmouseleave?: MouseHandler;

	// タッチイベント
	ontouchstart?: TouchHandler;
	ontouchend?: TouchHandler;

	// ポインターイベント
	onpointerenter?: PointerHandler;
	onpointerleave?: PointerHandler;
};

/** A selected file, or the URL of an image that already exists. */
export type ImageUploaderItem = File | string;

export type ImageUploaderSingleProps = ImageUploaderBaseProps & {
	/** Supports `bind:value`. */
	value: ImageUploaderItem | null | undefined;
	multiple?: false;
	onchange?: BivariantValueHandler<ImageUploaderItem | null>;
};

export type ImageUploaderMultipleProps = ImageUploaderBaseProps & {
	/** Supports `bind:value`. New files are added to the end. */
	value: ImageUploaderItem[] | null | undefined;
	multiple: true;
	onchange?: BivariantValueHandler<ImageUploaderItem[]>;
};

export type ImageUploaderProps = ImageUploaderSingleProps | ImageUploaderMultipleProps;

export type ImageUploaderTileProps = {
	// 基本プロパティ
	file?: File;
	src?: string;
	placeholder?: string;

	// HTML属性系
	id?: string;
	/** When set, the tile content is a button with these attributes (choosing a file). */
	pickButton?: HTMLButtonAttributes;

	// スタイル/レイアウト
	width?: string | number;
	height?: string | number;
	aspectRatio?: string | number;
	rounded?: boolean;
	customStyle?: string;
	previewAdaptive?: boolean;

	// アイコン系
	icon?: string;
	iconSize?: number;
	iconFilled?: boolean;
	iconWeight?: IconWeight;
	iconGrade?: IconGrade;
	iconOpticalSize?: IconOpticalSize;
	iconVariant?: IconVariant;

	// 状態/動作
	isDragOver?: boolean;
	loading?: boolean;
	/** The choose button is disabled and the remove button is hidden. */
	disabled?: boolean;
	/** The image (`file`) is being adjusted: it can be dragged and zoomed inside the tile, and the controls float below the tile. */
	cropping?: boolean;

	// ARIA/アクセシビリティ
	removeFileAriaLabel?: string;

	// 入力イベント
	/** When set, a tile with an image shows the remove button. */
	onRemove?: () => void;
	/** While `cropping`: called with the part of the image shown in the tile, in the pixels of the image. */
	onCropApply?: (rect: CropRect) => void;
	/** While `cropping`: called when Escape stops the adjustment. */
	onCropCancel?: () => void;
	/** While `cropping`: called when the image to adjust cannot be loaded. */
	onCropLoadError?: () => void;
	/** While `cropping`: when set, files can be dropped on the tile (shown like dragging over an empty tile). */
	onCropDrop?: (files: FileList) => void;
};
