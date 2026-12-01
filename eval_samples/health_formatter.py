import logging
from datetime import UTC, datetime

logger = logging.getLogger(__name__)


def build_health_payload(service_name: str) -> dict[str, str]:
    timestamp = datetime.now(UTC).isoformat()
    logger.info("Health check formatted for %s", service_name)
    return {"service": service_name, "status": "ok", "checked_at": timestamp}
