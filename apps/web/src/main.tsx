import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  isLegacySuite,
  type Project,
  type Run,
  type Result,
} from "../../../packages/contracts/src/index.js";
import "./style.css";

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  if (!response.ok) throw new Error(`Request failed (HTTP ${response.status})`);
  return response.json() as Promise<T>;
}
const projects = () => request<Project[]>("/api/projects");

function Projects() {
  const query = useQuery({ queryKey: ["projects"], queryFn: projects });
  if (query.isPending) return <p>Loading projects…</p>;
  if (query.isError) return <p role="alert">{query.error.message}</p>;
  return (
    <>
      <h1>Projects</h1>
      {query.data.length === 0 ? (
        <p>No projects available.</p>
      ) : (
        query.data.map((project) => (
          <Link
            className="card project"
            key={project.id}
            to={`/projects/${project.id}`}
          >
            <strong>{project.name}</strong>
            <span>{project.targets.length} approved targets →</span>
          </Link>
        ))
      )}
    </>
  );
}

function ProjectPage() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ["projects"], queryFn: projects });
  if (query.isPending) return <p>Loading project…</p>;
  if (query.isError) return <p role="alert">{query.error.message}</p>;
  const project = query.data.find((item) => item.id === id);
  return project ? (
    <ProjectPanel key={project.id} project={project} />
  ) : (
    <p>Project not found.</p>
  );
}

