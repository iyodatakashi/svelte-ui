import type { Meta, StoryObj } from '@storybook/sveltekit';
import FileUploader from '#lib/sharedComponents/FileUploader.svelte';
import FileUploaderErrorExample from './FileUploaderErrorExample.svelte';

const meta = {
	title: 'Forms/FileUploader',
	component: FileUploader,
	args: {
		value: undefined
	},
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'ファイルのドラッグ＆ドロップおよび選択機能を提供するコンポーネントです。アクセシビリティ、バリデーション、エラーハンドリングが組み込まれています。'
			}
		}
	},
	tags: ['autodocs'],
	argTypes: {
		accept: {
			control: 'text',
			description: 'Accepted file types (e.g. ".jpg,.png,.pdf")'
		},
		disabled: {
			control: 'boolean',
			description:
				'Ignores choosing, dropping and removing, and dims the component like other disabled inputs. The remove buttons are hidden. Uploads and removals already running are not stopped.'
		},
		upload: {
			control: false,
			description:
				"`(file) => Promise<unknown>`. Saves a selected file right away. Until it settles, only that file's item shows a spinner in place of the remove button. `value` keeps the `File`. If it rejects, the file is taken out of `value`."
		},
		customStyle: {
			control: 'text',
			description: 'Inline style for the box that draws the background and border'
		},
		value: {
			control: false,
			description:
				'Bindable. Without `multiple`: one `File` or `null`. With `multiple`: an array of `File`; selected or dropped files are added to the end.'
		},
		multiple: {
			control: 'boolean',
			description: 'Allow selecting multiple files'
		},
		maxFileSize: {
			control: 'number',
			description: 'Maximum allowed file size in bytes'
		},
		placeholder: {
			control: 'text',
			description: 'Placeholder text (HTML allowed)'
		},
		width: {
			control: 'text',
			description: 'Component width (number for px, or CSS length string)'
		},
		height: {
			control: 'text',
			description: 'Component height in pixels'
		},
		rounded: {
			control: 'boolean',
			description: 'Apply rounded style'
		},
		icon: {
			control: 'text',
			description: 'Material Symbols icon name'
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
			control: 'radio',
			options: ['outlined', 'rounded', 'sharp'],
			description: 'Icon variant'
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
				'Called with the new `value` when files are selected or dropped. Not called when a file is removed.'
		},
		remove: {
			control: false,
			description:
				'`(file) => Promise<unknown>`. Deletes the file in the background after it leaves `value`. If it rejects, the file comes back to where it was. Without `multiple`, a file chosen before it settles is uploaded after it settles.'
		},
		onError: {
			control: false,
			action: 'error',
			description:
				'Called once for each selected or dropped file larger than `maxFileSize`, with `{ file, reason: "too-large", message }`. `message` is ready to show. The component shows nothing itself.'
		},
		onRemove: {
			control: false,
			action: 'removed',
			description:
				'Called with the `File` whose remove button was pressed. `value` becomes `null` (single) or the array without that file (multiple). A notification only: it is not awaited. To delete the file on a server, use `remove`.'
		},
		// 新しいイベントハンドラのargTypes
		onfocus: {
			action: 'focused',
			description: 'Focus event'
		},
		onblur: {
			action: 'blurred',
			description: 'Blur event'
		},
		onkeydown: {
			action: 'keydown',
			description: 'Keydown event'
		},
		onkeyup: {
			action: 'keyup',
			description: 'Keyup event'
		},
		onmouseenter: {
			action: 'mouseenter',
			description: 'Mouseenter event'
		},
		onmouseleave: {
			action: 'mouseleave',
			description: 'Mouseleave event'
		},
		ontouchstart: {
			action: 'touchstart',
			description: 'Touch start event'
		},
		ontouchend: {
			action: 'touchend',
			description: 'Touch end event'
		},
		onpointerenter: {
			action: 'pointerenter',
			description: 'Pointer enter event'
		},
		onpointerleave: {
			action: 'pointerleave',
			description: 'Pointer leave event'
		}
	}
} satisfies Meta<typeof FileUploader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: {}
};

export const MultipleFiles: Story = {
	args: {
		multiple: true,
		placeholder: 'ファイルを複数選択できます<br />ドラッグ＆ドロップも可能です'
	}
};

export const MultipleWithFiles: Story = {
	args: {
		multiple: true,
		value: [
			new File(['a'], 'report.pdf', { type: 'application/pdf' }),
			new File(['b'], 'notes.txt', { type: 'text/plain' })
		]
	}
};

export const Disabled: Story = {
	args: {
		multiple: true,
		disabled: true,
		value: [
			new File(['a'], 'report.pdf', { type: 'application/pdf' }),
			new File(['b'], 'notes.txt', { type: 'text/plain' })
		]
	}
};

export const DisabledEmpty: Story = {
	args: {
		disabled: true
	}
};

/** Each selected file is saved on its own: only its item shows a spinner, for 2 seconds here. Removing hides the file at once; `remove` runs in the background (1 second here). */
export const MultipleUpload: Story = {
	args: {
		multiple: true,
		value: [new File(['a'], 'report.pdf', { type: 'application/pdf' })],
		upload: () => new Promise<void>((resolve) => setTimeout(resolve, 2000)),
		remove: () => new Promise<void>((resolve) => setTimeout(resolve, 1000))
	}
};

export const CustomSize: Story = {
	args: {
		width: '300px',
		height: 200
	}
};

export const Rounded: Story = {
	args: {
		rounded: true
	}
};

export const WithoutBorder: Story = {
	args: {
		customStyle: 'border: none; border-radius: 0'
	}
};

export const CustomPlaceholder: Story = {
	args: {
		placeholder: 'Click or drop files here<br />Max 10MB'
	}
};

/** The component shows no error itself. Pass `onError` and show `message` yourself (here in a `role="alert"` element below). */
export const ShowingErrors: Story = {
	args: { value: null, maxFileSize: 100 * 1024 },
	render: (args) => ({ Component: FileUploaderErrorExample, props: args })
};
