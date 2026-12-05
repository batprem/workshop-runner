/** Plain text with any http(s) URLs in it turned into links that open in a new tab. */
export default function LinkText({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) => {
    if (i % 2 === 0) return part;
    // Punctuation that ends the sentence is not part of the URL.
    const url = part.replace(/[.,;:!?)\]]+$/, "");
    return (
      <span key={i}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-dotted hover:text-peri">
          {url}
        </a>
        {part.slice(url.length)}
      </span>
    );
  });
}
