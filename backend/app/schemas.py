from typing import Annotated, Literal, Any
import re
from datetime import date
from decimal import Decimal
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator, model_validator, AliasChoices, StringConstraints

IVMSText35 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=35)]
IVMSText100 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
IVMSAddressLine = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]

def normalize_mobile_number(value: str) -> str:
    """Validate and normalize an international phone number to E.164-like form."""
    candidate = value.strip()
    if not re.fullmatch(r"\+[0-9\s().-]+", candidate):
        raise ValueError("mobile_number must use international format beginning with +")
    digits = re.sub(r"[^0-9]", "", candidate)
    if not 8 <= len(digits) <= 15 or digits.startswith("0"):
        raise ValueError("mobile_number must contain 8 to 15 digits and a non-zero country code")
    return f"+{digits}"

class RegisterIn(BaseModel):
    email: EmailStr
    mobile_number: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=12, max_length=128)
    vasp_identifier: str | None = None

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, value):
        return normalize_mobile_number(value)

class LoginIn(BaseModel): email: EmailStr; password: str
class TokenOut(BaseModel): access_token: str; token_type: str = "bearer"
class VaspIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    identifier: str = Field(min_length=3, max_length=80, pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
    name: str = Field(min_length=1, max_length=160)
    jurisdiction: str = Field(min_length=2, max_length=2, pattern=r"^[A-Za-z]{2}$")

    @model_validator(mode="before")
    @classmethod
    def normalize(cls, value):
        if isinstance(value, dict):
            value = value.copy()
            for key in ("identifier", "jurisdiction"):
                if isinstance(value.get(key), str):
                    value[key] = value[key].strip().upper()
            if isinstance(value.get("name"), str):
                value["name"] = value["name"].strip()
        return value
class IVMSModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    @model_validator(mode="before")
    @classmethod
    def normalize_supported_strings(cls, value):
        uppercase_fields = {
            "addressType", "country", "countryOfIssue", "countryOfResidence", "countryOfRegistration",
            "legalPersonNameIdentifierType", "nameIdentifierType", "nationalIdentifierType",
        }

        def normalize(item):
            if isinstance(item, dict):
                return {
                    key: (child.strip().upper() if key in uppercase_fields and isinstance(child, str)
                          else child.strip() if isinstance(child, str) else normalize(child))
                    for key, child in item.items()
                }
            if isinstance(item, list):
                return [normalize(child) for child in item]
            return item

        return normalize(value)

class NaturalNameIdentifier(IVMSModel):
    primaryIdentifier: str = Field(min_length=1, max_length=100)
    secondaryIdentifier: str | None = Field(default=None, max_length=100)
    nameIdentifierType: Literal["ALIA", "BIRT", "MAID", "LEGL", "MISC"]

class NaturalName(IVMSModel):
    nameIdentifier: list[NaturalNameIdentifier] = Field(min_length=1, max_length=5)

class LegalNameIdentifier(IVMSModel):
    legalPersonName: str = Field(min_length=1, max_length=100)
    legalPersonNameIdentifierType: Literal["LEGL", "SHRT", "TRAD"]

class LegalName(IVMSModel):
    nameIdentifier: list[LegalNameIdentifier] = Field(min_length=1, max_length=5)

class IVMSAddress(IVMSModel):
    addressType: Literal["HOME", "BIZZ", "GEOG"]
    department: IVMSText100 | None = None
    subDepartment: IVMSText100 | None = None
    streetName: IVMSText100 | None = None
    buildingNumber: IVMSText35 | None = None
    buildingName: IVMSText100 | None = None
    postCode: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=16)] | None = None
    townName: IVMSText100 | None = None
    countrySubDivision: IVMSText100 | None = None
    addressLine: list[IVMSAddressLine] | None = Field(default=None, min_length=1, max_length=5)
    country: str = Field(pattern=r"^[A-Z]{2}$")
    @model_validator(mode="after")
    def address_content(self):
        if not (self.addressLine or (self.streetName and (self.buildingName or self.buildingNumber))):
            raise ValueError("addressLine or streetName with buildingName/buildingNumber is required")
        return self

class NationalIdentification(IVMSModel):
    nationalIdentifier: str = Field(min_length=1, max_length=35)
    nationalIdentifierType: Literal["ARNU", "CCPT", "RAID", "DRLC", "FIIN", "TXID", "SOCS", "IDCD", "LEIX", "MISC"]
    countryOfIssue: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")

class DateAndPlaceOfBirth(IVMSModel):
    dateOfBirth: date
    placeOfBirth: IVMSText100 | None = None
    @model_validator(mode="after")
    def historic(self):
        if self.dateOfBirth >= date.today(): raise ValueError("dateOfBirth must be in the past")
        return self

class NaturalPerson(IVMSModel):
    name: NaturalName
    geographicAddress: list[IVMSAddress] | None = Field(default=None, max_length=5)
    nationalIdentification: NationalIdentification | None = None
    customerIdentification: str | None = Field(default=None, min_length=1, max_length=100)
    dateAndPlaceOfBirth: DateAndPlaceOfBirth | None = None
    countryOfResidence: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")
    @model_validator(mode="after")
    def identifying_data(self):
        if not (self.geographicAddress or self.nationalIdentification or self.customerIdentification or self.dateAndPlaceOfBirth):
            raise ValueError("natural person requires address, customerIdentification, nationalIdentification, or dateAndPlaceOfBirth")
        if not any(n.nameIdentifierType == "LEGL" for n in self.name.nameIdentifier):
            raise ValueError("at least one natural person name identifier must be LEGL")
        return self

