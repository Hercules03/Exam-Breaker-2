import LatexText from './LatexText';

export default function FormattedText({ text }: { text: string }) {
  if (!text) return null;

  return (
    <div className="space-y-2">
      {text.split('\n').map((line, idx) => {
        const trimmed = line.trim();

        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }

        if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('*')) {
          const content = trimmed.replace(/^[•\-*]\s*/, '');
          return (
            <div key={idx} className="ml-4 flex gap-3">
              <span className="flex-shrink-0 text-faint">•</span>
              <LatexText>{content}</LatexText>
            </div>
          );
        }

        if (line.startsWith('\t') && (trimmed.startsWith('•') || trimmed.startsWith('-'))) {
          const content = trimmed.replace(/^[•\-]\s*/, '');
          return (
            <div key={idx} className="ml-6 flex gap-3">
              <span className="flex-shrink-0 text-faint">•</span>
              <LatexText>{content}</LatexText>
            </div>
          );
        }

        if (trimmed.startsWith('➡')) {
          return (
            <p key={idx} className="mt-2 font-medium text-ink">
              <LatexText>{trimmed}</LatexText>
            </p>
          );
        }

        if (trimmed === '⸻' || trimmed === '---') {
          return <hr key={idx} className="my-3 border-line-hair" />;
        }

        const optionHeaderMatch = trimmed.match(/^([A-D])[.)]+\s+(.*)/);
        if (optionHeaderMatch) {
          return (
            <p key={idx} className="mt-4 font-semibold text-ink">
              <LatexText>{trimmed}</LatexText>
            </p>
          );
        }

        return (
          <p key={idx} className="text-muted">
            <LatexText>{trimmed}</LatexText>
          </p>
        );
      })}
    </div>
  );
}
