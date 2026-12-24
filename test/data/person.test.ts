import type { HassEntityStates } from "home-assistant-js-websocket";
import { describe, expect, it } from "vitest";
import { getPersonTrackers } from "../../src/data/person";

// Maps leave out the trackers of a person and show them through that person.
// Every assigned tracker counts, so a tracker doesn't come and go from the
// map's device list as the person's location source switches.

const state = (entityId: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: entityId,
  state: "not_home",
  attributes,
  context: { id: "", parent_id: null, user_id: null },
  last_changed: "",
  last_updated: "",
});

const states = (...items: ReturnType<typeof state>[]): HassEntityStates =>
  Object.fromEntries(
    items.map((item) => [item.entity_id, item])
  ) as unknown as HassEntityStates;

describe("getPersonTrackers", () => {
  it("includes every assigned tracker, not only the current source", () => {
    const trackers = getPersonTrackers(
      states(
        state("person.a", {
          source: "device_tracker.a_wifi",
          device_trackers: ["device_tracker.a_gps", "device_tracker.a_wifi"],
        }),
        state("device_tracker.a_gps"),
        state("device_tracker.other")
      )
    );
    expect([...trackers].sort()).toEqual([
      "device_tracker.a_gps",
      "device_tracker.a_wifi",
    ]);
  });

  it("reads the entity states hub's live map as well as a record", () => {
    const record = states(
      state("person.a", { device_trackers: ["device_tracker.a_gps"] })
    );
    expect([...getPersonTrackers(new Map(Object.entries(record)))]).toEqual([
      "device_tracker.a_gps",
    ]);
  });

  it("falls back to the source when the trackers are not listed", () => {
    const trackers = getPersonTrackers(
      states(state("person.a", { source: "device_tracker.a_gps" }))
    );
    expect([...trackers]).toEqual(["device_tracker.a_gps"]);
  });

  it("ignores trackers of entities that are not people", () => {
    const trackers = getPersonTrackers(
      states(
        state("sensor.a", {
          source: "device_tracker.a_gps",
          device_trackers: ["device_tracker.a_gps"],
        })
      )
    );
    expect(trackers.size).toBe(0);
  });
});