class LegalPerson(IVMSModel):
    name: LegalName
    geographicAddress: list[IVMSAddress] | None = Field(default=None, max_length=5)
    customerNumber: str | None = Field(default=None, min_length=1, max_length=100)
    nationalIdentification: NationalIdentification | None = None
    countryOfRegistration: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")
    @model_validator(mode="after")
    def identifying_data(self):
        if not (self.geographicAddress or self.customerNumber or self.nationalIdentification):
            raise ValueError("legal person requires geographicAddress, customerNumber, or nationalIdentification")
        if self.geographicAddress and not any(a.addressType == "GEOG" for a in self.geographicAddress) and not (self.customerNumber or self.nationalIdentification):
            raise ValueError("legal person address must include a GEOG address")
        if self.nationalIdentification and self.nationalIdentification.nationalIdentifierType not in {"RAID", "MISC", "LEIX", "TXID"}:
            raise ValueError("legal person nationalIdentifierType must be RAID, MISC, LEIX, or TXID")
        if not any(n.legalPersonNameIdentifierType == "LEGL" for n in self.name.nameIdentifier):
            raise ValueError("at least one legal person name identifier must be LEGL")
        return self

class PersonIdentity(IVMSModel):
    natural_person: NaturalPerson | None = Field(default=None, validation_alias=AliasChoices("natural_person", "naturalPerson"), serialization_alias="naturalPerson")
    legal_person: LegalPerson | None = Field(default=None, validation_alias=AliasChoices("legal_person", "legalPerson"), serialization_alias="legalPerson")
    accountNumber: list[IVMSText100] | None = Field(default=None, min_length=1, max_length=5)
    @model_validator(mode="after")
    def one_kind(self):
        if bool(self.natural_person) == bool(self.legal_person): raise ValueError("Provide exactly one of natural_person or legal_person")
        return self
class ComplianceRequestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    receiving_vasp_identifier: str = Field(min_length=3, max_length=80)
    asset: str = Field(min_length=2, max_length=16, pattern=r"^[A-Za-z0-9._-]+$")
    network: str = Field(default="UNSPECIFIED", min_length=2, max_length=32, pattern=r"^[A-Za-z0-9._-]+$")
    amount: Decimal = Field(gt=0, max_digits=24, decimal_places=10)
    wallet_address: str = Field(min_length=10, max_length=256)
    transaction_reference: str = Field(min_length=3, max_length=128)
    originator: PersonIdentity
    beneficiary: PersonIdentity

    @model_validator(mode="before")
    @classmethod
    def normalize_transaction_fields(cls, value):
        if not isinstance(value, dict):
            return value
        normalized = value.copy()
        for field in ("receiving_vasp_identifier", "asset", "network"):
            if isinstance(normalized.get(field), str):
                normalized[field] = normalized[field].strip().upper()
        for field in ("wallet_address", "transaction_reference"):
            if isinstance(normalized.get(field), str):
                normalized[field] = normalized[field].strip()
        return normalized

class StatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["REVIEW_REQUIRED", "REJECTED", "COMPLETED"]
    note: str | None = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def explain_manual_decision(self):
        if self.status in {"REVIEW_REQUIRED", "REJECTED"} and not (self.note and self.note.strip()):
            raise ValueError("A note is required for review and rejection decisions")
        if self.note is not None:
            self.note = self.note.strip() or None
        return self

class RequestDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["ACKNOWLEDGED", "REVIEW_REQUIRED", "REJECTED"]
    note: str | None = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def explain_manual_decision(self):
        if self.status in {"REVIEW_REQUIRED", "REJECTED"} and not (self.note and self.note.strip()):
            raise ValueError("A note is required for review and rejection decisions")
        if self.note is not None:
            self.note = self.note.strip() or None
        return self

class UserActiveUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_active: bool

class UserRoleUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["ADMIN", "VASP"]

class AdminUserCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)
    mobile_number: str | None = Field(default=None, min_length=1, max_length=32)
    role: Literal["ADMIN", "VASP"] = "VASP"
    vasp_identifier: str | None = Field(default=None, min_length=3, max_length=80)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, value):
        return normalize_mobile_number(value) if value is not None else None

class VaspUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=160)
    jurisdiction: str | None = Field(default=None, min_length=2, max_length=2, pattern=r"^[A-Za-z]{2}$")

    @model_validator(mode="after")
    def normalize_and_require_change(self):
        if self.name is not None:
            self.name = self.name.strip()
            if not self.name:
                raise ValueError("name cannot be blank")
        if self.jurisdiction is not None:
            self.jurisdiction = self.jurisdiction.strip().upper()
        if self.name is None and self.jurisdiction is None:
            raise ValueError("At least one VASP field must be updated")
        return self

class FindingResolution(BaseModel):
    model_config = ConfigDict(extra="forbid")
    note: str = Field(min_length=3, max_length=500)

    @model_validator(mode="after")
    def normalized_note(self):
        self.note = self.note.strip()
        if len(self.note) < 3:
            raise ValueError("Resolution note must contain at least 3 characters")
        return self

class ORMModel(BaseModel): model_config = ConfigDict(from_attributes=True)
