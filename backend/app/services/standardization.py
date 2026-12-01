"""Versioned IVMS 101-inspired subset standardization.

The request schemas perform structural validation. This adapter keeps the
wire envelope versioned while making no claim of full IVMS 101 conformance.
"""

STANDARDIZATION_VERSION = "IVMS101-SUBSET-1"


def standardize_person(identity) -> dict:
    """Serialize an already validated PersonIdentity in canonical API casing."""
    return identity.model_dump(exclude_none=True, by_alias=True)


def standardize_exchange(body) -> dict:
    return {
        "standardization": {
            "name": "IVMS 101-inspired subset",
            "version": STANDARDIZATION_VERSION,
            "conformance": "PARTIAL_SUBSET",
        },
        "originator": standardize_person(body.originator),
        "beneficiary": standardize_person(body.beneficiary),
    }
