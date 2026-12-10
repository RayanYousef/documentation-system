import type { PageProblem } from '@platform/contracts';
export function ProblemList({ problems, title }: { problems: PageProblem[]; title: string }) {
  if (!problems.length) return null;
  return <div className="ped-problems" role="alert"><strong>{title}</strong><ul>{problems.map((p, i) => <li key={i}><code>{p.file}</code> [{p.rule}] {p.message}</li>)}</ul></div>;
}
