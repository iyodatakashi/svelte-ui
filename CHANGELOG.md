# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.92] - 2026-12-18

### Changed

- **Icon**: The icon no longer animates its own color changes. Its `transition` now covers only `transform`. Color changes come from the parent, which the icon inherits with `color: inherit`. If you switch `Icon`'s `color` prop directly, the color now changes at once instead of fading over `--svelte-ui-transition-duration`.

### Fixed

- **Nav / Button / IconButton / Fab / SegmentedControl / StepNav**: When these components animate their text color (for example, when a `Nav` item is selected), the icon now changes at the same speed as the label. Previously, in WebKit browsers such as Safari, the icon kept restarting its own transition toward the parent's in-between colors and finished well after the label.

## [0.0.91] - 2026-12-09

This release changes how `ImageUploader` and `FileUploader` hold their value, how `ImageUploader` draws its shape, and how both report files they do not accept. `ImageUploader` also gets `croppable`, which lets the user choose the part of an image to keep. Existing code needs the changes listed under **Breaking**.

### Breaking

- **ImageUploader `value`**: no longer a `FileList`. Without `multiple`, `value` is one `File`, the URL (`string`) of an image that already exists, or `null`. With `multiple`, `value` is an array of `File` and URL strings (`(File | string)[]`), so saved images and newly selected files can be held together. A URL in `value` is shown as a thumbnail. Selected or dropped files replace the value (single) or are added to the end (multiple), and `onchange` receives the new `value` in the same shape. Pressing the remove button sets `value` to `null` (single) or the array without that item (multiple). `reset()` sets `null` or `[]`. The props type is now `ImageUploaderSingleProps | ImageUploaderMultipleProps`, chosen by `multiple`.

  To migrate:

  - Without `multiple`: replace `files?.[0]` with `value`. Start from `null` or the saved image URL. Before uploading, check `value instanceof File`; a `string` is an image that is already saved.
  - With `multiple`: replace `Array.from(files)` and `files[i]` with the array itself. Start from `[]` or the saved image URLs. To upload only new images, use `value.filter((item) => item instanceof File)`.
  - If you set `value` to a `FileList` yourself, pass `Array.from(fileList)` (multiple) or `fileList[0] ?? null` (single).

- **FileUploader `value`**: no longer a `FileList`, the same as `ImageUploader`. Without `multiple`, `value` is one `File` or `null`. With `multiple`, `value` is `File[]`, and selected or dropped files are added to the end. `onchange` receives the new `value` in the same shape. Pressing the remove button sets `value` to `null` (single) or the array without that file (multiple); with `multiple`, removing the last file now leaves `[]` instead of `null`. `reset()` sets `null` or `[]`. The props type is now `FileUploaderSingleProps | FileUploaderMultipleProps`, chosen by `multiple`.

  To migrate: without `multiple`, replace `files?.[0]` with `value`; with `multiple`, replace `Array.from(files)` and `files[i]` with the array itself and start from `[]`.

- **ImageUploader shape**: the empty frame and the thumbnails are now drawn as the same "tile". Each tile has the size from `width` and `height` (or `aspectRatio`), one corner rounding and one border, and the thumbnail is clipped to the tile's shape. Before, the frame and the thumbnail had separate rounding rules, so they could differ (for example, `rounded` with `previewStyle="plain"` gave a square thumbnail).
  - `previewStyle` is removed. For the old `plain` look, pass `customStyle="border: none; border-radius: 0"`. For `framed` (the default), remove the prop.
  - The `--svelte-ui-image-uploader-preview-border-radius` and `--svelte-ui-image-uploader-preview-border-radius-rounded` tokens are removed. If you set them, set `--svelte-ui-image-uploader-border-radius` and `--svelte-ui-image-uploader-border-radius-rounded` instead; they now round both the frame and the thumbnail.
  - A tile with an image is exactly `width` × `height` (with `previewAdaptive`, the height follows the image instead). An empty tile is at least that size and grows taller only when the icon and placeholder do not fit, as before.

- **`ImageUploaderPreviewProps` is no longer exported.** The preview component is now the internal `ImageUploaderTile`, which draws one whole tile (frame, image, remove button). Remove any import of `ImageUploaderPreviewProps`; there is no replacement, since the tile is not part of the public API.

