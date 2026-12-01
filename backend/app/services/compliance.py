"""Deterministic, explainable local checks; no external AML/sanctions claims."""

from decimal import Decimal


def _catalog(value: str) -> set[str]:
    return {part.strip().upper() for part in value.split(",") if part.strip()}


def evaluate_request(body, threshold: Decimal, supported_assets: str, supported_networks: str) -> list[dict]:
    findings = []
    if body.amount >= threshold:
        findings.append({
            "finding_type": "HIGH_VALUE_REVIEW",
            "severity": "HIGH",
            "title": "Configured amount threshold reached",
            "description": "The request meets or exceeds the configured local review threshold.",
            "reason": f"Amount {body.amount} is at or above configured threshold {threshold}.",
        })
    if body.network == "UNSPECIFIED":
        findings.append({
            "finding_type": "UNSPECIFIED_NETWORK",
            "severity": "MEDIUM",
            "title": "Network was not specified",
            "description": "A blockchain network was not supplied, so interoperability details are incomplete.",
            "reason": "The request used the compatibility default UNSPECIFIED.",
        })
    elif body.network not in _catalog(supported_networks):
        findings.append({
            "finding_type": "UNRECOGNIZED_NETWORK",
            "severity": "MEDIUM",
            "title": "Network is outside the configured catalog",
            "description": "The gateway does not recognize this network in its local interoperability catalog.",
            "reason": f"Network {body.network} is not in SUPPORTED_NETWORKS.",
        })
    if body.asset not in _catalog(supported_assets):
        findings.append({
            "finding_type": "UNRECOGNIZED_ASSET",
            "severity": "MEDIUM",
            "title": "Asset is outside the configured catalog",
            "description": "The gateway does not recognize this asset in its local interoperability catalog.",
            "reason": f"Asset {body.asset} is not in SUPPORTED_ASSETS.",
        })
    return findings


def risk_score(findings: list[dict]) -> int:
    weights = {"LOW": 10, "MEDIUM": 25, "HIGH": 55, "CRITICAL": 80}
    return min(100, sum(weights.get(item["severity"], 0) for item in findings))
