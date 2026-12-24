import { ContextProvider } from "@lit/context";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  apiContext,
  internationalizationContext,
} from "../../../../src/data/context";
import type {
  HomeAssistantApi,
  HomeAssistantInternationalization,
} from "../../../../src/types";
import "../../../../src/panels/config/network/supervisor-network";

// jsdom has no form-associated custom elements, and only the fields are needed.
vi.mock("../../../../src/components/ha-button", () => ({}));
vi.mock("../../../../src/components/input/ha-input", () => ({}));
vi.mock("../../../../src/components/ha-card", () => ({}));
vi.mock("../../../../src/components/ha-dropdown", () => ({}));
vi.mock("../../../../src/components/ha-dropdown-item", () => ({}));
vi.mock("../../../../src/components/ha-expansion-panel", () => ({}));
vi.mock("../../../../src/components/ha-icon-button", () => ({}));
vi.mock("../../../../src/components/radio/ha-radio-group", () => ({}));
vi.mock("../../../../src/components/radio/ha-radio-option", () => ({}));

const mount = async (gateway: string | null) => {
  const callWS = vi.fn(async (msg: any) =>
    msg.method === "get"
      ? {
          interfaces: [
            {
              interface: "eth1",
              type: "ethernet",
              primary: false,
              enabled: true,
              ipv4: {
                method: "static",
                address: ["10.0.20.4/24"],
                gateway,
                nameservers: [],
              },
              ipv6: {
                method: "disabled",
                address: [],
                gateway: null,
                nameservers: [],
              },
            },
          ],
        }
      : null
  );
  const host = document.createElement("div");
  document.body.append(host);
  new ContextProvider(host, {
    context: apiContext,
    initialValue: { callWS } as unknown as HomeAssistantApi,
  });
  new ContextProvider(host, {
    context: internationalizationContext,
    initialValue: {
      localize: (key: string) => key,
    } as unknown as HomeAssistantInternationalization,
  });
  const element = document.createElement("supervisor-network");
  host.append(element);
  const root = () => element.shadowRoot!;
  await vi.waitFor(() => expect(root().querySelector("#gateway")).toBeTruthy());

  const change = async (id: string, value: string) => {
    const input = root().querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event("change"));
    await (element as any).updateComplete;
  };
  const save = async () => {
    const button = [
      ...root().querySelectorAll<any>(".card-actions ha-button"),
    ].find((el) => el.textContent.trim() === "ui.common.save");
    expect(button.disabled).toBe(false);
    button.click();
    await vi.waitFor(() =>
      expect(callWS.mock.calls.some(([msg]) => msg.method === "post")).toBe(
        true
      )
    );
    // What is left after it is sent as JSON
    return JSON.parse(
      JSON.stringify(
        callWS.mock.calls.find(([msg]) => msg.method === "post")![0].data
      )
    );
  };
  return { change, save };
};

afterEach(() => {
  document.body.innerHTML = "";
});

// Supervisor only accepts an address as the gateway, and removes the current
// one when the field is missing from the request.
describe("supervisor-network gateway", () => {
  it("is left out when the interface has none", async () => {
    const { change, save } = await mount(null);
    await change("address", "10.0.20.5");
    const { ipv4 } = await save();
    expect(ipv4.address).toEqual(["10.0.20.5/24"]);
    expect(ipv4).not.toHaveProperty("gateway");
  });

  it("is left out after it is cleared", async () => {
    const { change, save } = await mount("10.0.20.1");
    await change("gateway", "");
    const { ipv4 } = await save();
    expect(ipv4).not.toHaveProperty("gateway");
  });

  it("is sent when it is set", async () => {
    const { change, save } = await mount(null);
    await change("gateway", "10.0.20.1");
    const { ipv4 } = await save();
    expect(ipv4.gateway).toBe("10.0.20.1");
  });
});
