// 画像の切り抜きの計算と、切り抜いたファイルの書き出し。
// 位置は「枠の中心に来る元の画像の点」と「拡大率」で持ち、表示の大きさに依らない

/** A rectangle in the pixels of the original image. */
export type CropRect = { x: number; y: number; width: number; height: number };

/** 枠の中心に来る元の画像の点（元の画素）と、枠いっぱいに収まる大きさからの拡大率 */
export type CropView = { zoom: number; centerX: number; centerY: number };

export type CropImageSize = { width: number; height: number };

export const CROP_MIN_ZOOM = 1;
export const CROP_MAX_ZOOM = 4;

/** 書き出せる種類（元の種類のまま書き出す）。GIF（アニメーションが消える）と SVG（ベクターでなくなる）は切り抜かない */
const CROPPABLE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export const isCroppableType = (type: string) => CROPPABLE_TYPES.includes(type);

export const clampZoom = (zoom: number) =>
	Math.min(CROP_MAX_ZOOM, Math.max(CROP_MIN_ZOOM, Number.isFinite(zoom) ? zoom : CROP_MIN_ZOOM));

/** 拡大率 1 の切り抜きの大きさ: 枠の比で、画像に収まる最も大きい長方形（object-fit: cover と同じ範囲） */
const baseCropSize = (image: CropImageSize, aspectRatio: number) =>
	image.width / image.height > aspectRatio
		? { width: image.height * aspectRatio, height: image.height }
		: { width: image.width, height: image.width / aspectRatio };

/** 拡大率 1、中央（object-fit: cover, object-position: center と同じ範囲） */
export const initialCropView = (image: CropImageSize): CropView => ({
	zoom: CROP_MIN_ZOOM,
	centerX: image.width / 2,
	centerY: image.height / 2
});

/** 拡大率を範囲に収め、切り抜きが画像からはみ出さないよう中心を寄せる */
export const clampCropView = (
	view: CropView,
	image: CropImageSize,
	aspectRatio: number
): CropView => {
	const zoom = clampZoom(view.zoom);
	const base = baseCropSize(image, aspectRatio);
	const halfWidth = base.width / zoom / 2;
	const halfHeight = base.height / zoom / 2;
	const clamp = (value: number, min: number, max: number) =>
		Math.min(max, Math.max(min, Number.isFinite(value) ? value : (min + max) / 2));
	return {
		zoom,
		centerX: clamp(view.centerX, halfWidth, image.width - halfWidth),
		centerY: clamp(view.centerY, halfHeight, image.height - halfHeight)
	};
};

/** 枠に写る範囲（元の画素） */
export const getCropRect = (
	view: CropView,
	image: CropImageSize,
	aspectRatio: number
): CropRect => {
	const clamped = clampCropView(view, image, aspectRatio);
	const base = baseCropSize(image, aspectRatio);
	const width = base.width / clamped.zoom;
	const height = base.height / clamped.zoom;
	return {
		x: clamped.centerX - width / 2,
		y: clamped.centerY - height / 2,
		width,
		height
	};
};

/**
 * 画像を動かす。dx・dy は枠の幅・高さに対する割合で、画像が動く向き（右へ 0.1 なら、枠の幅の 1 割だけ画像が右へ動く）
 */
export const panCropView = (
	view: CropView,
	image: CropImageSize,
	aspectRatio: number,
	dx: number,
	dy: number
): CropView => {
	const rect = getCropRect(view, image, aspectRatio);
	return clampCropView(
		{ ...view, centerX: view.centerX - dx * rect.width, centerY: view.centerY - dy * rect.height },
		image,
		aspectRatio
	);
};

/**
 * 拡大率を変える。anchorX・anchorY は枠の中の点（幅・高さに対する割合）で、その点に写る画像の点を動かさない。
 * 省くと枠の中心
 */
export const zoomCropView = (
	view: CropView,
	image: CropImageSize,
	aspectRatio: number,
	zoom: number,
	anchorX = 0.5,
	anchorY = 0.5
): CropView => {
	const rect = getCropRect(view, image, aspectRatio);
	const pointX = rect.x + anchorX * rect.width;
	const pointY = rect.y + anchorY * rect.height;
	const nextZoom = clampZoom(zoom);
	const base = baseCropSize(image, aspectRatio);
	const nextWidth = base.width / nextZoom;
	const nextHeight = base.height / nextZoom;
	return clampCropView(
		{
			zoom: nextZoom,
			centerX: pointX - anchorX * nextWidth + nextWidth / 2,
			centerY: pointY - anchorY * nextHeight + nextHeight / 2
		},
		image,
		aspectRatio
	);
};

