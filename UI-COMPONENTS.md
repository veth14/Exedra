# Shared UI components

Use `DropdownMenu` from `src/components/ui/dropdown-menu.tsx` for dropdowns throughout Exedra. Update its CSS module to change the shared appearance.

## Form fields

```tsx
<DropdownMenu
  variant="select"
  label="Status"
  value={status}
  onChange={setStatus}
  options={[{ value: "Pending", label: "Pending" }, { value: "Approved", label: "Approved" }]}
/>
```

Add `name` to include the value in a form submission. Use `required` and `error` to display validation state. The form should validate required values before submission.

## Action menus

```tsx
<DropdownMenu
  variant="actions"
  label="More"
  options={[{ value: "Attendance", label: "Attendance" }]}
  onChange={openSection}
/>
```

Both variants support keyboard navigation, Escape and clicking outside to close. Use the shared component when adding new dropdowns so changes stay consistent.

## Dates

Use `DatePicker` from `src/components/ui/date-picker.tsx` for date fields.

```tsx
<DatePicker label="Proposed date" name="date" value={date} onChange={setDate} error={dateError}/>
```

Values use YYYY-MM-DD. Validate required dates in the form before saving. The calendar supports month and year selection, arrow keys, and Escape.

## Dialogs

Use `Dialog` and `DialogHeading` from `src/components/ui/dialog.tsx`. Pass a dialog ref and an `onClose` callback, then open it with `showModal()`. Use the shared `dialog-body` and `dialog-footer` classes for content and actions. The shared appearance lives in `src/app/globals.css`.
