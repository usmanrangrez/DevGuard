from pathlib import PurePosixPath
from typing import Any
from urllib.parse import urlparse

import httpx

from backend.core import config

ALLOWED_HOSTS = {"github.com", "www.github.com"}
IGNORED_FILENAMES = {
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "uv.lock",
    "poetry.lock",
    "Cargo.lock",
}
IGNORED_SUFFIXES = (
    ".min.js",
    ".min.css",
    ".map",
    ".svg",
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".pdf",
)
GITHUB_TIMEOUT = httpx.Timeout(connect=5.0, read=15.0, write=5.0, pool=5.0)


class GitHubServiceError(RuntimeError):
    """Raised when fetching a Pull Request diff from GitHub fails."""


# https://github.com/usmanrangrez/hello/pull/42/files
def parse_pr_url(pr_url: str) -> tuple[str, str, int]:
    parsed = urlparse(pr_url.strip())
    if parsed.scheme != "https":
        raise ValueError("GitHub PR URL must use https.")
    if (parsed.hostname or "").lower() not in ALLOWED_HOSTS:
        raise ValueError("URL host must be github.com.")

    parts = [segment for segment in parsed.path.split("/") if segment]
    if len(parts) < 4 or parts[2] != "pull" or not parts[3].isdigit():
        raise ValueError(
            "Expected format: https://github.com/<owner>/<repo>/pull/<number>"
        )

    owner, repo, pr_number = parts[0], parts[1], int(parts[3])
    return owner, repo, pr_number


def should_ignore_file(filename: str) -> bool:
    path = PurePosixPath(filename)
    if path.name in IGNORED_FILENAMES:
        return True
    lowered = path.name.lower()
    for suffix in IGNORED_SUFFIXES:
        if lowered.endswith(suffix):
            return True
    return False


def filter_pr_files(files: list[dict[str, Any]], max_chars: int = 12000) -> str:
    kept_sections: list[str] = []
    for item in files:
        filename = item.get("filename")
        patch = item.get("patch")
        if not isinstance(filename, str) or not isinstance(patch, str):
            continue
        if should_ignore_file(filename) or not patch:
            continue
        kept_sections.append(f"### File: {filename}\n{patch}")
    combined = "\n\n".join(kept_sections)
    return combined[:max_chars]


def fetch_pr_diff(pr_url: str, max_chars: int = 12000) -> str:
    owner, repo, pr_number = parse_pr_url(pr_url)
    api_url = f"https://api.github.com/repos/{owner}/{repo}/pulls/{pr_number}/files"
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "DevGuard-PR-Reviewer/0.1",
    }
    if config.GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {config.GITHUB_TOKEN}"

    try:
        response = httpx.get(
            api_url,
            headers=headers,
            params={"per_page": 100},
            timeout=GITHUB_TIMEOUT,
        )
    except httpx.TimeoutException as exc:
        raise GitHubServiceError("GitHub API request timed out.") from exc
    except httpx.RequestError as exc:
        raise GitHubServiceError(f"Network error contacting GitHub: {exc}") from exc

    if response.status_code == 404:
        raise GitHubServiceError(
            f"PR not found or repository is private: {owner}/{repo}#{pr_number}"
        )
    if response.status_code == 403:
        raise GitHubServiceError(
            "GitHub API rate limit exceeded. Set GITHUB_TOKEN in .env for higher limits."
        )
    if response.status_code >= 400:
        raise GitHubServiceError(f"GitHub API returned HTTP {response.status_code}.")

    return filter_pr_files(response.json(), max_chars=max_chars)