/**
 * 切り抜く範囲を、元の画像の画素の境目に合わせる（書き出しで画素を引き伸ばしたり混ぜたりしないため）。
 * 範囲は画像の中にあるので、端を丸めても画像からはみ出さない
 */
export const toPixelRect = (rect: CropRect): CropRect => {
	const x = Math.round(rect.x);
	const y = Math.round(rect.y);
	return {
		x,
		y,
		width: Math.max(1, Math.round(rect.x + rect.width) - x),
		height: Math.max(1, Math.round(rect.y + rect.height) - y)
	};
};

/** 画像を読み込む。EXIF の向きは、ブラウザが表示と同じく適用する（naturalWidth・drawImage とも） */
export const loadImage = async (src: string): Promise<HTMLImageElement> => {
	const image = new Image();
	image.src = src;
	await image.decode();
	return image;
};

/** 切り抜いたファイルの品質（JPEG・WebP）。上限を超えたときだけ、この順に下げて作り直す */
export const CROP_QUALITY_STEPS = [0.92, 0.85, 0.75, 0.65] as const;

/** 品質を下げられる種類 */
const LOSSY_TYPES = ['image/jpeg', 'image/webp'];

/**
 * 切り抜いたファイルを作れなかった: 品質を下げても maxBytes に収まらない、またはブラウザがその大きさ・種類で
 * 書き出せなかった（canvas が使えない、書き出しが失敗する・空になる・別の種類になる）。画素数は縮めない
 */
export class CropTooLargeError extends Error {
	constructor() {
		super('The cropped image could not be written within the maximum file size');
		this.name = 'CropTooLargeError';
	}
}

/**
 * ファイルの rect の範囲を切り抜き、同じ名前・同じ種類・範囲の元の画素数のままのファイルにする。
 * EXIF の向きは画素に焼き込まれ、EXIF（位置情報など）は残らない。
 * maxBytes を超えたときだけ、JPEG・WebP は品質を CROP_QUALITY_STEPS の順に下げて作り直す。
 * 下限の品質でも超えるとき（品質を下げられない PNG は、初めの書き出しで超えたとき）と、
 * ブラウザが書き出せなかったときは CropTooLargeError を投げる
 */
export const cropImageFile = async (
	file: File,
	rect: CropRect,
	maxBytes = Number.POSITIVE_INFINITY
): Promise<File> => {
	const url = URL.createObjectURL(file);
	try {
		const image = await loadImage(url);
		const pixels = toPixelRect(rect);
		const requestedType = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
		const isLossy = LOSSY_TYPES.includes(requestedType);

		const canvas = document.createElement('canvas');
		canvas.width = pixels.width;
		canvas.height = pixels.height;
		const context = canvas.getContext('2d');
		if (!context) throw new CropTooLargeError();
		// 元の画素を 1 対 1 で写す
		context.drawImage(
			image,
			pixels.x,
			pixels.y,
			pixels.width,
			pixels.height,
			0,
			0,
			pixels.width,
			pixels.height
		);

		// 書き出せない（null・空）か、元の種類で書き出せない（ブラウザが別の種類にした）ときは失敗にする
		const encode = async (quality: number) => {
			const blob = await new Promise<Blob | null>((resolve) =>
				canvas.toBlob(resolve, requestedType, quality)
			);
			if (!blob || blob.size === 0 || blob.type !== requestedType) throw new CropTooLargeError();
			return blob;
		};
		const toFile = (blob: Blob) => new File([blob], file.name, { type: blob.type });

		const qualities = isLossy ? CROP_QUALITY_STEPS : CROP_QUALITY_STEPS.slice(0, 1);
		let blob = await encode(qualities[0]);
		for (const quality of qualities.slice(1)) {
			if (blob.size <= maxBytes) break;
			blob = await encode(quality);
		}
		if (blob.size <= maxBytes) return toFile(blob);
		throw new CropTooLargeError();
	} finally {
		URL.revokeObjectURL(url);
	}
};
