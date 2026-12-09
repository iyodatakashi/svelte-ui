import type { Meta, StoryObj } from '@storybook/sveltekit';
import ImageUploader from '#lib/sharedComponents/ImageUploader.svelte';
import ImageUploaderErrorExample from './ImageUploaderErrorExample.svelte';

const sampleImage = (from: string, to: string) =>
	`data:image/svg+xml,${encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
			'<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
			`<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>` +
			'</linearGradient></defs>' +
			'<rect width="120" height="120" fill="url(#g)"/>' +
			'<circle cx="60" cy="48" r="22" fill="#fff" fill-opacity="0.85"/>' +
			'<path d="M20 120c4-26 20-40 40-40s36 14 40 40z" fill="#fff" fill-opacity="0.85"/>' +
			'</svg>'
	)}`;

const sampleImageUrl = sampleImage('#f6d365', '#fda085');
const secondSampleImageUrl = sampleImage('#84fab0', '#8fd3f4');

const sampleCoverUrl = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120">' +
		'<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
		'<stop offset="0" stop-color="#a1c4fd"/><stop offset="1" stop-color="#c2e9fb"/>' +
		'</linearGradient></defs>' +
		'<rect width="360" height="120" fill="url(#sky)"/>' +
		'<path d="M0 120 L70 50 L130 100 L200 30 L280 95 L320 70 L360 100 L360 120Z" fill="#5b8c6a"/>' +
		'<circle cx="300" cy="32" r="14" fill="#fff6c9"/>' +
		'</svg>'
)}`;

const samplePortraitUrl = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600">' +
		'<rect width="400" height="600" fill="#f5e6d3"/>' +
		'<rect y="0" width="400" height="150" fill="#e07a5f"/>' +
		'<rect y="150" width="400" height="150" fill="#f2cc8f"/>' +
		'<rect y="300" width="400" height="150" fill="#81b29a"/>' +
		'<rect y="450" width="400" height="150" fill="#3d405b"/>' +
		'<text x="200" y="310" font-size="48" text-anchor="middle" fill="#fff">400 × 600</text>' +
		'</svg>'
)}`;

const sampleFile = () =>
	new File(
		[
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#a18cd1"/><text x="60" y="68" font-size="20" text-anchor="middle" fill="#fff">File</text></svg>'
		],
		'selected.svg',
		{ type: 'image/svg+xml' }
	);

