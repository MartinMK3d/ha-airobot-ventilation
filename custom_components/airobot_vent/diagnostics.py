"""Diagnostics for Airobot: settings, detected registers and the last reading."""
from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.const import CONF_HOST
from homeassistant.core import HomeAssistant

from .const import CONF_MODEL, MODELS

# People attach this file to public issues.
TO_REDACT = {CONF_HOST}


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry) -> dict[str, Any]:
    coordinator = entry.runtime_data
    return {
        "entry_data": async_redact_data(dict(entry.data), TO_REDACT),
        "options": dict(entry.options),
        "model_info": MODELS.get(entry.options.get(CONF_MODEL)),
        "capabilities": coordinator.capabilities,
        "probe_raw": coordinator.probe_raw,
        "data": coordinator.data,
    }
