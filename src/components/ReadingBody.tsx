/** A reading's text (line breaks kept as typed) and its link. */
export default function ReadingBody({ body, url }: { body: string; url?: string }) {
  return (
    <div className="space-y-4">
      {body && <p className="whitespace-pre-wrap break-words leading-relaxed">{body}</p>}
      {url && (
        <p>
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-sun btn-sm max-w-full">
            <span className="truncate">Open link ↗ {url.replace(/^https?:\/\//i, "")}</span>
          </a>
        </p>
      )}
    </div>
  );
}
