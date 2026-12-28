"""Config flow for Airobot."""
from __future__ import annotations

import re
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    NumberSelector, NumberSelectorConfig, NumberSelectorMode,
    SelectSelector, SelectSelectorConfig, SelectSelectorMode,
)

from .const import (
    CONF_HEAT_EXCHANGER, CONF_MODEL, CONF_SCAN_INTERVAL, CONF_UNIT_ID,
    DEFAULT_HEAT_EXCHANGER, DEFAULT_PORT, DEFAULT_SCAN_INTERVAL, DEFAULT_UNIT_ID, DOMAIN,
    HEAT_EXCHANGERS, MAX_SCAN_INTERVAL, MIN_SCAN_INTERVAL, MODEL_OPTIONS, MODEL_UNKNOWN,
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


def _connection_schema(host: str | None, port: int, unit_id: int) -> dict:
    host_key = vol.Required(CONF_HOST, default=host) if host else vol.Required(CONF_HOST)
    return {
        host_key: str,
        vol.Optional(CONF_PORT, default=port): vol.All(vol.Coerce(int), vol.Range(min=1, max=65535)),
        vol.Optional(CONF_UNIT_ID, default=unit_id): vol.All(vol.Coerce(int), vol.Range(min=0, max=255)),
    }


SCHEMA = vol.Schema(
    {
        **_connection_schema(None, DEFAULT_PORT, DEFAULT_UNIT_ID),
        **_unit_schema(MODEL_UNKNOWN, DEFAULT_HEAT_EXCHANGER),
    }
)

_SCHEME = re.compile(r"^[a-z][a-z0-9+.-]*://", re.IGNORECASE)


def normalize_host(raw: str, port: int) -> tuple[str, int]:
    """Clean up what people type into the Host field.

    Modbus TCP is not HTTP, but addresses get pasted as "http://1.2.3.4/" or
    "1.2.3.4:5020". Drop the scheme and any path, and take a port written
    after the host over the Port field.
    """
    host = _SCHEME.sub("", raw.strip()).split("/", 1)[0].strip()
    if host.startswith("["):  # [IPv6]:port
        addr, _, rest = host[1:].partition("]")
        if rest.startswith(":") and rest[1:].isdigit():
            port = int(rest[1:])
        return addr, port
    if host.count(":") == 1:  # host:port; a bare IPv6 address has more colons
        name, _, maybe_port = host.partition(":")
        if maybe_port.isdigit():
            return name, int(maybe_port)
    return host, port


def _check_address(host: str, port: int) -> None:
    """Raise ValueError for an empty host or a port written as host:99999."""
    if not host or not 1 <= port <= 65535:
        raise ValueError


async def _test_connection(host: str, port: int, unit_id: int) -> int:
    """Read the firmware version; raises AirobotModbusError when unreachable."""
    (fw,) = await AirobotModbusClient(host, port, unit_id).read_input(1000, 1)
    return fw


class AirobotConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return AirobotOptionsFlow()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        placeholders = {"address": ""}
        if user_input is not None:
            host, port = normalize_host(user_input[CONF_HOST], user_input[CONF_PORT])
            user_input = {**user_input, CONF_HOST: host, CONF_PORT: port}
            placeholders["address"] = f"{host}:{port}"
            try:
                _check_address(host, port)
                fw = await _test_connection(host, port, user_input[CONF_UNIT_ID])
            except ValueError:
                errors[CONF_HOST] = "invalid_host"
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
        return self.async_show_form(
            step_id="user", data_schema=SCHEMA, errors=errors, description_placeholders=placeholders
        )

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Change the address, port or unit ID without removing the integration.

        The entry keeps its unique ID, so entities, history and dashboards stay.
        """
        entry = self._get_reconfigure_entry()
        errors: dict[str, str] = {}
        placeholders = {"address": ""}
        if user_input is not None:
            host, port = normalize_host(user_input[CONF_HOST], user_input[CONF_PORT])
            placeholders["address"] = f"{host}:{port}"
            try:
                _check_address(host, port)
                fw = await _test_connection(host, port, user_input[CONF_UNIT_ID])
            except ValueError:
                errors[CONF_HOST] = "invalid_host"
            except AirobotModbusError:
                errors["base"] = "cannot_connect"
            else:
                return self.async_update_reload_and_abort(
                    entry,
                    title=f"Airobot ({host})",
                    data_updates={
                        CONF_HOST: host, CONF_PORT: port,
                        CONF_UNIT_ID: user_input[CONF_UNIT_ID], "firmware": fw,
                    },
                )
            current = user_input
        else:
            current = entry.data
        schema = vol.Schema(
            _connection_schema(
                current.get(CONF_HOST),
                current.get(CONF_PORT, DEFAULT_PORT),
                current.get(CONF_UNIT_ID, DEFAULT_UNIT_ID),
            )
        )
        return self.async_show_form(
            step_id="reconfigure", data_schema=schema, errors=errors,
            description_placeholders=placeholders,
        )


class AirobotOptionsFlow(OptionsFlow):
    """Model, heat exchanger type and polling interval; can be changed at any time."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            # The number selector returns a float; the coordinator wants whole seconds.
            user_input[CONF_SCAN_INTERVAL] = int(user_input[CONF_SCAN_INTERVAL])
            return self.async_create_entry(data=user_input)
        opts = self.config_entry.options
        schema = vol.Schema(
            {
                **_unit_schema(
                    opts.get(CONF_MODEL, MODEL_UNKNOWN),
                    opts.get(CONF_HEAT_EXCHANGER, DEFAULT_HEAT_EXCHANGER),
                ),
                vol.Required(
                    CONF_SCAN_INTERVAL,
                    default=opts.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL),
                ): NumberSelector(
                    NumberSelectorConfig(
                        min=MIN_SCAN_INTERVAL, max=MAX_SCAN_INTERVAL, step=5,
                        unit_of_measurement="s", mode=NumberSelectorMode.BOX,
                    )
                ),
            }
        )
        return self.async_show_form(step_id="init", data_schema=schema)
