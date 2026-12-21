import { useEffect, useState } from 'react';
import { CaseStudy } from './pages/CaseStudy';
import { Prototype } from './pages/Prototype';

const PAGES = [
  { hash: '#/case-study', label: 'Case study', title: 'Case study' },
  { hash: '#/prototype', label: 'Prototype', title: 'Prototype' },
];

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

export function App() {
  const hash = useHash();
  const page = PAGES.find((candidate) => candidate.hash === hash) ?? PAGES[0];

  useEffect(() => {
    document.title = `${page.title} · Team changes without a terminal (concept)`;
    window.scrollTo(0, 0);
  }, [page]);

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">Team changes without a terminal</span>
        <nav aria-label="Pages">
          {PAGES.map((item) => (
            <a key={item.hash} href={item.hash} aria-current={item === page ? 'page' : undefined}>
              {item.label}
            </a>
          ))}
        </nav>
      </header>
      <main>{page.hash === '#/prototype' ? <Prototype /> : <CaseStudy />}</main>
      <footer>Self-initiated concept by Abhijit Paul</footer>
    </div>
  );
}
