"""Config flow for Airobot."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    SelectSelector, SelectSelectorConfig, SelectSelectorMode,
)

from .const import (
    CONF_HEAT_EXCHANGER, CONF_MODEL, CONF_UNIT_ID, DEFAULT_HEAT_EXCHANGER,
    DEFAULT_PORT, DEFAULT_UNIT_ID, DOMAIN, HEAT_EXCHANGERS, MODEL_OPTIONS, MODEL_UNKNOWN,
)
from .modbus import AirobotModbusClient, AirobotModbusError

MODEL_SELECTOR = SelectSelector(
    SelectSelectorConfig(options=MODEL_OPTIONS, mode=SelectSelectorMode.DROPDOWN, translation_key="model")
)
EXCHANGER_SELECTOR = SelectSelector(
    SelectSelectorConfig(options=HEAT_EXCHANGERS, mode=SelectSelectorMode.LIST, translation_key="heat_exchanger")
)


def _unit_schema(model: str, exchanger: str) -> dict:
    return {
        vol.Required(CONF_MODEL, default=model): MODEL_SELECTOR,
        vol.Required(CONF_HEAT_EXCHANGER, default=exchanger): EXCHANGER_SELECTOR,
    }


SCHEMA = vol.Schema(
    {
        vol.Required(CONF_HOST): str,
        vol.Optional(CONF_PORT, default=DEFAULT_PORT): int,
        vol.Optional(CONF_UNIT_ID, default=DEFAULT_UNIT_ID): int,
        **_unit_schema(MODEL_UNKNOWN, DEFAULT_HEAT_EXCHANGER),
    }
)


class AirobotConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return AirobotOptionsFlow()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            client = AirobotModbusClient(
                user_input[CONF_HOST], user_input[CONF_PORT], user_input[CONF_UNIT_ID]
            )
            try:
                (fw,) = await client.read_input(1000, 1)
            except AirobotModbusError:
                errors["base"] = "cannot_connect"
            else:
                await self.async_set_unique_id(f"airobot_{user_input[CONF_HOST]}")
                self._abort_if_unique_id_configured()
                conn = {k: user_input[k] for k in (CONF_HOST, CONF_PORT, CONF_UNIT_ID)}
                return self.async_create_entry(
                    title=f"Airobot ({user_input[CONF_HOST]})",
                    data={**conn, "firmware": fw},
                    options={
                        CONF_MODEL: user_input[CONF_MODEL],
                        CONF_HEAT_EXCHANGER: user_input[CONF_HEAT_EXCHANGER],
                    },
                )
        return self.async_show_form(step_id="user", data_schema=SCHEMA, errors=errors)


class AirobotOptionsFlow(OptionsFlow):
    """Model and heat exchanger type; can be changed at any time."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(data=user_input)
        opts = self.config_entry.options
        schema = vol.Schema(
            _unit_schema(
                opts.get(CONF_MODEL, MODEL_UNKNOWN),
                opts.get(CONF_HEAT_EXCHANGER, DEFAULT_HEAT_EXCHANGER),
            )
        )
        return self.async_show_form(step_id="init", data_schema=schema)
