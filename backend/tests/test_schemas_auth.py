from pydantic import ValidationError
from app.schemas import LocationUpdate, SettingsPatch
from app.auth import hash_password, check_password


def test_reject_invalid_gps():
    try:
        LocationUpdate(latitude=95, longitude=0, accuracy_m=3)
        assert False
    except ValidationError:
        pass


def test_radius_constraints():
    try:
        SettingsPatch(alert_radius_m=2)
        assert False
    except ValidationError:
        pass
    assert SettingsPatch(alert_radius_m=60.96).alert_radius_m == 60.96


def test_password_hashing():
    hashed = hash_password("correct-password-123")
    assert check_password(hashed, "correct-password-123")
    assert not check_password(hashed, "wrong")
