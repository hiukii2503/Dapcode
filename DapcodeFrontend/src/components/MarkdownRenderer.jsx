import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function normalizeMarkdown(raw) {
  if (!raw) return '';
  return raw.replace(/```[ \t]*\r?\n([\s\S]*?)```/g, (match, inner) => {
    if (/\*\*(Input|Output|Explanation|Đầu vào|Đầu ra|Giải thích):?\*\*/i.test(inner)) {
      const lines = inner
        .trim()
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => `> ${line}  `);
      return lines.join('\n');
    }
    return match;
  });
}

export default function MarkdownRenderer({ content }) {
  if (!content) return null;

  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{normalizeMarkdown(content)}</ReactMarkdown>
    </div>
  );
}
