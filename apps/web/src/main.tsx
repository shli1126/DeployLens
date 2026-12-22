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
import type { Project, Run } from "../../../packages/contracts/src/index.js";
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
  const version = project.suites[0]?.versions[0];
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
        {version ? (
          <p>
            Suite version {version.version} · POST /api/quote · expected HTTP{" "}
            {version.steps[0].expected.status},{" "}
            {version.steps[0].expected.totalCents} cents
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
function Status({ outcome }: { outcome: Run["outcome"] }) {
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
const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <header>
          <Link to="/projects">DeployLens</Link>
          <span>API regression checks</span>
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
