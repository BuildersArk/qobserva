import { Event } from '../../services/api';

type Setup = Record<string, string>;

// Nested provider options become "options.twirling.enable_gates".
function flatten(prefix: string, value: unknown, into: Setup) {
  if (value === null || value === undefined || value === '') return;
  if (typeof value === 'object' && !Array.isArray(value)) {
    Object.entries(value).forEach(([k, v]) => flatten(prefix ? `${prefix}.${k}` : k, v, into));
  } else {
    into[prefix] = typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
}

function setupOf({ software, backend, execution, tags }: Event): Setup {
  const setup: Setup = {};
  flatten('SDK', software?.sdk?.name, setup);
  flatten('SDK version', software?.sdk?.version, setup);
  flatten('Python', software?.python_version, setup);
  flatten('Provider', backend.provider, setup);
  flatten('Backend', backend.name, setup);
  flatten('Job type', execution.provider_job?.program, setup);
  flatten('Job mode', execution.provider_job?.mode, setup);
  flatten('Region', execution.provider_job?.region, setup);
  flatten('tag', tags, setup);
  flatten('option', execution.options, setup);
  flatten('input', execution.input_options, setup);
  return setup;
}

/** What was set up differently, which is usually why two results differ. */
export default function SetupDifferences({ a, b }: { a: Event; b: Event }) {
  const setupA = setupOf(a);
  const setupB = setupOf(b);
  const names = [...new Set([...Object.keys(setupA), ...Object.keys(setupB)])];
  const different = names.filter((n) => setupA[n] !== setupB[n]);
  const same = names.length - different.length;
  return (
    <div className="card">
      <h3 className="font-semibold text-heading">What was different</h3>
      <p className="text-xs text-dark-text-muted mt-0.5 mb-3">
        {different.length === 0 ? 'Both runs recorded the same setup.' : `${same} other recorded setting${same === 1 ? ' is' : 's are'} the same in both runs.`}
      </p>
      {different.length > 0 && (
        <div className="overflow-auto max-h-80">
          <table className="w-full text-sm table-fixed min-w-[560px]">
            <thead>
              <tr className="border-b border-dark-border text-xs text-dark-text-muted text-left">
                <th className="font-medium py-2 px-3">Setting</th>
                <th className="font-medium py-2 px-3">Run A</th>
                <th className="font-medium py-2 px-3">Run B</th>
              </tr>
            </thead>
            <tbody>
              {different.map((name) => (
                <tr key={name} className="border-b border-dark-border/60 last:border-0 align-top">
                  <td className="py-2.5 px-3 text-dark-text-muted break-words">{name}</td>
                  {[setupA[name], setupB[name]].map((value, i) => (
                    <td key={i} className="py-2.5 px-3 font-medium break-words">{value ?? <span className="font-normal text-dark-text-muted">Not recorded</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
