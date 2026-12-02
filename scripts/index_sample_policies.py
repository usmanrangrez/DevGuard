"""Index every PDF in samples/policies/ so it can be selected in the workbench.

The policy ID is the file name without .pdf (for example web-security).
Needs GOOGLE_API_KEY in .env, because indexing embeds each chunk.

Run from the project root: uv run python -m scripts.index_sample_policies
"""

import shutil
import sys
from pathlib import Path

from backend.core import config
from backend.services.policy_rag_service import PolicyRagError, index_policy_pdf

PROJECT_ROOT = Path(__file__).resolve().parents[1]
SAMPLES_DIR = PROJECT_ROOT / "samples" / "policies"


def main() -> int:
    pdfs = sorted(SAMPLES_DIR.glob("*.pdf"))
    if not pdfs:
        print("No PDFs found. Run scripts/generate_sample_policies.py first.")
        return 1

    config.ensure_data_dirs()
    failures = 0
    for pdf in pdfs:
        policy_id = pdf.stem
        stored = config.POLICIES_DIR / f"{policy_id}_{pdf.name}"
        shutil.copyfile(pdf, stored)  # same layout as POST /api/policies/upload
        try:
            chunks = index_policy_pdf(policy_id, stored)
        except PolicyRagError as exc:
            failures += 1
            print(f"FAILED  {policy_id}: {exc}")
            continue
        print(f"indexed {policy_id:16} {chunks} chunks")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
