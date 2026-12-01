import hashlib, secrets, json, hmac
from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
from pwdlib import PasswordHash
from cryptography.fernet import Fernet
from .config import settings

passwords = PasswordHash.recommended()
ALGORITHM = "HS256"
def hash_password(value): return passwords.hash(value)
def verify_password(value, hashed): return passwords.verify(value, hashed)
def create_access_token(subject: str):
    exp = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_minutes)
    return jwt.encode({"sub": subject, "exp": exp}, settings.jwt_secret, algorithm=ALGORITHM)
def decode_token(token): return jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITHM])
def hash_credential(raw): return hashlib.sha256(raw.encode()).hexdigest()
def issue_credential():
    raw = "trv_" + secrets.token_urlsafe(32)
    return raw, hash_credential(raw)
def _fernet():
    return Fernet(settings.encryption_key.encode())
def encrypt(value: dict): return _fernet().encrypt(json.dumps(value).encode()).decode()
def decrypt(value: str) -> dict: return json.loads(_fernet().decrypt(value.encode()).decode())
def sign_payload(value: bytes): return hmac.new(settings.jwt_secret.encode(), value, hashlib.sha256).hexdigest()
def verify_payload(value: bytes, signature: str): return hmac.compare_digest(sign_payload(value), signature)