function ProjectPanel({ project }: { project: Project }) {
  const [targetId, setTarget] = useState("");
  const versions = project.suites[0]?.versions ?? [];
  const [versionId, setVersionId] = useState(versions[0]?.id ?? "");
  const version = versions.find((item) => item.id === versionId);
  const navigate = useNavigate();
  const client = useQueryClient();
  const history = useQuery({
    queryKey: ["runs", project.id],
    queryFn: () => request<Run[]>(`/api/projects/${project.id}/runs`),
  });
  const run = useMutation({
    mutationFn: () =>
      request<Run>("/api/runs", { targetId, suiteVersionId: version?.id }),
    onSuccess: async (data) => {
      await client.invalidateQueries({ queryKey: ["runs", project.id] });
      navigate(`/runs/${data.id}`);
    },
  });
  return (
    <>
      <Link to="/projects">← Projects</Link>
      <h1>{project.name}</h1>
      <section className="card">
        <h2>Run checkout quote</h2>
        <label htmlFor="version">Suite version</label>
        <select
          id="version"
          disabled={run.isPending}
          value={versionId}
          onChange={(event) => setVersionId(event.target.value)}
        >
          {versions.map((item) => (
            <option key={item.id} value={item.id}>
              Version {item.version}
            </option>
          ))}
        </select>
        {version ? (
          <p>
            {isLegacySuite(version.steps)
              ? "API quote · expected HTTP " +
                version.steps[0].expected.status +
                ", " +
                version.steps[0].expected.totalCents +
                " cents"
              : version.steps.map((testCase) => testCase.name).join(" · ")}
          </p>
        ) : (
          <p>No approved suite version.</p>
        )}
        <label htmlFor="target">Approved target</label>
        <div className="controls">
          <select
            id="target"
            disabled={run.isPending}
            value={targetId}
            onChange={(event) => setTarget(event.target.value)}
          >
            <option value="">Select a build</option>
            {project.targets.map((target) => (
              <option key={target.id} value={target.id}>
                {target.buildLabel}
              </option>
            ))}
          </select>
          <button
            disabled={!targetId || !version || run.isPending}
            onClick={() => run.mutate()}
          >
            {run.isPending ? "Running…" : "Run check"}
          </button>
        </div>
        {run.isError && <p role="alert">{run.error.message}</p>}
      </section>
      <h2>Run history</h2>
      {history.isPending ? (
        <p>Loading runs…</p>
      ) : history.isError ? (
        <p role="alert">{history.error.message}</p>
      ) : history.data.length === 0 ? (
        <p>No runs yet.</p>
      ) : (
        <div className="card">
          {history.data.map((item) => (
            <Link className="history" key={item.id} to={`/runs/${item.id}`}>
              <strong>{item.buildLabel}</strong>
              <Status outcome={item.outcome} />
              <time>{new Date(item.createdAt).toLocaleString()}</time>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
function Status({ outcome }: { outcome: Result["outcome"] }) {
  return <span className={`status ${outcome}`}>{outcome.toUpperCase()}</span>;
}
function RunPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ["run", id],
    queryFn: () => request<Run>(`/api/runs/${id}`),
  });
  if (query.isPending) return <p>Loading run…</p>;
  if (query.isError) return <p role="alert">{query.error.message}</p>;
  const run = query.data;
  if (!isLegacySuite(run.expectedSteps)) return <SuiteReport run={run} />;
  return (
    <>
      <Link to={`/projects/${run.projectId}`}>← Project history</Link>
      <h1>{run.buildLabel} report</h1>
      <p>
        <Status outcome={run.outcome} /> · {run.durationMs} ms ·{" "}
        {new Date(run.createdAt).toLocaleString()}
      </p>
      {run.results.map((result) => (
        <section className="card" key={result.position}>
          <h2>POST /api/quote</h2>
          <Status outcome={result.outcome} />
          {result.error && <p role="alert">{result.error}</p>}
          <table>
            <thead>
              <tr>
                <th>Assertion</th>
                <th>Expected</th>
                <th>Observed</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>HTTP status</th>
                <td>{result.expected.status}</td>
                <td>{result.observed.status ?? "Unavailable"}</td>
              </tr>
              <tr>
                <th>Total (cents)</th>
                <td>{result.expected.totalCents}</td>
                <td>{result.observed.totalCents ?? "Unavailable"}</td>
              </tr>
            </tbody>
          </table>
          <details>
            <summary>Request snapshot</summary>
            <pre>{JSON.stringify(run.expectedSteps, null, 2)}</pre>
          </details>
        </section>
      ))}
    </>
  );
}
function Screenshot({
  runId,
  artifactId,
}: {
  runId: string;
  artifactId: string;
}) {
  const [missing, setMissing] = useState(false);
  const url = "/api/runs/" + runId + "/artifacts/" + artifactId;
  return missing ? (
    <p>Screenshot unavailable or expired.</p>
  ) : (
    <a href={url} target="_blank" rel="noreferrer">
      <img
        className="evidence"
        src={url}
        alt="Browser failure screenshot"
        onError={() => setMissing(true)}
      />
    </a>
  );
}

function SuiteReport({ run }: { run: Run }) {
  const [copied, setCopied] = useState("");
  const cases = isLegacySuite(run.expectedSteps) ? [] : run.expectedSteps;
  const report = [
    run.buildLabel + " — " + run.outcome.toUpperCase(),
    ...cases.flatMap((testCase, index) => [
      testCase.name,
      ...run.results
        .filter((result) => result.casePosition === index)
        .map(
          (result) =>
            (result.stepPosition ?? 0) +
            1 +
            ". " +
            result.action +
            " " +
            result.outcome.toUpperCase() +
            " | step: " +
            JSON.stringify(testCase.steps[result.stepPosition ?? 0]) +
            " | expected: " +
            JSON.stringify(result.expected) +
            " | observed: " +
            JSON.stringify(result.observed) +
            (result.error ? " | " + result.error : ""),
        ),
    ]),
  ].join("\n");
  return (
    <>
      <Link to={`/projects/${run.projectId}`}>← Project history</Link>
      <h1>{run.buildLabel} report</h1>
      <p>
        <Status outcome={run.outcome} /> · {run.durationMs} ms ·{" "}
        {new Date(run.createdAt).toLocaleString()}
      </p>
      {cases.map((testCase, index) => {
        const results = run.results.filter(
          (result) => result.casePosition === index,
        );
        const caseResult = run.cases?.find((item) => item.position === index);
        const outcome =
          caseResult?.outcome ??
          results.find((result) => result.outcome === "error")?.outcome ??
          results.find((result) => result.outcome === "failed")?.outcome ??
          "passed";
        const artifact = run.artifacts?.find(
          (item) => item.casePosition === index,
        );
        const failure = results.find(
          (item) => item.outcome === "failed" || item.outcome === "error",
        );
        return (
          <section className="card" key={index}>
            <h2>{testCase.name}</h2>
            <p>
              <Status outcome={outcome} /> ·{" "}
              {caseResult?.durationMs ??
                results.reduce(
                  (total, result) => total + (result.durationMs ?? 0),
                  0,
                )}{" "}
              ms
            </p>
            {failure && (
              <p role="alert">
                {failure.action}: {failure.error ?? "Assertion failed"} ·
                Expected {JSON.stringify(failure.expected)} · Observed{" "}
                {JSON.stringify(failure.observed)}
              </p>
            )}
            <table>
              <thead>
                <tr>
                  <th>Step</th>
                  <th>Outcome</th>
                  <th>Expected</th>
                  <th>Observed</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {results.map((result) => (
                  <tr key={result.position}>
                    <td>
                      {(result.stepPosition ?? 0) + 1}. {result.action}
                    </td>
                    <td>
                      <Status outcome={result.outcome} />
                    </td>
                    <td>{JSON.stringify(result.expected)}</td>
                    <td>{JSON.stringify(result.observed)}</td>
                    <td>{result.durationMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {artifact && <Screenshot runId={run.id} artifactId={artifact.id} />}
            {testCase.kind === "browser" && failure && !artifact && (
              <p>Screenshot unavailable.</p>
            )}
            <details>
              <summary>Case snapshot</summary>
              <pre>{JSON.stringify(testCase.steps, null, 2)}</pre>
            </details>
          </section>
        );
      })}
      <section className="card">
        <h2>Text report</h2>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(report);
              setCopied("Copied");
            } catch {
              setCopied("Select and copy the report below.");
            }
          }}
        >
          Copy report
        </button>{" "}
        <span role="status">{copied}</span>
        <textarea aria-label="Text report" readOnly value={report} rows={8} />
      </section>
    </>
  );
}
const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <header>
          <Link to="/projects">DeployLens</Link>
          <span>Browser and API regression checks</span>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<Navigate to="/projects" replace />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:id" element={<ProjectPage />} />
            <Route path="/runs/:id" element={<RunPage />} />
            <Route path="*" element={<p>Page not found.</p>} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