- **ImageUploader / FileUploader: no built-in error message**: the components no longer add a red message line below themselves (`.image-uploader__error-message`, `.file-uploader__error-message`, with `role="alert"`) when a file is not accepted. That line made the layout grow only on errors, and errors from `upload` and `remove` were already shown by the app, so there were two ways of showing errors. A file that is not accepted is still left out, and the other files of the same selection are still added. Instead, the new `onError` callback is called once for each such file, before `onchange`, with `{ file, reason, message }`:
  - `reason`: `'unsupported-type'` (not a supported image type; `ImageUploader` only, since `FileUploader` only narrows the dialog with `accept`) or `'too-large'` (larger than `maxFileSize`).
  - `message`: the same localized text as before (`imageUploader.unsupportedFileFormat`, `imageUploader.fileSizeExceeded`, `fileUploader.maxFileSizeError`), ready to show.

  This also fixes a problem of the old line: when several files were selected, it showed only the result of the last file checked, so an error disappeared if an accepted file came after it.

  The component no longer announces these errors to screen readers either; show the message in an element with `role="alert"` (or your app's own notification) so it is announced.

  To migrate: pass `onError` and show `message` yourself, for example `onError={(error) => (message = error.message)}` with `<p role="alert">{message}</p>`. If your styles or tests selected the `__error-message` elements, remove them. The new `UploaderError` and `UploaderErrorReason` types describe the argument.

- **FileUploader structure**: the root element (`data-testid="file-uploader"`) is now a `div` that draws the background and border. The choose button is `button.file-uploader__button` inside it, and the remove buttons are no longer nested in it. The `rounded` class is renamed to `file-uploader--rounded`. If your tests or styles selected `button.file-uploader` or `.rounded`, update them.

### Added

- **ImageUploader / FileUploader**: `onRemove` callback, called with the removed item (`File`, or a URL in `ImageUploader`) when its remove button is pressed, right after the item leaves `value`. It is a notification only and is never awaited, whatever it returns. `onchange` is not called on removal.
- **ImageUploader / FileUploader**: `customStyle`, applied to the box that draws the background and border, like other components. In `ImageUploader` it is applied to every tile, so the empty frame and the thumbnails share the shape (for example `customStyle="border: none; border-radius: 0"`).
- **ImageUploader**: `aspectRatio` (for example `"3 / 1"`). The tile height follows `width` at this ratio, and `height` is ignored. With `width="100%"` this gives a full-width cover image.
- **ImageUploader**: `upload`, a function `(file: File) => Promise<string>` that saves a selected file right away and resolves with the URL of the saved image. It is called once for each selected or dropped file. Until it settles, only that file's tile shows a spinner and has no remove button; the other tiles and the add tile still work. When it resolves, the file in `value` is replaced by the URL (the image is loaded first, so the thumbnail does not blink). When it rejects, the file is taken out of `value`; without `multiple`, the previous value comes back. Show the error in your own function. Without `multiple`, choosing and dropping are ignored while the image is being saved. `onchange` is called when the files are selected, not again when the URL arrives. An upload in progress cannot be cancelled.
- **FileUploader**: `upload`, a function `(file: File) => Promise<unknown>` that saves a selected file right away. It works like `ImageUploader`'s `upload`, except that `value` keeps the `File` (`FileUploader` does not hold URLs), so the resolved value is not used. Until it settles, only that file's item shows a spinner in place of its remove button; the other items and choosing more files (with `multiple`) still work. When it rejects, the file is taken out of `value`; without `multiple`, the previous file comes back. Show the error in your own function. Without `multiple`, choosing and dropping are ignored while the file is being saved. `onchange` is called when the files are selected, not again when the upload finishes. An upload in progress cannot be cancelled.
- **ImageUploader / FileUploader**: `remove`, a function `(item) => Promise<unknown>` that deletes an item whose remove button was pressed (the pair of `upload`). The item leaves `value` at once, with no spinner, and `onRemove` is called; `remove` then runs in the background. If it rejects, the item comes back to where it was, even if other items were added or removed meanwhile, and you show the error; neither `onRemove` nor `onchange` is called again. The item is put back into the current `value`, so a value you set from outside meanwhile (for example from a subscription) is kept, and an item that is already back is not added twice. Without `multiple`, the item comes back only while the value is still empty; and an image or file chosen before `remove` settles is shown with its spinner at once but uploaded only after `remove` settles, so the server sees the delete before the new upload. If `remove` fails in that case, the newly chosen one stays.
- **ImageUploader / FileUploader**: `disabled` (default `false`), following the other form components. The choose button and the file input are disabled (so they cannot be focused), choosing, dropping and removing are ignored, the remove buttons are hidden, and the event callbacks (`onfocus`, `onkeydown` and so on) are not called, as in `Input`. The whole component is dimmed with `--svelte-ui-input-disabled-opacity` and shows the `not-allowed` cursor, like `Input` and `Select`; tiles with images and file items are dimmed with it. With `multiple`, every tile or item and the add tile stop. Uploads and removals already running are not stopped: their spinners stay, and when they finish the result is applied as usual (the URL replaces the file, or a failed removal puts the item back).
- **ImageUploader**: `croppable` (default `false`) lets the user choose which part of a selected or dropped image is shown, before it is added. Without it, nothing changes.
  - The image appears in its tile (without `multiple`, in place of the current image; with `multiple`, before the add tile) and is dragged inside the tile to move it. It is zoomed with a pinch, the mouse wheel or a trackpad pinch, or the slider below the tile. The tile shows exactly the part that will be kept, in the tile's own shape.
  - The zoom buttons, the zoom slider and the Apply button float just below the tile (above it when there is no room below, and kept inside the screen). They are in the top layer, so the component's height and the layout around it do not change, and they are not cut off inside a `Dialog` or a scrolling container. They follow the tile when the page scrolls.
  - Apply crops the image and then works as if the cropped file had been selected: it goes into `value`, and `onchange` and `upload` receive it. There is no Cancel button, so it cannot be pressed instead of Apply by mistake and lose the adjustment. Escape stops adjusting and leaves `value` as it was, and the same file can be chosen again; to drop an image after Apply, use its remove button as usual. With `multiple`, the selected images are adjusted one at a time, and Escape skips only the current one; the next one comes right after.
  - While an image is being adjusted, the tile does not open the file dialog and shows no remove button. Files are still checked before adjusting: `onError` receives the original file.
  - Files can still be dropped while an image is being adjusted, and the tile shows it like an empty tile does (only when files are dragged in; dragging the image to move it does not). Without `multiple`, a dropped image replaces the one being adjusted and the adjustment starts over from the center; a GIF or SVG ends the adjustment and is added as is; a file that is not accepted goes to `onError`, and the adjustment continues. With `multiple`, images dropped on the adjusted tile or on the add tile, or chosen with the add tile, are adjusted after the ones already waiting.
  - Keyboard: the tile takes the focus when adjusting starts. The arrow keys move the image (with Shift, farther), `+` and `-` zoom, Enter applies and Escape stops adjusting. Tab reaches the slider and the buttons. Afterwards the focus goes back to the choose button. The tile's accessible name explains these keys.
  - The cropped file keeps the original pixels of the part kept (it is never scaled), the original type (JPEG, PNG or WebP) and the original name. It is a rectangle even with `rounded`, which only shows it as a circle. The EXIF orientation is applied to the pixels, and other EXIF data (such as the location) is not kept. GIF (to keep animations) and SVG (to keep vector images) files are added without cropping.
  - Rewriting the image can make the cropped file larger than the original (for example, a 1.89 MB JPEG became 2.03 MB), so it could go over `maxFileSize` even though the original was checked. Only when it is larger than `maxFileSize` are JPEG and WebP saved again at quality 0.85, 0.75 and then 0.65 (instead of the usual 0.92), stopping at the first that fits. The number of pixels is never reduced to make it fit. If it still does not fit (a PNG cannot be given a lower quality, so a PNG that is too large does not fit), or if the browser cannot write the cropped image at that size in the original type (the type is never changed), `onError` is called with the original file and `reason: 'too-large'` (the same message as for a file that is too large when chosen), the image is not added, and its adjustment ends (with `multiple`, the next image comes). Files are still checked as before when they are chosen.
  - With `previewAdaptive` and no `aspectRatio`, the frame keeps the image's own ratio, so only zooming crops.
- While `upload` is pending, the root of both components gets `aria-busy="true"` (in `FileUploader`, the file's item too), and the spinner is `LoadingSpinner` with its defaults. Without `multiple`, the choose button gets `aria-disabled="true"` and the `wait` cursor meanwhile; it stays focusable.
- New `ImageUploaderItem`, `ImageUploaderSingleProps`, `ImageUploaderMultipleProps`, `FileUploaderSingleProps`, `FileUploaderMultipleProps`, `UploaderError` and `UploaderErrorReason` types.
- New theme tokens `--svelte-ui-image-uploader-image-border-color` (the border of a tile with an image) and `--svelte-ui-image-uploader-border-radius(-rounded)`. `--svelte-ui-image-uploader-bg` is now used for the empty tile background (before, it was defined but not used, and the tile used `--svelte-ui-form-bg` directly); its default changes from `--base-50-transparent` to `--svelte-ui-form-bg`, which keeps the previous look.

### Fixed

- **`styles/optional/fonts.scss`**: `code`, `kbd`, `samp` and `pre` (and everything inside them) now use Roboto Mono, falling back to the same Japanese fonts as body text and then `monospace`. Before, the `body *` rule gave them the body font, so code was not monospaced even though Roboto Mono was loaded. The new rule is more specific than `body *`, so it works whatever order the styles load in. If your app set a monospace font on these elements to work around this, you can remove it.
- **ImageUploader**: The choose button now shows the focus ring when focused with the keyboard.
- **ImageUploader**: The remove button can now be reached with the keyboard. It is shown on hover as before, and also while keyboard focus is inside the tile (`:focus-visible`); after a mouse click it disappears when the pointer leaves. On devices without hover (touch screens) it is always shown.
- **FileUploader**: The remove buttons can now be reached with the keyboard. They were nested inside the choose button before.
- **ImageUploader**: `previewAdaptive` now sets the tile height from the image aspect ratio as intended. An invalid style rule in the preview was removed.
- **ImageUploader**: The thumbnail of a selected file now releases its object URL when the file is replaced or removed.
- **ImageUploader**: After an image is removed, the empty tile no longer fades in; its background and border change at once (also when an image is selected). Hover and drag colours still change smoothly. The tile element is kept, so keyboard focus stays on the choose button.

## [0.0.90] - 2026-11-24

### Removed

- **IconButton**: Removed the `icon` prop. It was accepted but never rendered. Pass the icon name as children instead (`<IconButton>home</IconButton>`).
- **ColorPicker**: Removed the `iconVariant` prop. It had no visible effect.

### Fixed

- **Input**: The clear button now uses `clearButtonAriaLabel` as its accessible name. Previously it always used the built-in label.
- **Textarea**: `iconWeight`, `iconGrade` and `iconOpticalSize` now apply to the clear button. Previously they were ignored. By default the clear button looks the same as before.
- **Datepicker**: When you move to another month, the date cells no longer fade their highlight from the previous month's state. The new month appears with its highlights in place at once.
- **FileUploader / ImageUploader**: With `multiple`, removing one file no longer re-renders the remaining previews, so their images are not reloaded.

## [0.0.89] - 2026-11-21

### Added

- **Tooltip**: New component that shows a short label next to an element. Wrap the element and pass `text` (for example `<Tooltip text="Bold (⌘B)"><IconButton … /></Tooltip>`). It appears 0.4 seconds after the pointer rests on the element (`delay`), and at once when the element gets keyboard focus. It hides when the pointer leaves, focus moves away, the element is pressed, or Escape is pressed. The text is set as the element's `aria-describedby`, keeping any description it already has. `position` chooses the side (`top`, `bottom` (default), `left`, `right`) and flips to the opposite side when there is no room; `margin` sets the gap. The tooltip is shown in the top layer, so scrolling containers and `overflow: hidden` do not cut it off. Colors and sizes follow the new `--svelte-ui-tooltip-*` theme variables, which use the inverse surface and text colors by default.
- New `TooltipPosition` type.

## [0.0.88] - 2026-11-20

### Fixed

- **Icon fonts**: While the Material Symbols fonts are loading, icons no longer show their ligature name (for example `home`) as plain text. `styles/icons` now requests the fonts with `display=block`, so the icon stays blank until the font arrives. If you load Material Symbols yourself instead of using `styles/icons`, add `display=block` to your font URL as well.

## [0.0.87] - 2026-11-19

### Fixed

- **Popup**: A popup opened near the edge of the screen no longer runs slightly past it. This affected every component built on `Popup`, including `Select`, `MultiSelect`, `Combobox`, `Datepicker` and `PopupMenu`.
- **Select**: With `inline`, the dropdown arrow now lines up with the selected text when the text is Japanese (or any text drawn in a fallback font) and `line-height` is `normal`. Previously the arrow sat a couple of pixels too high.

## [0.0.86] - 2026-11-15

### Added

- **Button**: New `textColor` prop to change only the label and icon color, in every `variant`. With `filled`, the background stays the theme color (or `color`) while the text uses `textColor`. With the other variants, `textColor` takes precedence over `color` for the text.

## [0.0.85] - 2026-11-13

### Changed

- **SegmentedControl**: The options are now passed as `options`, the same as `RadioGroup`, so you can switch between the two without rewriting the data. The option type is now `SegmentedControlOption`, built on `Option`. `value` and `onchange` now use `OptionValue`, so values can also be numbers or booleans.
- **SegmentedControl**: `value` now defaults to `undefined` instead of `''`.
- **Nav**: `selectedVariant="underline"` is now only accepted with `variant="horizontal"` (the default). With `vertical` or `mobile` it showed no selected state, so it is now a type error.

### Deprecated

- **SegmentedControl**: `items` and the `SegmentedControlItem` type still work, but will be removed in 0.0.100. Use `options` and `SegmentedControlOption` instead.

### Fixed

- **Nav**: `textColor` and `selectedTextColor` now apply to every `variant` and `selectedVariant`. Before, they only took effect with `variant="horizontal"` and `selectedVariant="underline"`.

## [0.0.84] - 2026-11-10

### Fixed

- **Textarea**: When the content overflows (with `maxHeight`, or with `autoResize={false}`), the scrollbar now appears at the edge of the field instead of inside its padding, where it could overlap the text.

## [0.0.83] - 2026-11-04

### Fixed

- **Input**: Pressing Enter in an Input inside a `<form>` now submits the form, as with a native input. Outside a form, Enter still confirms the input by removing focus.

## [0.0.82] - 2026-11-04

### Added

- New `@14ch/svelte-ui/styles/tokens` entry with only the design tokens (CSS variables and the dark / high-contrast switches). It has no external requests and no rules on elements, so packages that embed svelte-ui components can load it without affecting the host page. Components render the same with it as with the full `@14ch/svelte-ui/styles`.
- New `@14ch/svelte-ui/styles/icons` entry with only the Material Symbols fonts. Load it when components render icons (`Icon`, `IconButton`, `Fab`, `icon` props, and built-in icons such as clear buttons, popup arrows, pickers and PopupMenu check marks).

### Changed

- Components no longer rely on the page-wide rules in `@14ch/svelte-ui/styles` (`box-sizing`, the `button` reset, `dialog` text color, the autofill background, `.sr-only`); each component carries the rules it needs. `@14ch/svelte-ui/styles` still loads everything, so existing apps look the same.
- Dark theme tokens are now defined with zero specificity (`:where([data-theme='dark'])`), like the light ones. Your own overrides now win regardless of stylesheet order. To change a dark value, override it with `[data-theme='dark']`.
- The package now declares `sideEffects` (only CSS files), so bundlers can drop unused components and dependencies. For example, an app that only uses `Dialog` no longer bundles `dayjs`, `dompurify` or other components.
- `sass` is no longer installed as a runtime dependency. It is now an optional peer dependency, needed only if you import the `.scss` files directly.

### Fixed

- **Popup** and components built on it: The popup no longer appears near the center of the screen instead of below its anchor on pages without a CSS reset.
- Screen reader announcements (for example, when a Dialog opens) are no longer visible on the page when only `styles/tokens` is loaded.

## [0.0.81] - 2026-11-03

### Fixed

- **Input** / **Textarea**: Text filled in by the browser's autofill no longer turns black and unreadable in dark mode. Autofilled fields now use `--svelte-ui-text-color` for the text and caret.

## [0.0.80] - 2026-11-03

### Fixed

- **Radio** / **Checkbox**: On touch devices, the icon and label are now vertically centered in the enlarged touch target instead of sitting near its top, so they line up with neighboring components.
- **Radio** / **Checkbox**: The `small` and `large` sizes now use their own minimum height, so the icon and label are no longer slightly offset toward the top.

## [0.0.79] - 2026-11-03

### Changed

- **Modal** / **Dialog** / **Drawer** / **ConfirmDialog**: Elements inside the dialog are no longer given the dialog's own focus outline. Library components now show the same focus ring inside a dialog as outside it, and plain elements without their own focus style get the browser's default focus ring.

### Fixed

- **Modal** / **Dialog** / **Drawer** / **ConfirmDialog**: A dialog opened from inside another dialog (for example, a Dialog inside a Drawer) no longer shows an outline around the whole dialog.

## [0.0.78] - 2026-11-02

### Fixed

- **Modal** / **Dialog** / **ConfirmDialog**: On iOS Safari, the dialog no longer collapses to zero height and stays invisible behind the backdrop when opened.

## [0.0.77] - 2026-11-02

### Fixed

- **Popup** and components built on it: On mobile, the popup no longer sticks to the top-left corner while opening and then jumps into place. The opening and closing scale animation now also plays in browsers where it was previously skipped.

## [0.0.76] - 2026-10-28

### Added

- **PopupMenu** / **PopupMenuButton**: New `checked` field on `MenuItem` for showing the selected item. Items with `checked` are exposed as `menuitemradio` with `aria-checked`, and show a check mark in the icon column; unchecked items keep the same space so labels line up. `icon` is not shown on these items.
- **Modal** / **Dialog** / **Drawer** / **ConfirmDialog**: New `closeIfEscape` prop (default `true`). Set it to `false` to keep the dialog open when Escape is pressed.
- New `--svelte-ui-popupmenu-disabled-opacity` variable.

### Fixed

- **PopupMenu** / **PopupMenuButton**: `MenuItem.disabled` now takes effect. Disabled items get `aria-disabled="true"` and a dimmed look, and clicking them or pressing Enter / Space does nothing and keeps the menu open. They can still receive focus with the arrow keys. Disabled link items do not navigate.

## [0.0.75] - 2026-10-25

### Added

- **Select** / **MultiSelect** / **Combobox** / **Datepicker** / **Nav**: New `mobileFullscreen` prop to show the popup as a bottom sheet on mobile.
- **Input**: New `leftContent` snippet for showing custom content on the left side.
- New `--svelte-ui-overlay-bg` variable for the overlay color behind modal surfaces.

### Changed

- **Popup** / **PopupMenu** / **PopupMenuButton** / **Select** / **MultiSelect** / **Datepicker**: `mobileFullscreen` now defaults to `false`. Pass it to keep the bottom sheet on mobile.
- **Popup**: The bottom sheet now has an overlay behind it.
- **Popup**: Animation durations now follow `--svelte-ui-transition-duration`.
- **Nav**: `childrenVariant="bottom-sheet"` has been removed. The `mobile` variant now defaults to `popup`; pass `mobileFullscreen` to show it as a bottom sheet on mobile. The `--svelte-ui-nav-bottom-sheet-*` variables have been removed.
- **Dialog**: `--svelte-ui-dialog-padding` is replaced by `--svelte-ui-dialog-non-scrollable-header-padding` and `--svelte-ui-dialog-scrollable-header-padding`.

### Fixed

- **Textarea**: With `clearable`, `padding` in `customStyle` no longer misplaces the clear button or gets overwritten.
- **ColorPicker**: The swatch now lines up with the text when `customStyle` sets a `padding`.

## [0.0.74] - 2026-10-24

### Changed

- **Dialog** / **Drawer**: The header height is now decided differently depending on `scrollable`, matching how the header is drawn in each mode. Without `scrollable` the header has no divider and reads as part of the body, so its height follows its padding and content, as before. With `scrollable` the header is a fixed bar separated by a divider, so its height comes from `--svelte-ui-dialog-header-height` / `--svelte-ui-drawer-header-height` and its vertical padding is dropped. Those variables previously had no effect, because the default title needs more height than their 56px value; setting one now resizes the bar, which is useful for lining a drawer header up with a page header. A scrollable header with default settings is 56px tall instead of 68px.

### Fixed

- **Dialog** / **Drawer**: The header is no longer squashed when the body is long. The header declared a `min-height`, which cancels a flex item's automatic minimum size, so once the dialog reached its maximum height the header shrank below its content and clipped it — a title-only dialog dropped from 68px to 56px, and a custom `header` snippet needing 140px was forced into 56px.

## [0.0.73] - 2026-10-24

### Changed

- **Drawer**: `ariaLabel` no longer defaults to `"Drawer"`. The default always filled `aria-label`, which outranks the title, so a drawer with a `title` was announced as "Drawer". The literal is now used only when neither `title` nor `ariaLabel` is given.
- **Dialog** / **Drawer**: The accessible name comes from either `aria-label` or `aria-labelledby`, never both, since the latter wins and silently discards the former. An explicit `ariaLabel` takes precedence over `title`.

### Fixed

- **Dialog** / **Drawer**: A dialog given a `title` now has an accessible name. `aria-labelledby` pointed at a fixed id that no element carried — the title element only got an id when `id` was passed, and even then the value did not match — so screen readers announced an unnamed dialog. The title and description elements now always carry an id, generated when `id` is omitted, and the references point at them. Passing a `header` snippet replaces the title element, and in that case `title` is used as the `aria-label`.
- **Datepicker** / **DatepickerCalendar**: The date grid now has an accessible name. Its `aria-labelledby` pointed at a fixed id that the month label did not carry.
- **FileUploader**: `aria-describedby` no longer points at a missing element. It now references the visible description text.

## [0.0.72] - 2026-10-10

### Added

- Drop shadows are now themeable through `--svelte-ui-shadow-color-strong`, `--svelte-ui-shadow-color` and `--svelte-ui-shadow-color-weak`. They set only the color of the elevation shadows; offsets, blur and spread stay per component.
- Surfaces that float above the page have their own color, `--svelte-ui-surface-elevated-color`. In the light theme it matches `--svelte-ui-surface-color`; in the dark theme it is one step lighter.

### Changed

- **Popup** / **Modal** / **Dialog** / **Drawer** / **ConfirmDialog** / **PopupMenu** / **Combobox** / **Snackbar** / **Fab** / **Nav**: Floating surfaces now read as lifted in the dark theme. Both themes used the same near-transparent black shadow, which barely registers against a dark background, and every surface used the same color as the page, so a popup with no backdrop blended into it. Shadows are about three times stronger in dark, and popups, dialogs, sheets and dropdown lists are drawn one step lighter than the page. The light theme is unchanged apart from two shadow values rounded onto the shared scale: **PopupMenu** and **Snackbar** go from 15% to 14% opacity, and **Popup**'s mobile bottom sheet from 10%/6% to 12%.

### Fixed

- Buttons without an explicit color no longer render black text in the dark theme. The base stylesheet reset the background, border and font of `button` but left `color`, and the browser default wins over inheritance, so the text stayed black whatever the theme. This affected **Datepicker**'s trigger and **FileUploader**'s drop zone, as well as any plain `<button>` placed in a dark UI.

## [0.0.71] - 2026-10-10

### Fixed

- **Input** / **Combobox** / **Select** / **MultiSelect**: Icons and clear buttons now line up with the text when `customStyle` sets a vertically asymmetric `padding`. The decorations were centered on the field's box while the text is centered inside the padding, so a value such as `padding: 24px 12px 8px` left the icon sitting 8px above the text — 20px for an inline **Select**. Positions without `customStyle` are unchanged.
- **ColorPicker**: `customStyle` is no longer applied twice. It was set on the wrapper as well as forwarded to the underlying **Input**, so a `padding` counted twice and made the component taller than requested. The color swatch sits outside the field and cannot follow its padding, so a vertically asymmetric `padding` still offsets it from the text.

## [0.0.70] - 2026-10-09

### Added

- **StepNav**: New `width` / `minWidth` / `maxWidth` props, taking a px number or a CSS string like **Input** and **Textarea**. In the horizontal layout the step list scrolls horizontally when the steps do not fit within the given width.

### Changed

- **Input** / **Textarea**: `customStyle` is now applied to the field's box — the top-level element that draws the background and the border — instead of the inner input element and text layers. The box also owns the `padding`, so `customStyle` reaches the background, border, border-radius, padding and width through a single element, the way it already did for **Button**, **Select** and **MultiSelect**. Two consequences:
  - A vertical `padding` in `customStyle` now makes the box taller, instead of only shrinking the text area inside a fixed-height box. Horizontal padding, the space reserved for icons, and every dimension without `customStyle` are unchanged.
  - A `width` in `customStyle` now sizes the field itself rather than the inner input element. The `width` / `minWidth` / `maxWidth` props still take precedence when they are set.
- **Input** / **Textarea**: The focus ring is drawn on the field's box rather than on the input element, so it surrounds the whole field regardless of the field's padding.
- **StepNav**: Markers for upcoming, in-progress and error steps are no longer filled with the surface color, so the background behind the component shows through the circle. Only completed steps keep the accent fill. The ring around the viewing step is now drawn with `outline` and `outline-offset` instead of a two-layer `box-shadow`, so the gap between the marker and the ring is transparent as well. The ring's size and color still come from `--svelte-ui-step-nav-ring-width` / `--svelte-ui-step-nav-ring-offset` / `--svelte-ui-step-nav-ring-color`.

### Fixed

- **Input** / **Textarea**: Setting `background-color` through `customStyle` no longer erases the field's border. The background and border were drawn by an inner wrapper while `customStyle` landed on the input element layered above it, so a custom background painted over the border.
- **Input** / **Textarea** / **Combobox** / **ColorPicker** / **Select** / **MultiSelect**: The space reserved for icons, clear buttons and the color swatch is no longer removed when `customStyle` sets `padding`. The space was reserved as padding on the very element `customStyle` is applied to, so any `padding` wiped it out and the text ran under the decoration. Padding on the other sides still applies; override `--svelte-ui-*-icon-space` to change the reserved width.
- **Select** / **MultiSelect**: The dropdown icon no longer overflows 20px past the right edge of the trigger.

## [0.0.69] - 2026-10-05

### Added

- **Select** / **MultiSelect**: Options can now be separated with dividers. `options` accepts `'separator'` entries alongside `{ label, value, disabled? }`, the same way **PopupMenu** takes `'separator'` in `menuItems`.
- **Select**: New `position` prop (a `PopupPosition`, default `'bottom-left'`) controls where the dropdown opens relative to the field, matching **MultiSelect**.
- Text colors can also be overridden as `--svelte-ui-text-weak-color` / `--svelte-ui-text-inverse-weak-color`, matching the `weak` naming used for borders. The existing `subtle` names keep working.

### Changed

- **Select** is no longer a styled native `<select>`. It is now built on **Popup** with a `role="listbox"` dropdown, like **MultiSelect** and **Combobox**, because the native element cannot express dividers or custom option rendering. The dropdown is drawn by the library, so its appearance no longer depends on the browser: the selected option carries a leading check mark, and option rows follow the theme. Keyboard behavior is preserved: arrow keys, `Home` / `End`, `Enter` / `Space`, `Escape`, and first-letter type-ahead, with the highlighted option reported through `aria-activedescendant`. When `name` is set, the value is submitted through a hidden input, so form submission keeps working. This brings breaking changes:
  - The `size` prop (number of visible rows) was removed; multi-row display was specific to the native element.
  - `SelectProps` no longer extends `HTMLSelectAttributes`, and extra props are no longer forwarded to the underlying element, so native-only attributes such as `autocomplete`, `form` or `multiple` can no longer be passed.
  - `required` now only sets `aria-required`. Native form validation no longer applies, as with other custom form components.
- **MultiSelect**: The dropdown is now themed by the same `--svelte-ui-select-*` variables as **Select**, instead of borrowing `--svelte-ui-combobox-options-max-height` for its height and `--svelte-ui-input-icon-space-inline` for inline spacing. The two components differ only in single versus multiple selection, so one theme override now covers both. As a result the dropdown's maximum height changes from 200px to 280px, matching **Select**.

### Fixed

- **MultiSelect**: The dropdown's minimum width is applied again. The width floor was declared in the stylesheet while the trigger width was set inline on the same element, so the inline style always won and the floor (160px) had no effect — a dropdown anchored to a narrow field could render narrower than intended. The dropdown is now at least as wide as the trigger and never narrower than `--svelte-ui-select-options-min-width`.

## [0.0.68] - 2026-09-28

### Fixed

- **RadioGroup** / **Radio** / **ColorPicker** / **StepNav** / **Checkbox**: Passing `undefined` for a value prop no longer crashes the component. `Radio`'s `currentValue`, `ColorPicker`'s `value`, `StepNav`'s `value` and `Checkbox`'s `indeterminate` declared a fallback value, so binding `undefined` to them threw Svelte's `props_invalid_value` error — in production builds as well as in development. Their types accept `undefined`, and `RadioGroup` binds its own `value` straight through to `Radio`, so rendering a `RadioGroup` with no selected value (for example a field missing from the loaded data) always crashed. These props now accept `undefined` and render as unselected.
- **ColorPicker**: `value` is no longer overwritten with `#000000` when it is `undefined`. The native color input was bound directly to `value`, and such a binding adopts the element's own value when it receives `undefined`, writing black back into the bound variable.
- **Select** / **MultiSelect**: `focusStyle` now takes effect. The focus outline was applied unconditionally, so `focusStyle="none"` still drew an outline and `focusStyle="background"` drew both an outline and no background, because the background rule lost to the default design variant.

## [0.0.67] - 2026-09-17

### Fixed

- **PopupMenu** / **PopupMenuButton**: Menu items in the rendered list are now keyed. Without a key, changing the order of `menuItems` while the menu was open could leave the internal element references pointing at the wrong entries, so arrow-key navigation could focus the wrong item.

## [0.0.66] - 2026-09-17

### Fixed

- **Popup** / **PopupMenu** / **PopupMenuButton** / **Modal** / **Dialog** / **Drawer** / **ConfirmDialog** / **Snackbar**: Closing now completes even when CSS animations do not run (animations disabled by the host page, `animation: none`, or a test environment). These components waited for an `animationend` event before finishing the close, so with no animation the event never fired: the element stayed in the browser top layer, `onClose` was never called, and the leftover overlay swallowed clicks — they landed on the right elements, but their handlers never ran. A left-open `<dialog>` made the rest of the page unusable. Snackbars additionally stayed in the queue forever.
- **Popup** / **PopupMenu** / **PopupMenuButton** / **Datepicker** / **DatepickerCalendar** / **Snackbar**: Global listeners and timers are no longer left behind on unmount. **Popup**'s outside-click handler was attached to `document.body` for the whole lifetime of the component — even while closed — and unmounting right after opening left `keydown` / `scroll` / `resize` listeners attached and the popup registered in the internal popup manager. **DatepickerCalendar** leaked its `document` `keydown` listener, and **Snackbar** left its auto-dismiss timer running.

## [0.0.65] - 2026-09-11

### Added

- **Modal** / **Dialog** / **Drawer** / **ConfirmDialog**: New `onOpen` and `onClose` props. These components recommended `onOpen` / `onClose` for side effects, but the props did not exist, so there was no way to react to a dialog being dismissed with Escape or a backdrop click. `onClose` is called after the close animation completes and receives a `CloseReason` (`'escape'` / `'outside'` / `'explicit'`), matching **Popup**.
- `CloseReason` is now exported from the package entry point, so handlers for **Popup**'s existing `onClose` can be typed as well.

### Changed

- **ConfirmDialog**: `onCancel` now also fires when the dialog is dismissed with Escape or a backdrop click, not only when the cancel button is clicked. This matches how the native `<dialog>` element treats Escape.

### Fixed

- **Modal** / **Dialog** / **Drawer**: The component no longer announces itself as closed to screen readers on mount, before it has ever been opened. Internal open/close handling also no longer runs twice for a single state change.

## [0.0.64] - 2026-09-11

### Fixed

- **Modal / Dialog**: Pressing Escape now closes only the topmost dialog when several are stacked. Escape was handled by a `keydown` listener on `document`, so every open `Modal` reacted and all of them closed at once. The handler now listens to the native `cancel` event of its own `<dialog>` element, which the browser dispatches only to the topmost modal dialog. The fade-out animation on close is preserved.
- **Popup**: `onClose` could report `'outside'` instead of the actual reason (e.g. `'escape'`). The outside-click handler ran `close('outside')` even while the popup was closed, leaving a stale close reason that was reported on the next real close. The handler now only acts while the popup is open.

## [0.0.63] - 2026-09-08

### Changed

- **Dark theme**: Refined dark-theme colors for better consistency with the light theme. Borders are more subtle, the surface background is slightly darker, and the selected-item highlight (e.g. Combobox options) uses a brighter accent tone that reads more naturally on dark backgrounds.

## [0.0.62] - 2026-09-06

### Fixed

- **Snackbar**: Snackbars now appear above modal dialogs. They are promoted to the browser top layer (via the Popover API), so they are no longer hidden behind a `Dialog` / `Modal` opened with the native top layer. On browsers without Popover API support, the previous `z-index` behavior is used as a fallback.

## [0.0.61] - 2026-08-17

### Fixed

- **Textarea** (`autoResize`): Fixed a spurious vertical scrollbar that appeared once the content grew beyond a certain length when no `maxHeight` was set. In auto-resize mode without `maxHeight` the textarea no longer scrolls (sub-pixel rounding could push its content 1px past the box); scrolling still works as before when `maxHeight` is specified.

## [0.0.60] - 2026-08-11

### Fixed

- **Input** (`inline`): Fixed the displayed text shifting vertically on focus when a non-default `line-height` is inherited from an ancestor. The inline field still inherits `line-height` for layout, but its displayed text is now vertically centered to match the focused input, so it no longer jumps (previously off by about 1px depending on the font and inherited `line-height`).

## [0.0.59] - 2026-08-11

### Fixed

- **Input**: The text no longer shifts vertically when the field gains focus (switching from the display text to the actual input). The shift was most noticeable when a non-default `line-height` or `font-size` was inherited from an ancestor, where it could reach several pixels. Descenders are also no longer clipped under a tight inherited `line-height`.

## [0.0.58] - 2026-07-31

### Changed

- Typography scale was reorganized and now drives component font sizes, so they follow the root font size. A new `xxl` (2rem) step was added, and `lg` / `xl` were enlarged (`lg` 1.125rem → 1.25rem/20px, `xl` 1.25rem → 1.5rem/24px). The final scale is `xs` 12px / `sm` 14px / base 16px / `lg` 20px / `xl` 24px / `xxl` 32px. As a result, **Dialog** / **Drawer** titles and the **Datepicker** month label are larger, and **SegmentedControl** font sizes were raised one step.
- Subtle and placeholder text colors were darkened for better contrast in both light and dark themes: `--svelte-ui-text-subtle-color`, `--svelte-ui-text-inverse-subtle-color`, and `--svelte-ui-text-placeholder-color` now use the 500 tone instead of 400.

## [0.0.57] - 2026-07-19

### Changed

- (breaking) Component prop types are now strict. The permissive `[key: string]: any` fallback was removed from 15 components (Button, IconButton, Fab, Input, Textarea, Select, Combobox, Datepicker, ColorPicker, Checkbox, Radio, Switch, Slider, Icon, SegmentedControl); their props now derive from the matching DOM attribute types. Unknown or misspelled props are reported as type errors at compile time, while standard HTML attributes (`data-*`, `aria-*`, etc.) are still accepted and forwarded to the root element. Update any code passing props that are not part of a component's documented API.

### Added

- **Button** (`minWidth`) and **Input** (`clearButtonAriaLabel`) are now part of the typed public API (previously accepted only implicitly).

## [0.0.56] - 2026-07-17

### Added

- **StepNav**: `progress` now accepts an object form `{ step, status: 'in-progress' | 'done' }`. Passing `status: 'done'` marks the pointed step (and all preceding steps) as completed with no in-progress step, so a fully completed flow can be expressed (e.g. `progress={{ step: lastIndex, status: 'done' }}`). The existing number/string forms are unchanged.

### Changed

- **StepNav** (breaking): Step status naming was unified to `in-progress` / `done` / `upcoming`. The CSS class modifiers (`.step-nav__step--completed` → `--done`, `--current` → `--in-progress`, `.step-nav__connector--completed` → `--done`) and theme CSS variables (`--svelte-ui-step-nav-completed-color` → `--svelte-ui-step-nav-done-color`, `--svelte-ui-step-nav-current-color` → `--svelte-ui-step-nav-in-progress-color`, `--svelte-ui-step-nav-connector-completed-color` → `--svelte-ui-step-nav-connector-done-color`) were renamed accordingly. Update any overrides of these classes or variables.

## [0.0.55] - 2026-07-16

### Fixed

- **Button**, **Fab**: The button no longer shrinks when entering the loading state. Previously the icon was removed from layout while loading, causing the width to change; the icon space is now preserved so the size stays constant.

## [0.0.54] - 2026-07-14

### Fixed

- **Checkbox**, **Radio**, **Switch**: The label now inherits `font-weight` from its surrounding context instead of being forced to `normal`, so labels follow the font weight of the parent element.

## [0.0.53] - 2026-07-14

### Added

- **Button**, **Fab**: New `iconPosition` prop (`'left'` | `'right'`, default `'left'`) to place the icon after the label instead of before it.

### Changed

- **Dialog**: The header/footer divider lines shown in scrollable mode now use the standard border color for better visibility.

## [0.0.52] - 2026-07-13

### Added

- **StepNav**: `progress` now also accepts an item's unique key (its `value`, or the index string when `value` is omitted) in addition to a numeric index. This lets you track the furthest-reached step by a stable key rather than a positional index, and works the same way in both in-page and URL modes.
- **StepNav**, **Nav**, **Tab**: The items prop now accepts a common `items` alias in addition to the component-specific name (`stepItems` / `navItems` / `tabItems`). The specific name takes precedence when both are provided.

## [0.0.51] - 2026-07-13

### Changed

- **StepNav**: In both in-page and URL modes, only reached steps (index `<= progress`) are now interactive. Users can go back to completed steps but can no longer skip ahead to steps that have not been reached yet.

## [0.0.50] - 2026-07-12

### Added

- **StepNav**: New step navigation (stepper) component that visualizes the progress and current position of a multi-step flow (wizard, form, onboarding, checkout). It distinguishes two independent axes — `progress` (furthest reached) and the viewing step (`value`/current path) — and can display "completed" markers and the "viewing" highlight on the same step at once. Supports both in-page mode (`bind:value` + `onchange`, with optional `clickable` navigation) and URL mode (`href` links matched against the current path), horizontal/vertical orientation, three sizes, per-step icons, error and disabled states, custom accent color, and full accessibility (landmark/list structure, `aria-current`, screen-reader status text, keyboard focus support). Exposes `StepNav`, `StepNavProps`, `StepItem`, and `StepNavOrientation`.

## [0.0.49] - 2026-07-11

### Fixed

- **Textarea**: Fixed the non-focused display view and the editable textarea wrapping text at different positions, which caused text to shift when focusing/blurring.

## [0.0.47] - 2026-07-10

### Fixed

- **Textarea**: Fixed an unwanted scrollbar appearing in `autoResize` mode when the value ends with a trailing newline. The non-focused view now reserves the final empty line's height to match the textarea.

## [0.0.46] - 2026-06-25

### Fixed

- Importing `@14ch/svelte-ui/styles` no longer triggers a "could not find a declaration file" TypeScript error in consuming apps. The `./styles` export now declares a `types` condition.

## [0.0.45] - 2026-06-16

### Fixed

- **Button**, **Switch**: Fixed vertical misalignment when placed inline alongside other form elements (e.g. `Input`, `Select`). Both components now use `vertical-align: top`, consistent with the rest of the library.

## [0.0.44] - 2026-06-15

### Changed

- **Skeleton**: Pulse animation is now slightly faster (4s → 3s) and has higher contrast at its low point (opacity 0.5 → 0.3).

## [0.0.43] - 2026-06-13

### Added

- **SkeletonButton**, **SkeletonHeading**, **SkeletonMedia**: These skeleton components are now exported from the library.
- **ComponentSize**: New shared type exported from the library.
- **Input**, **Textarea**, **Checkbox**, **Radio**, **Switch**: New `ariaLabel` prop for accessible labeling.

### Changed

- The `./styles` package entry now points to a pre-compiled CSS file (`import.css`) instead of the SCSS source, removing the need for a Sass preprocessor when importing library styles.

### Fixed

- **Combobox**, **MultiSelect**, **Datepicker**: No longer output `undefined` as element IDs when the `id` prop is omitted.

## [0.0.42] - 2026-06-03

### Fixed

- **Textarea**: `display-text` (non-focused view) no longer overflows its container when the parent element has a constrained height.
- **Textarea**: Line wrap positions now match between the non-focused view and the editing view. This also applies when `linkify` is enabled.

## [0.0.41] - 2026-06-02

### Fixed

- **MultiSelect** (inline): Dropdown icon is now correctly centered on the first line of text, and stays pinned there when items wrap to multiple lines.

## [0.0.40] - 2026-06-02

### Added

- **MultiSelect**: New `customStyle` prop for inline style customization of the trigger button.

### Fixed

- **Popup**: Clicking outside to close no longer incorrectly restores focus to the anchor element.
- **MultiSelect**: Dropdown icon stays pinned to the first-line position when selected items wrap to multiple lines.
- **MultiSelect** (inline): Minimum height of one line is now guaranteed even when no placeholder or value is set.

## [0.0.39] - 2026-06-01

### Fixed

- **MultiSelect**: Renamed `values` prop to `value` for consistency with other form components. Use `bind:value` for two-way binding.
- **MultiSelect**: Removed unused `name` prop.

## [0.0.38] - 2026-06-01

### Added

- **MultiSelect**: New component for selecting multiple options from a dropdown list, with keyboard navigation and mobile fullscreen support.
- **Checkbox**, **Radio**, **Switch**: New `fullWidth` prop stretches the component to full width with the label taking remaining space.
- **Checkbox**, **Radio**, **Switch**: New `customStyle` prop for inline style customization of the root element.

### Changed

- **Checkbox**, **Radio**, **Switch**: Labels now wrap to multiple lines.

### Fixed

- **Input**: Text no longer overlaps the icon in narrow containers.
- **Textarea**: Line break position mismatch between the display layer and the textarea element has been corrected.
- **Popup**: Text color inside popups now correctly uses `--svelte-ui-text-color`, fixing an issue where `color: inherit` failed in the browser top layer (affected MultiSelect option text).

## [0.0.37] - 2026-05-27

### Fixed

- **Combobox**: Initial `value` prop is now correctly reflected in the displayed text.
- **Combobox**: Changing `value` externally now updates the displayed text (when not focused).
- **Combobox**: `inline` mode now shows the dropdown arrow icon, matching `Select` behavior. The icon position is also corrected to align with the text.

## [0.0.36] - 2026-05-13

### Fixed

- **CheckboxGroup**: Changing `value` externally (e.g., resetting from the parent) now correctly updates the checked state of each checkbox.
- **CheckboxGroup**: `option.disabled` is now correctly applied per option.

## [0.0.35] - 2026-05-13

### Fixed

- **CheckboxGroup**: Checkboxes now render correctly when `options` is set dynamically, and the initial `value` is now correctly reflected as pre-checked on first render.

## [0.0.34] - 2026-05-10

### Changed

- **Nav**: In `accordion` and `bar` modes, the expanded parent's children now stay open when the parent is clicked again or when navigating to a different page. Children close only when navigating away from all items under that parent.

## [0.0.33] - 2026-05-10

### Added

- **Tab**: New props for inline style customization: `customContainerStyle`, `customItemStyle`, `customChildrenContainerStyle`, `customChildrenItemStyle` (forwarded to the internal `Nav`).
- **Nav**: New CSS variable `--svelte-ui-nav-children-offset` (default `8px`) controls the spacing between a parent item and its children list, independent of `--svelte-ui-nav-vertical-item-gap` / `--svelte-ui-nav-horizontal-item-gap`.

### Fixed

- **Nav**: In `accordion` and `bar` modes, navigating directly to a parent item's own URL now auto-expands its children. Previously only navigating to a child's URL triggered auto-expansion.

## [0.0.32] - 2026-05-10

### Added

- **Nav**: New props for inline style customization: `customContainerStyle` (nav container element), `customItemStyle` (each parent nav item), `customChildrenContainerStyle` (children list or bar row), `customChildrenItemStyle` (each child nav item).
- **NavItem**: New props `customStyle` (item element), `customChildrenStyle` (child item elements), `customChildrenContainerStyle` (children container).

### Changed

- **Nav, NavItem**: `selectedStyle` prop renamed to `selectedVariant`. `NavItemSelectedStyle` type renamed to `NavItemSelectedVariant`. **Breaking change.**

## [0.0.31] - 2026-05-09

### Fixed

- **Nav**: `expanded` mode no longer shows a chevron icon (children are always visible, no toggle needed).
- **Nav**: `aria-expanded` now correctly reflects open state for all `childrenVariant` values.

## [0.0.30] - 2026-05-09

### Changed

- **Nav**: `subMenuMode` prop renamed to `childrenVariant`. `SubMenuMode` type renamed to `ChildrenVariant`. **Breaking change.**
- **Nav**: `childrenVariant` now defaults to `accordion` (vertical), `bar` (horizontal), and `bottom-sheet` (mobile) instead of always `popup`.
- **NavItem**: `onSubMenuToggle` renamed to `onChildrenToggle`, `onClose` renamed to `onChildrenClose`, `isSubMenuExpanded` renamed to `isChildrenExpanded`. **Breaking change.**

## [0.0.29] - 2026-05-09

### Added

- **Nav**: Hierarchical menu support via `children` on `MenuItem`. Use the `subMenuMode` prop to choose how child items are displayed: `popup`, `accordion`, `expanded`, `bar`, or `bottom-sheet`. Keyboard navigation is fully supported for all modes.
- **Nav**: `chevron` prop (default `true`) to show/hide the chevron icon on parent items.

### Changed

- **Nav**: `tab` variant removed. Use `variant="horizontal"` with `selectedStyle="underline"` instead. **Breaking change.**
- **Tab**: `TabItem` component removed. **Breaking change** for users importing `TabItem` directly.

## [0.0.28] - 2026-04-25

### Added

- Exported additional types from the package entry point: `Option`, `OptionValue`, `IconVariant`, `IconWeight`, `IconGrade`, `IconOpticalSize`, `FocusHandler`, `KeyboardHandler`, `MouseHandler`, `TouchHandler`, `PointerHandler`, `BivariantValueHandler`, `DomEventHandler`, and Skeleton config types (`SkeletonPatternConfig`, `SkeletonBoxConfig`, etc.).

## [0.0.27] - 2026-04-17

### Fixed

- **Input**: Fixed `type="email"` and `type="tel"` becoming uninteractable after browser autofill. These types now always show the native input element, bypassing the display-text overlay that conflicted with autofill behavior.
- **Input, Select, Textarea, Combobox**: Added `font-family: inherit` to native form elements (`input`, `select`, `textarea`, `button`) to match the surrounding document font and eliminate visual size differences from browser default fonts.

## [0.0.26] - 2026-04-16

### Added

- **Nav**: Added `gap` prop (`number | string`) to control the spacing between nav items for `vertical` and `horizontal` variants.

### Changed

- **Nav**: Renamed `items` prop to `navItems` for consistency with other components (`tabItems`, `menuItems`). **Breaking change** for existing Nav users.
- **NavItem**: Removed hover text color change for `horizontal`, `vertical`, and `mobile` variants. Hover state now shows only the overlay background, which works correctly with all `selectedStyle` values including `filled`.

### Fixed

- **NavItem**: Fixed `mobile` variant height to be exactly 56px regardless of content size.

## [0.0.25] - 2026-04-16

### Added

- **Nav**: New navigation component with four display variants: `tab`, `horizontal`, `vertical`, and `mobile`. Highlights the active item based on the current URL path (same logic as `Tab`). Supports `selectedStyle` prop (`'color' | 'filled' | 'tonal'`) to control the visual appearance of the selected item.

## [0.0.24] - 2026-04-06

### Added

- **MenuItem**: Added `target` property (`'_blank' | '_self' | '_parent' | '_top'`) to control link behavior when `href` is specified.

### Fixed

- **PopupMenu**: Menu items with `href` now navigate correctly. Previously, `preventDefault` was always called, blocking navigation.

## [0.0.23] - 2026-04-06

### Fixed

- **Input**: Fixed a bug where the plaintext password value was visible in the display overlay when `enablePasswordVisibilityToggle` was enabled and the input was unfocused.

## [0.0.22] - 2026-04-04

### Changed

- **Button, Switch**: Changed `display` to `inline-flex` for more predictable inline layout behavior.
- **All form components**: Removed the `inputAttributes` / `buttonAttributes` / `selectAttributes` / `textareaAttributes` props. These were redundant because any HTML attribute can be passed directly as a prop via rest props (e.g. `<Input form="my-form" />`).

## [0.0.21] - 2026-03-10

### Changed

- **Input**: Number type inputs no longer force right-aligned text; alignment now inherits from the parent element.
- **Select**: Added `cursor: pointer` on hover.
- **Button, Checkbox, Radio**: Minor coding consistency fixes.
- **LoadingSpinner**: Now fills 100% × 100% of its container and is always centered; CSS variables reorganized.

## [0.0.20] - 2026-03-02

### Changed

- **Tab**: Removed the dependency on SvelteKit's `$app/navigation` and `@sveltejs/kit`; Tab now tracks URL changes via the browser History API, so it can be used in non-SvelteKit apps without extra peer dependencies or warnings.

## [0.0.19] - 2026-03-01

### Added

- **Modal, Drawer, Dialog, ConfirmDialog**: `focusFirstOnOpen` prop (default `false`). Set `true` to focus the first focusable element on open (modal spec behavior).

### Fixed

- **Drawer**: Slide animation now works correctly when the library is used via published package (`npm install`), not only via `npm link`. Modal no longer applies its fade to the drawer dialog.
- **Drawer**: `position="right"` now correctly shows the drawer on the right.
- **Modal**: Opening no longer auto-focuses the first focusable element by default; focus stays on the dialog.

## [0.0.18] - 2026-03-01

### Fixed

- **Package**: Fixed missing `dist/config.js` and `dist/config.d.ts` in the published npm package. Consuming projects no longer see "Could not resolve './config'" or "Could not resolve '../config'" errors.

## [0.0.17] - 2026-03-01

### Added

- **ConfirmDialog**: Added `scrollable` prop to control whether the dialog body scrolls when content overflows.
- **Tab**: Added `disabled` prop.
- **SnackbarItem**: Added `iconVariant` prop to control icon style.

### Changed

- **Input**: Removed `size` prop; internal structure updated. May affect custom styling that targeted internal elements.
- **Snackbar**: Background now uses a frosted-glass (backdrop blur) style.
- **SnackbarItem**: Adjusted action button color and layout.
- **Drawer**: Default `scrollable` is now `false`; default body padding is 24px (use `noPadding` for no padding).
- **Tab**: Styles moved to CSS variables for easier theming.

### Fixed

- **Datepicker**: Fixed calendar not opening when the field was clicked (regression from Input readonly handling).
- **Textarea**: Fixed `rows` prop not being applied correctly.
- **ColorPicker**: Fixed value not updating when typing in the Input.
- **Switch**: Fixed disabled state so thumb is not dimmed and cursor does not show as pointer.
- **Checkbox**: Fixed indeterminate icon not visible.
- **Checkbox / Radio**: Fixed label alignment with `large`, `small` sizes and with mobile touch targets.
- **IconButton**: Fixed badge styling.
- **Dialog / Drawer**: Style adjustments.
- **Input, Select, Textarea, ColorPicker, Combobox**: Improved disabled and readonly styling and behavior.
- **Button, Fab, IconButton, SegmentedControl, Slider, Checkbox, Radio, Select**: Refined disabled-state styles.
- **Input, Textarea**: Refined readonly-state styles.
- **CheckboxGroup, RadioGroup**: Fixed `gap` styling.
- **Popup**: Corrected mobile fullscreen detection (internal reactivity fix).

## [0.0.16] - 2026-02-25

### Added

- **Input number stepper**: Added `enableNumberStepper` prop to show Increment/Decrement buttons for `type="number"` inputs, including press-and-hold support for continuous value changes.
- **Input number formatting**: Added `decimalPlaces` and `enableThousandsSeparator` props to control rounding and thousands separators for numeric values.
- **Input password visibility toggle**: Added `enablePasswordVisibilityToggle` prop to toggle password visibility via an icon button on password inputs.

### Changed

- **Input/Textarea icon buttons**: Refined styles for inline icon buttons so layouts are more consistent across variants.
- **Uploader borders**: Tweaked default `borderWidth` for `FileUploader` and `ImageUploader` for better visual balance.
- **Overlay hover color**: Adjusted overlay hover color (especially in light mode) to improve visual contrast.

### Fixed

- **Skeleton appearance**: Lightened skeleton colors and adjusted props to stay in sync with underlying components.
- **Combobox i18n**: Moved Japanese default option labels into the i18n dictionary for easier localization.
- **Input right icon interactions**: Fixed an issue where the right icon in `Input` could not be clicked in some layouts.
- **Textarea sizing**: Fixed cases where `Textarea` width or resize handles were not applied correctly when `autoResize=false` and `resizable` is enabled.
- **IconButton `iconFilled`**: Fixed `IconButton` so the `iconFilled` prop is correctly applied.

## [0.0.15] - 2026-02-XX

### Added

- **Input unit display**: Added `unit` prop to `Input` component to display units (e.g., "px", "kg") next to number inputs. Units are hidden when the input is focused.

### Changed

- **Drawer width**: Changed default `width` from `240` to `undefined`, allowing the drawer to automatically fit its content width.
- **Tab pathPrefix**: `pathPrefix` now applies to navigation URLs in addition to selection logic, making tab navigation more intuitive.

### Fixed

- **Input password security**: Fixed issue where password inputs would reveal the password when switching to display-text. Password inputs now always use the native input element.
- **Textarea scroll synchronization**: Fixed scroll synchronization between `textarea`, `display-text`, and `link-text` elements when content overflows, ensuring consistent scroll position across all states.

## [0.0.14] - 2026-02-13

### Added

- **Global configuration API**: Added `setSvelteUiConfig()` function to configure library-wide settings (locale, browser locale fallback).
- **i18n locales**: Added support for French (`fr`), German (`de`), Spanish (`es`), and Chinese Simplified (`zh-cn`).
- **Button alignment**: Added `align` prop (`'left' | 'center' | 'right'`) to control button content alignment, especially useful with `fullWidth`.
- **Fab positioning**: Added `bottomOffset`, `sideOffset`, and `useSafeArea` props for flexible positioning and safe area support on mobile devices.

### Changed

- **Input/Textarea value types**: `value` prop now accepts `null | undefined` in addition to `string | number` (reverting 0.0.6 breaking change).
- **Skeleton components API**: Simplified API by flattening nested config objects into direct props for easier usage.
- **Popup mobile fullscreen**: Improved mobile fullscreen behavior with bottom sheet design. Removed `mobileBehavior` prop in favor of boolean `mobileFullscreen` prop.
- **Fab shadow prop**: Unified prop name from `hasShadow` to `shadow` for consistency.

### Fixed

- **Datepicker range input**: Improved text input parsing for range mode, correctly handling date formats and automatically normalizing reversed ranges (`start` > `end`).
- **PopupMenu keyboard navigation**: Fixed keyboard navigation not working after opening the menu.
- **Combobox keyboard focus**: Added visual outline on keyboard navigation for better accessibility.

## [0.0.13] - 2026-02-12

### Changed

- **Datepicker props**: Renamed and clarified behavior of `enableTextInput` (controls whether the input is editable) and `enableClickToOpen` (controls whether clicking the field opens the calendar).
- **Popup props**: Renamed `allowRepositioning` to `enableAutoReposition`.

### Fixed

- **Datepicker keyboard interactions**: Refined key handling so that text editing and calendar navigation behave as intended (caret movement vs. date selection).
- **Tab routing**: Fixed cases where the active tab was not correctly updated in response to URL changes.
- **SSR safety**: Added guards around access to browser-only globals such as `window` and `document` to prevent errors in SSR environments.
- **Popup scroll/resize behavior**: Improved the logic that closes popups on scroll and resize events.

## [0.0.12] - 2026-02-11

### Changed

- **Event handlers**: Tightened event handler props across form and interactive components to use explicit DOM event types (focus / keyboard / mouse / touch / pointer) for better type safety and completion.
- **Value callbacks**: Simplified the typing of value-based callbacks such as `onchange` / `oninput` so that handlers with or without parameters, and with narrower value types, are easier to write.
- **Option value**: Aligned the `value` types used by option-based components (`Radio`, `RadioGroup`, `CheckboxGroup`, `Select`, etc.) so they consistently accept the same set of option value variants.
- **Textarea minHeight**: Updated `Textarea` so `minHeight` accepts both `string` and `number` and behaves consistently for both inline and non-inline layouts.

### Fixed

- **Popup click-outside behavior**: Fixed an issue where using `PopupMenu` could interfere with normal SPA link navigation in the host application.
- **Datepicker / DatepickerCalendar callbacks**: Refined callback types such as `onOpen` / `onClose` to prevent unexpected runtime errors when handlers omit parameters.

## [0.0.11] - 2026-02-10

### Fixed

- Fixed package distribution to include `constants` directory for proper module resolution.

## [0.0.10] - 2026-02-10

### Changed

- Changed `ConfirmDialog` component API: `confirmLabel` → `submitLabel`, `onConfirm` → `onSubmit` for better clarity and consistency.
- Improved type safety for `onchange` and `oninput` callbacks across all form components (replaced `any` types with specific value types).
- Moved `Textarea` component's `minHeight` default value to CSS variables for better customization.

## [0.0.9] - 2026-02-08

### Added

- Added `linkify` prop to `Input` and `Textarea` components to convert URLs in the input value into clickable links.

### Fixed

- Fixed `DatepickerCalendar` component to correctly handle reversed range values where `start` is after `end`.

## [0.0.8] - 2026-01-22

### Changed

- Adjusted `Dialog` component behavior when `scrollable=false` so large content scrolls correctly within the window.
- Fixed layout issues in the `Dialog` component.

### Fixed

- Fixed an issue where `Combobox` options could remain visually selected after clearing the input value.
- Fixed an issue where `SegmentedControl` labels could cause text selection when clicked.

## [0.0.7] - 2026-01-16

### Added

- Added `SegmentedControl` component

### Changed

- Changed `Input` component: removed form tag wrapper, moved Enter key handling to `onkeydown` event

### Fixed

- Fixed `Button` component: prevented button height from expanding when icon is present

## [0.0.6] - 2026-01-12

### Added

- Added `spellcheck` prop to `Input` component

### Changed

- **Breaking**: Removed `undefined` from `Input` component's `value` prop type (now `string | number` only)
- **Breaking**: Removed `undefined` from `Textarea` component's `value` prop type (now `string` only)
- Unified `ImageUploader` and `FileUploader` `value` type to `FileList | null | undefined` (matches `onchange` callback type)
- Changed `ColorPicker` `value` prop to required (`value?: string` → `value: string`)
- Changed `Slider` `value` prop to required (`value?: number` → `value: number`)
- Changed `Switch` `value` prop to required (`value?: boolean` → `value: boolean`)

### Fixed

- Fixed `Input` and `Textarea` `clear()` method to set empty string instead of `undefined`
- Fixed `ImageUploader` and `FileUploader` `reset()` method to set `null` instead of `undefined`

### Technical Notes

- Input components (Input/Textarea) now only accept empty string for cleared state
- Selection components (Select/Combobox) accept `null | undefined` to represent unselected state
- File upload components (ImageUploader/FileUploader) also accept `null | undefined` for consistency with selection components

## [0.0.5] - Previous Release

(Previous changelog entries can be added here)