const meta = {
	title: 'Forms/ImageUploader',
	component: ImageUploader,
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'An image uploader component with drag & drop support and preview functionality. Supports JPG, PNG, GIF, WebP, and SVG formats.'
			}
		}
	},
	tags: ['autodocs'],
	argTypes: {
		value: {
			control: false,
			description:
				'Bindable. Without `multiple`: one `File`, the URL (`string`) of an image that already exists, or `null`. With `multiple`: an array of `File` and URL strings; selected or dropped files are added to the end. A URL is shown as a preview.'
		},
		accept: {
			control: 'text',
			description: 'Accepted file types (supports .jpg, .jpeg, .png, .gif, .webp, .svg)'
		},
		multiple: {
			control: 'boolean',
			description: 'Allow multiple file selection'
		},
		maxFileSize: {
			control: 'number',
			description: 'Maximum file size in bytes'
		},
		width: {
			control: 'text',
			description: 'Width of each tile, the empty frame and the thumbnail (default: 120px)'
		},
		height: {
			control: 'text',
			description: 'Height of each tile (default: 120px). Ignored when `aspectRatio` is set.'
		},
		aspectRatio: {
			control: 'text',
			description: 'Height follows `width` at this ratio (e.g. "3 / 1")'
		},
		rounded: {
			control: 'boolean',
			description: 'Make each tile circular (or pill-shaped). Thumbnails are clipped to it.'
		},
		customStyle: {
			control: 'text',
			description:
				'Inline style for each tile, the box that draws the background and border (e.g. "border: none; border-radius: 0"). Thumbnails are clipped to the tile shape.'
		},
		disabled: {
			control: 'boolean',
			description:
				'Ignores choosing, dropping and removing, and dims the component like other disabled inputs. The remove buttons are hidden. Uploads and removals already running are not stopped.'
		},
		croppable: {
			control: 'boolean',
			description:
				'Before a selected or dropped image is added, it can be dragged and zoomed (pinch, wheel, the slider below the tile, or + / − and the arrow keys) inside its tile. Apply puts the cropped file (the part shown in the tile, in the original pixels, type and name) in `value` and calls `onchange` and `upload` with it. There is no Cancel button: Escape stops adjusting and leaves `value` as it was (after Apply, remove the image with its remove button). GIF and SVG files are added without cropping. With `multiple`, the images are adjusted one at a time. While adjusting, another image can be dropped: without `multiple` it replaces the one being adjusted; with `multiple` it waits at the end of the line.'
		},
		upload: {
			control: false,
			description:
				"`(file) => Promise<string>`. Saves a selected file right away and resolves with the URL of the saved image. Until it settles, only that file's tile shows a spinner; then the file in `value` is replaced by the URL. If it rejects, the file is taken out of `value`."
		},
		previewAdaptive: {
			control: 'boolean',
			description:
				'With an image, the tile height follows the image aspect ratio. Ignored when `aspectRatio` is set.'
		},
		icon: {
			control: 'text',
			description: 'Icon name to display'
		},
		iconSize: {
			control: 'number',
			description: 'Icon size in pixels'
		},
		iconFilled: {
			control: 'boolean',
			description: 'Whether the icon is filled'
		},
		iconWeight: {
			control: 'select',
			options: [100, 200, 300, 400, 500, 600, 700],
			description: 'Icon weight'
		},
		iconGrade: {
			control: 'number',
			description: 'Icon grade'
		},
		iconOpticalSize: {
			control: 'number',
			description: 'Icon optical size'
		},
		iconVariant: {
			control: 'select',
			options: ['outlined', 'rounded', 'sharp'],
			description: 'Icon variant'
		},
		placeholder: {
			control: 'text',
			description: 'Placeholder text (supports HTML)'
		},
		id: {
			control: 'text',
			description: 'ID for the root element'
		},
		removeFileAriaLabel: {
			control: 'text',
			description: 'Accessible label for the remove file button'
		},
		onchange: {
			control: false,
			action: 'changed',
			description:
				'Called with the new `value` when files are selected or dropped. Not called when an image is removed.'
		},
		remove: {
			control: false,
			description:
				'`(item) => Promise<unknown>`. Deletes the item in the background after it leaves `value`. If it rejects, the item comes back to where it was. Without `multiple`, an image chosen before it settles is uploaded after it settles.'
		},
		onError: {
			control: false,
			action: 'error',
			description:
				'Called once for each selected or dropped file that is not accepted, with `{ file, reason, message }`. `reason` is `"unsupported-type"` or `"too-large"`; `message` is ready to show. The component shows nothing itself.'
		},
		onRemove: {
			control: false,
			action: 'removed',
			description:
				'Called with the item (`File` or URL) whose remove button was pressed. `value` becomes `null` (single) or the array without that item (multiple). A notification only: it is not awaited. To delete the image on a server, use `remove`.'
		},
		// 新しいイベントハンドラのargTypes
		onfocus: {
			action: 'focused',
			description: 'フォーカスイベント'
		},
		onblur: {
			action: 'blurred',
			description: 'ブラーイベント'
		},
		onkeydown: {
			action: 'keydown',
			description: 'キーダウンイベント'
		},
		onkeyup: {
			action: 'keyup',
			description: 'キーアップイベント'
		},
		onmouseenter: {
			action: 'mouseenter',
			description: 'マウスエンターイベント'
		},
		onmouseleave: {
			action: 'mouseleave',
			description: 'マウスリーブイベント'
		},
		ontouchstart: {
			action: 'touchstart',
			description: 'タッチ開始イベント'
		},
		ontouchend: {
			action: 'touchend',
			description: 'タッチ終了イベント'
		},
		onpointerenter: {
			action: 'pointerenter',
			description: 'ポインターエンターイベント'
		},
		onpointerleave: {
			action: 'pointerleave',
			description: 'ポインターリーブイベント'
		}
	}
} satisfies Meta<typeof ImageUploader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: {
		value: null
	}
};

export const WithImage: Story = {
	args: {
		value: sampleImageUrl
	}
};

