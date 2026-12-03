/** Immediate indeterminate feedback while a native PDF engine starts. */
export function PdfOpeningStatus({ label }: { label: string }) {
  return (
    <div className="filewisely-pdf-opening" role="status" aria-busy="true">
      <p>{label}</p>
      <div
        className="filewisely-pdf-progress is-active"
        role="progressbar"
        aria-busy="true"
        aria-label={label}
        data-testid="preview-native-pdf-progress"
      >
        <div className="filewisely-pdf-progress-bar" />
      </div>
    </div>
  );
}
