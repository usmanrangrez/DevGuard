/** Policies that ship with the repo. PDFs are served from public/policies/. */
export interface SamplePolicy {
  id: string
  title: string
  covers: string
  pdf: string
}

export const SAMPLE_POLICIES: SamplePolicy[] = [
  {
    id: "eng-v1",
    title: "DevGuard Engineering Handbook",
    covers: "Secrets, SQL, outbound HTTP, LLM safety and citations",
    pdf: "/policies/eng-v1.pdf",
  },
  {
    id: "web-security",
    title: "Web Application Security",
    covers: "Access control, injection, authentication, configuration and SSRF",
    pdf: "/policies/web-security.pdf",
  },
  {
    id: "data-protection",
    title: "Personal Data Protection",
    covers: "Classification, encryption, logging, retention and deletion",
    pdf: "/policies/data-protection.pdf",
  },
  {
    id: "api-standards",
    title: "REST API Design Standards",
    covers: "Naming, versioning, errors, pagination, idempotency and contracts",
    pdf: "/policies/api-standards.pdf",
  },
  {
    id: "supply-chain",
    title: "Dependency and Supply Chain",
    covers: "New packages, lock files, CI/CD integrity and fix windows",
    pdf: "/policies/supply-chain.pdf",
  },
  {
    id: "observability",
    title: "Logging, Monitoring and Audit",
    covers: "Structured logs, what never to log, metrics and audit trails",
    pdf: "/policies/observability.pdf",
  },
  {
    id: "code-quality",
    title: "Testing and Code Review",
    covers: "Tests, error handling, review rules and reversible migrations",
    pdf: "/policies/code-quality.pdf",
  },
]

export function findSamplePolicy(id: string): SamplePolicy | undefined {
  return SAMPLE_POLICIES.find((policy) => policy.id === id)
}