export const IconEmpty: Story = {
	args: {
		value: null,
		width: 96,
		height: 96,
		rounded: true
	}
};

export const IconWithImage: Story = {
	args: {
		value: sampleImageUrl,
		width: 96,
		height: 96,
		rounded: true
	}
};

export const CoverEmpty: Story = {
	args: {
		value: null,
		width: '100%',
		aspectRatio: '3 / 1',
		customStyle: 'border: none; border-radius: 0'
	}
};

export const CoverWithImage: Story = {
	args: {
		value: sampleCoverUrl,
		width: '100%',
		aspectRatio: '3 / 1',
		customStyle: 'border: none; border-radius: 0'
	}
};

export const CoverWithTallImage: Story = {
	args: {
		value: samplePortraitUrl,
		width: '100%',
		aspectRatio: '3 / 1',
		customStyle: 'border: none; border-radius: 0'
	}
};

export const Multiple: Story = {
	args: {
		value: [],
		multiple: true
	}
};

export const MultipleWithExistingImages: Story = {
	args: {
		value: [sampleImageUrl, secondSampleImageUrl, sampleFile()],
		multiple: true
	}
};

export const IconDisabled: Story = {
	args: {
		value: sampleImageUrl,
		width: 96,
		height: 96,
		rounded: true,
		disabled: true
	}
};

export const MultipleDisabled: Story = {
	args: {
		value: [sampleImageUrl, secondSampleImageUrl],
		multiple: true,
		disabled: true
	}
};

/** Each selected image is saved on its own: only its tile shows a spinner, for 2 seconds here. Removing hides the image at once; `remove` runs in the background (1 second here). */
export const MultipleUpload: Story = {
	args: {
		value: [sampleImageUrl],
		multiple: true,
		upload: (file: File) =>
			new Promise<string>((resolve) => {
				setTimeout(() => resolve(URL.createObjectURL(file)), 2000);
			}),
		remove: () => new Promise<void>((resolve) => setTimeout(resolve, 1000))
	}
};

export const Rectangle: Story = {
	args: {
		value: null,
		width: 300,
		height: 200
	}
};

export const CustomIcon: Story = {
	args: {
		value: null,
		icon: 'photo_camera'
	}
};

export const CustomPlaceholder: Story = {
	args: {
		value: null,
		placeholder: 'Click or drop image here<br />Max 5MB'
	}
};

export const AdaptivePreview: Story = {
	args: {
		value: sampleCoverUrl,
		previewAdaptive: true,
		width: 300
	}
};

/** The component shows no error itself. Pass `onError` and show `message` yourself (here in a `role="alert"` element below). */
export const ShowingErrors: Story = {
	args: { value: null, maxFileSize: 100 * 1024 },
	render: (args) => ({ Component: ImageUploaderErrorExample, props: args })
};

/** Choose a photo: it appears in the round tile, where you drag it and zoom it (pinch, wheel or the slider below). Apply crops it to the square behind the circle. Dropping another photo on the tile meanwhile starts over with that photo. */
export const IconCrop: Story = {
	args: {
		value: sampleImageUrl,
		width: 96,
		height: 96,
		rounded: true,
		croppable: true
	}
};

/** A full-width 3:1 cover: choose a tall photo and drag it to show the part you want. */
export const CoverCrop: Story = {
	args: {
		value: null,
		width: '100%',
		aspectRatio: '3 / 1',
		customStyle: 'border: none; border-radius: 0',
		croppable: true
	}
};

/** Choosing several photos adjusts them one at a time, each in the tile where it will be added. Photos dropped (or chosen with the add tile) meanwhile are adjusted after them. */
export const MultipleCrop: Story = {
	args: {
		value: [sampleImageUrl],
		multiple: true,
		croppable: true
	}
};

/** `upload` is called with the cropped file after Apply (here it waits 2 seconds and shows the cropped file). */
export const IconCropUpload: Story = {
	args: {
		value: sampleImageUrl,
		width: 96,
		height: 96,
		rounded: true,
		croppable: true,
		upload: (file: File) =>
			new Promise<string>((resolve) => {
				setTimeout(() => resolve(URL.createObjectURL(file)), 2000);
			})
	}
};
