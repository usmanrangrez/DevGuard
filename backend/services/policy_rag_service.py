from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from langchain_core.documents import Document
from langchain_core.vectorstores import InMemoryVectorStore
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader

from backend.core import config

RetrievalStrategy = Literal["similarity", "threshold", "mmr"]

class PolicyRagError(RuntimeError):
    """Raised when policy PDF indexing or retrieval fails."""

@dataclass(frozen=True)
class PolicyHit:
    citation: str
    text: str

def validate_policy_id(policy_id:str)->str:
    cleaned = policy_id.strip()
    if not cleaned:
        raise ValueError("policy_id cannot be empty.")
    for ch in cleaned:
        if not (ch.isalnum() or ch in ("-","_")):
            raise ValueError("policy_id may only contain letters, digits, '-' and '_'.")
    return cleaned

def get_embeddings()-> GoogleGenerativeAIEmbeddings:
    if not config.GOOGLE_API_KEY:
        raise PolicyRagError("GOOGLE_API_KEY is missing in .env.")
    return GoogleGenerativeAIEmbeddings(model=config.EMBEDDING_MODEL)

def load_pdf_pages(pdf_path: Path)->list[Document]:
    if not pdf_path.exists():
        raise PolicyRagError(f"Policy PDF not found: {pdf_path}")
    if pdf_path.suffix.lower() != ".pdf":
        raise PolicyRagError(f"Expected a .pdf file, got: {pdf_path.name}")

    reader = PdfReader(str(pdf_path))
    pages: list[Document] = []

    for page_num, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if not text:
            continue
        pages.append(
            Document(
                page_content=text,
                metadata={"source": pdf_path.name, "page": page_num},
            )
        )

    if not pages:
        raise PolicyRagError(f"No readable text found in PDF: {pdf_path.name}")
    return pages

def index_policy_pdf(policy_id:str,pdf_path:Path)->int:
    safe_id = validate_policy_id(policy_id)
    config.ensure_data_dirs()

    pages = load_pdf_pages(pdf_path)
    splitter = RecursiveCharacterTextSplitter(chunk_size=800,chunk_overlap=150)
    chunks = splitter.split_documents(pages)

    vector_store = InMemoryVectorStore.from_documents(chunks,get_embeddings())

    index_path = config.INDEXES_DIR / f"{safe_id}.json"
    vector_store.dump(str(index_path))
    return len(chunks)

def search_policy(
    policy_id: str,
    query: str,
    k: int = 4,
    strategy: RetrievalStrategy | None = None,
    metadata_filter: Callable[[Document], bool] | None = None,
) -> list[PolicyHit]:


    safe_id = validate_policy_id(policy_id)
    index_path = config.INDEXES_DIR / f"{safe_id}.json"
    if not index_path.exists():
        raise PolicyRagError(f"Policy index not found: {safe_id}")

    chosen = strategy or config.RETRIEVAL_STRATEGY
    vector_store = InMemoryVectorStore.load(str(index_path), get_embeddings())

    if chosen == "similarity":
        docs = vector_store.similarity_search(query, k=k, filter=metadata_filter)
    elif chosen == "threshold":
        scored = vector_store.similarity_search_with_score(query, k=k, filter=metadata_filter)
        docs = [doc for doc, score in scored if score >= config.RETRIEVAL_MIN_SCORE]
    elif chosen == "mmr":
        docs = vector_store.max_marginal_relevance_search(
            query, k=k, fetch_k=max(k * 3, 10), lambda_mult=0.5, filter=metadata_filter
        )
    else:
        raise ValueError(f"Unknown retrieval strategy: {chosen}")

    hits: list[PolicyHit] = []

    for doc in docs:
        source = str(doc.metadata.get("source", "policy.pdf"))
        page = doc.metadata.get("page", "?")
        hits.append(PolicyHit(citation=f"{source} · Page {page}", text=doc.page_content))
    return hits