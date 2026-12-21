import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import writeup from '../../docs/WRITEUP.md?raw';

export function CaseStudy() {
  return (
    <article className="case-study">
      <p>
        <a className="button primary" href="#/prototype">
          Open the prototype
        </a>
      </p>
      <Markdown remarkPlugins={[remarkGfm]}>{writeup}</Markdown>
      <p>
        <a className="button primary" href="#/prototype">
          Try the prototype
        </a>
      </p>
    </article>
  );
}
